#!/usr/bin/env python3
"""Harvest a collated NTVMR apparatus for a Gospel book.

This script uses the public NTVMR collate endpoint instead of the
official `variant/apparatus/get` service. It is intended as a fallback
when the official apparatus is not publicly populated for a book.

For each verse it stores:
- raw TEI-ish apparatus XML from `format=tei`
- raw human-readable apparatus text from `format=apptext`
- normalized JSON derived from the TEI readings plus the presence lists
"""

from __future__ import annotations

import argparse
import json
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from ntvmr_collate_validation import analyze_apptext, analyze_tei_xml


ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_ROOT = ROOT_DIR / "data" / "ntvmr-collate-apparatus"
DEFAULT_TIMEOUT = 30.0
DEFAULT_WORKERS = 2
DEFAULT_RETRIES = 2
USER_AGENT = "2-Quellen-Theorie NTVMR Collate Harvester/1.0"
COLLATE_ENDPOINT = "https://ntvmr.uni-muenster.de/community/vmr/api/collate/"
TEI_NS = "http://www.tei-c.org/ns/1.0"
BOOK_CONFIGS = {
    "matthew": {
        "slug": "matthew",
        "display_name": "Matthew",
        "book_id": 40,
        "osis_book": "Matt",
        "source_index": ROOT_DIR / "data" / "interlinear" / "opengnt-gospels" / "40" / "index.json",
    },
    "mark": {
        "slug": "mark",
        "display_name": "Mark",
        "book_id": 41,
        "osis_book": "Mark",
        "source_index": ROOT_DIR / "data" / "interlinear" / "opengnt-gospels" / "41" / "index.json",
    },
    "luke": {
        "slug": "luke",
        "display_name": "Luke",
        "book_id": 42,
        "osis_book": "Luke",
        "source_index": ROOT_DIR / "data" / "interlinear" / "opengnt-gospels" / "42" / "index.json",
    },
    "john": {
        "slug": "john",
        "display_name": "John",
        "book_id": 43,
        "osis_book": "John",
        "source_index": ROOT_DIR / "data" / "interlinear" / "opengnt-gospels" / "43" / "index.json",
    },
}


class HarvestError(Exception):
    """Raised when a verse cannot be harvested or parsed."""


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Harvest a collated NTVMR apparatus for a Gospel book and normalize it to JSON."
    )
    parser.add_argument(
        "--book",
        choices=sorted(BOOK_CONFIGS.keys()),
        default="john",
        help="Gospel book to harvest. Defaults to john.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="Optional explicit output directory. Defaults to data/ntvmr-collate-apparatus/<book>.",
    )
    parser.add_argument(
        "--document-group-id",
        type=int,
        default=-1,
        help="NTVMR document group id used for collate. Defaults to -1 (all extant).",
    )
    parser.add_argument(
        "--lang",
        default="grc",
        help="Language restriction passed to collate. Defaults to grc.",
    )
    parser.add_argument(
        "--base-text",
        default="ECM",
        help="Base text module passed to collate. Defaults to ECM.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=DEFAULT_WORKERS,
        help="Concurrent workers. Defaults to 2.",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=DEFAULT_TIMEOUT,
        help="Per-request timeout in seconds. Defaults to 30.",
    )
    parser.add_argument(
        "--chapter",
        type=int,
        default=None,
        help="Optional chapter filter for a partial run.",
    )
    parser.add_argument(
        "--verse",
        type=int,
        default=None,
        help="Optional verse filter. Requires --chapter.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Stop after the first N verses after filtering.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Refetch even if XML, text, and JSON already exist.",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=DEFAULT_RETRIES,
        help="Retry count per request after the first attempt. Defaults to 2.",
    )
    return parser.parse_args()


def load_verse_refs(book_config: dict[str, Any]) -> list[dict[str, Any]]:
    source_index = Path(book_config["source_index"])
    if not source_index.exists():
        raise FileNotFoundError(f"Missing source index: {source_index}")
    index_data = json.loads(source_index.read_text(encoding="utf-8"))
    refs: list[dict[str, Any]] = []
    for chapter_key in sorted(index_data["chapters"].keys(), key=lambda value: int(value)):
        chapter_num = int(chapter_key)
        max_verse = int(index_data["chapters"][chapter_key]["max_verse"])
        for verse_num in range(1, max_verse + 1):
            refs.append(
                {
                    "chapter": chapter_num,
                    "verse": verse_num,
                    "osis": f"{book_config['osis_book']}.{chapter_num}.{verse_num}",
                }
            )
    return refs


def filter_refs(
    refs: list[dict[str, Any]],
    chapter: int | None,
    verse: int | None,
    limit: int | None,
) -> list[dict[str, Any]]:
    if verse is not None and chapter is None:
        raise ValueError("--verse requires --chapter")

    filtered = refs
    if chapter is not None:
        filtered = [ref for ref in filtered if ref["chapter"] == chapter]
    if verse is not None:
        filtered = [ref for ref in filtered if ref["verse"] == verse]
    if limit is not None:
        filtered = filtered[: max(limit, 0)]
    if not filtered:
        raise ValueError("No verses matched the requested filters")
    return filtered


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def chapter_key(chapter: int) -> str:
    return f"{chapter:02d}"


def verse_key(verse: int) -> str:
    return f"{verse:03d}"


def tei_path_for(output_dir: Path, ref: dict[str, Any]) -> Path:
    return output_dir / "xml" / chapter_key(ref["chapter"]) / f"{verse_key(ref['verse'])}.xml"


def apptext_path_for(output_dir: Path, ref: dict[str, Any]) -> Path:
    return output_dir / "txt" / chapter_key(ref["chapter"]) / f"{verse_key(ref['verse'])}.txt"


def json_path_for(output_dir: Path, ref: dict[str, Any]) -> Path:
    return output_dir / "json" / chapter_key(ref["chapter"]) / f"{verse_key(ref['verse'])}.json"


def write_text(path: Path, content: str) -> None:
    ensure_dir(path.parent)
    path.write_text(content.rstrip() + "\n", encoding="utf-8")


def write_json(path: Path, payload: dict[str, Any]) -> None:
    ensure_dir(path.parent)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def split_witnesses(witness_string: str) -> list[str]:
    return [token for token in witness_string.split() if token]


def build_url(
    index_content: str,
    output_format: str,
    document_group_id: int,
    lang: str,
    base_text: str,
) -> str:
    params = urllib.parse.urlencode(
        {
            "documentGroupID": document_group_id,
            "lang": lang,
            "baseText": base_text,
            "indexContent": index_content,
            "format": output_format,
        }
    )
    return f"{COLLATE_ENDPOINT}?{params}"


def request_text(url: str, timeout: float) -> tuple[str, dict[str, Any]]:
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "*/*",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        charset = response.headers.get_content_charset() or "utf-8"
        body = response.read().decode(charset, errors="replace")
        meta = {
            "http_status": response.status,
            "content_type": response.headers.get("Content-Type"),
            "content_length": response.headers.get("Content-Length"),
        }
        return body, meta


def local_name(tag_name: str) -> str:
    if "}" in tag_name:
        return tag_name.split("}", 1)[1]
    return tag_name


def normalize_reading_text(raw_text: str) -> str:
    return " ".join(raw_text.split())


def parse_presence_lists(apptext: str) -> tuple[list[str], list[str]]:
    not_present: list[str] = []
    present: list[str] = []
    for raw_line in apptext.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("Not Present in "):
            not_present = split_witnesses(line.removeprefix("Not Present in ").strip())
        elif line.startswith("Present in "):
            present = split_witnesses(line.removeprefix("Present in ").strip())
        if not_present or present:
            continue
    return not_present, present


def parse_tei_apparatus(tei_xml: str, base_text: str) -> list[dict[str, Any]]:
    try:
        root = ET.fromstring(tei_xml)
    except ET.ParseError as error:
        raise HarvestError(f"Could not parse collate TEI: {error}") from error

    apps = [element for element in root.iter() if local_name(element.tag) == "app"]
    units: list[dict[str, Any]] = []
    for index, app in enumerate(apps, start=1):
        readings: list[dict[str, Any]] = []
        base_reading_text: str | None = None
        for reading in [child for child in list(app) if local_name(child.tag) == "rdg"]:
            raw_text = "".join(reading.itertext())
            text = normalize_reading_text(raw_text)
            witnesses = split_witnesses(reading.attrib.get("wit", ""))
            if base_text in witnesses:
                base_reading_text = text
            readings.append(
                {
                    "text": text,
                    "witnesses": witnesses,
                    "witness_count": len(witnesses),
                }
            )

        distinct_texts = sorted({reading["text"] for reading in readings})
        unit_kind = "variation"
        if base_reading_text == "":
            unit_kind = "addition_before_or_after_base"
        elif any(reading["text"] == "" for reading in readings):
            unit_kind = "omission_or_alignment_gap"

        units.append(
            {
                "unit_index": index,
                "base_reading": base_reading_text,
                "kind": unit_kind,
                "distinct_readings": distinct_texts,
                "reading_count": len(readings),
                "readings": readings,
            }
        )
    return units


def validate_downloaded_payloads(tei_xml: str, apptext: str) -> None:
    tei_error = analyze_tei_xml(tei_xml)
    if tei_error:
        raise HarvestError(tei_error)

    apptext_error = analyze_apptext(apptext)
    if apptext_error:
        raise HarvestError(apptext_error)


def success_payload(
    book_config: dict[str, Any],
    ref: dict[str, Any],
    document_group_id: int,
    lang: str,
    base_text: str,
    tei_url: str,
    apptext_url: str,
    tei_meta: dict[str, Any],
    apptext_meta: dict[str, Any],
    apptext: str,
    units: list[dict[str, Any]],
) -> dict[str, Any]:
    not_present, present = parse_presence_lists(apptext)
    non_empty_units = [unit for unit in units if len(unit["distinct_readings"]) > 1 or unit["base_reading"]]
    return {
        "status": "success",
        "source": "ntvmr-collate",
        "book": book_config["display_name"],
        "book_slug": book_config["slug"],
        "book_id": book_config["book_id"],
        "chapter": ref["chapter"],
        "verse": ref["verse"],
        "osis": ref["osis"],
        "parameters": {
            "document_group_id": document_group_id,
            "lang": lang,
            "base_text": base_text,
        },
        "source_urls": {
            "tei": tei_url,
            "apptext": apptext_url,
        },
        "fetched_at": datetime.now(UTC).isoformat(),
        "response": {
            "tei": tei_meta,
            "apptext": apptext_meta,
        },
        "presence": {
            "present": present,
            "not_present": not_present,
        },
        "has_apparatus": bool(non_empty_units),
        "unit_count": len(units),
        "units": units,
    }


def error_payload(
    book_config: dict[str, Any],
    ref: dict[str, Any],
    document_group_id: int,
    lang: str,
    base_text: str,
    tei_url: str,
    apptext_url: str,
    kind: str,
    message: str,
) -> dict[str, Any]:
    return {
        "status": "error",
        "source": "ntvmr-collate",
        "book": book_config["display_name"],
        "book_slug": book_config["slug"],
        "book_id": book_config["book_id"],
        "chapter": ref["chapter"],
        "verse": ref["verse"],
        "osis": ref["osis"],
        "parameters": {
            "document_group_id": document_group_id,
            "lang": lang,
            "base_text": base_text,
        },
        "source_urls": {
            "tei": tei_url,
            "apptext": apptext_url,
        },
        "fetched_at": datetime.now(UTC).isoformat(),
        "error": {
            "kind": kind,
            "message": message,
        },
    }


def harvest_one(
    book_config: dict[str, Any],
    ref: dict[str, Any],
    output_dir: Path,
    document_group_id: int,
    lang: str,
    base_text: str,
    timeout: float,
    retries: int,
    force: bool,
) -> dict[str, Any]:
    tei_path = tei_path_for(output_dir, ref)
    txt_path = apptext_path_for(output_dir, ref)
    normalized_path = json_path_for(output_dir, ref)

    if not force and tei_path.exists() and txt_path.exists() and normalized_path.exists():
        return json.loads(normalized_path.read_text(encoding="utf-8"))

    tei_url = build_url(ref["osis"], "tei", document_group_id, lang, base_text)
    apptext_url = build_url(ref["osis"], "apptext", document_group_id, lang, base_text)

    attempts = max(retries, 0) + 1
    try:
        for attempt in range(1, attempts + 1):
            try:
                tei_xml, tei_meta = request_text(tei_url, timeout)
                apptext, apptext_meta = request_text(apptext_url, timeout)
                validate_downloaded_payloads(tei_xml, apptext)
                units = parse_tei_apparatus(tei_xml, base_text)

                payload = success_payload(
                    book_config=book_config,
                    ref=ref,
                    document_group_id=document_group_id,
                    lang=lang,
                    base_text=base_text,
                    tei_url=tei_url,
                    apptext_url=apptext_url,
                    tei_meta=tei_meta,
                    apptext_meta=apptext_meta,
                    apptext=apptext,
                    units=units,
                )
                write_text(tei_path, tei_xml)
                write_text(txt_path, apptext)
                write_json(normalized_path, payload)
                return payload
            except urllib.error.HTTPError as error:
                if error.code < 500 or attempt >= attempts:
                    raise
            except (urllib.error.URLError, TimeoutError, socket.timeout, HarvestError) as error:
                if attempt >= attempts:
                    raise

            time.sleep(min(1.5 * attempt, 5))
    except urllib.error.HTTPError as error:
        payload = error_payload(
            book_config,
            ref,
            document_group_id,
            lang,
            base_text,
            tei_url,
            apptext_url,
            "http_error",
            f"{error.code} {error.reason}",
        )
    except (urllib.error.URLError, TimeoutError, socket.timeout) as error:
        payload = error_payload(
            book_config,
            ref,
            document_group_id,
            lang,
            base_text,
            tei_url,
            apptext_url,
            "network_error",
            str(error),
        )
    except HarvestError as error:
        payload = error_payload(
            book_config,
            ref,
            document_group_id,
            lang,
            base_text,
            tei_url,
            apptext_url,
            "parse_error",
            str(error),
        )
    except Exception as error:  # pragma: no cover - defensive fallback
        payload = error_payload(
            book_config,
            ref,
            document_group_id,
            lang,
            base_text,
            tei_url,
            apptext_url,
            "unexpected_error",
            repr(error),
        )

    write_json(normalized_path, payload)
    return payload


def load_results_from_disk(output_dir: Path, refs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for ref in refs:
        path = json_path_for(output_dir, ref)
        if path.exists():
            results.append(json.loads(path.read_text(encoding="utf-8")))
    return results


def build_index(
    book_config: dict[str, Any],
    output_dir: Path,
    refs: list[dict[str, Any]],
    results: list[dict[str, Any]],
    document_group_id: int,
    lang: str,
    base_text: str,
    started_at: str,
    duration: float,
) -> dict[str, Any]:
    chapters: dict[str, dict[str, int]] = {}
    manifest: list[dict[str, Any]] = []
    success_count = 0
    error_count = 0
    non_empty_count = 0

    result_map = {(item["chapter"], item["verse"]): item for item in results}
    for ref in refs:
        result = result_map.get((ref["chapter"], ref["verse"]))
        if result is None:
            continue
        chapter_summary = chapters.setdefault(
            str(ref["chapter"]),
            {
                "verse_count": 0,
                "success_count": 0,
                "error_count": 0,
                "non_empty_count": 0,
            },
        )
        chapter_summary["verse_count"] += 1

        if result["status"] == "success":
            success_count += 1
            chapter_summary["success_count"] += 1
            if result.get("has_apparatus"):
                non_empty_count += 1
                chapter_summary["non_empty_count"] += 1
        else:
            error_count += 1
            chapter_summary["error_count"] += 1

        manifest.append(
            {
                "osis": ref["osis"],
                "status": result["status"],
                "has_apparatus": result.get("has_apparatus", False),
                "unit_count": result.get("unit_count"),
                "json_path": str(json_path_for(output_dir, ref).relative_to(output_dir)),
                "xml_path": str(tei_path_for(output_dir, ref).relative_to(output_dir)),
                "txt_path": str(apptext_path_for(output_dir, ref).relative_to(output_dir)),
            }
        )

    return {
        "metadata": {
            "generated_at": datetime.now(UTC).isoformat(),
            "started_at": started_at,
            "book": book_config["display_name"],
            "book_slug": book_config["slug"],
            "book_id": book_config["book_id"],
            "osis_book": book_config["osis_book"],
            "source_index": str(Path(book_config["source_index"]).relative_to(ROOT_DIR)),
            "source": "ntvmr-collate",
            "endpoint": COLLATE_ENDPOINT,
            "document_group_id": document_group_id,
            "lang": lang,
            "base_text": base_text,
        },
        "summary": {
            "verse_count": len(manifest),
            "success_count": success_count,
            "error_count": error_count,
            "non_empty_count": non_empty_count,
            "duration_seconds": round(duration, 2),
        },
        "chapters": chapters,
        "verses": manifest,
    }


def main() -> int:
    args = parse_args()
    book_config = BOOK_CONFIGS[args.book]
    refs = filter_refs(load_verse_refs(book_config), args.chapter, args.verse, args.limit)
    output_dir = args.output_dir or (OUTPUT_ROOT / book_config["slug"])
    ensure_dir(output_dir / "xml")
    ensure_dir(output_dir / "txt")
    ensure_dir(output_dir / "json")

    started_at = datetime.now(UTC).isoformat()
    print(
        f"Harvesting collated {book_config['display_name']} apparatus for {len(refs)} verses into {output_dir}",
        file=sys.stderr,
    )

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=max(args.workers, 1)) as executor:
        futures = {
            executor.submit(
                harvest_one,
                book_config=book_config,
                ref=ref,
                output_dir=output_dir,
                document_group_id=args.document_group_id,
                lang=args.lang,
                base_text=args.base_text,
                timeout=args.timeout,
                retries=args.retries,
                force=args.force,
            ): ref
            for ref in refs
        }
        completed = 0
        for future in as_completed(futures):
            ref = futures[future]
            result = future.result()
            completed += 1
            if completed % 10 == 0 or completed == len(refs):
                print(
                    f"[{completed}/{len(refs)}] {ref['osis']} -> {result['status']}",
                    file=sys.stderr,
                )

    duration = time.perf_counter() - started
    results = load_results_from_disk(output_dir, refs)
    index_payload = build_index(
        book_config=book_config,
        output_dir=output_dir,
        refs=refs,
        results=results,
        document_group_id=args.document_group_id,
        lang=args.lang,
        base_text=args.base_text,
        started_at=started_at,
        duration=duration,
    )
    write_json(output_dir / "index.json", index_payload)
    print(
        json.dumps(
            {
                "output_root": str(output_dir),
                "summary": index_payload["summary"],
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
