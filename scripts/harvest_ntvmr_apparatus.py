#!/usr/bin/env python3
"""Harvest official NTVMR apparatus data verse-by-verse.

The current default target is the Gospel of John via the public
`variant/apparatus/get` XML endpoint. The script stores the raw XML
response for each verse and writes a normalized JSON companion file
that is easier to consume from local tooling or a website build step.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT_DIR = ROOT_DIR / "data" / "ntvmr-apparatus"
DEFAULT_TIMEOUT = 20.0
DEFAULT_WORKERS = 3
USER_AGENT = "2-Quellen-Theorie NTVMR Harvester/1.0"
API_ENDPOINT = "https://ntvmr.uni-muenster.de/community/vmr/api/variant/apparatus/get/"


BOOKS = {
    "john": {
        "book_id": 43,
        "display_name": "John",
        "osis_book": "John",
        "default_project_name": "ECM John",
        "source_index": ROOT_DIR / "data" / "interlinear" / "opengnt-gospels" / "43" / "index.json",
    }
}


@dataclass(frozen=True)
class VerseRef:
    chapter: int
    verse: int
    osis: str

    @property
    def chapter_key(self) -> str:
        return f"{self.chapter:02d}"

    @property
    def verse_key(self) -> str:
        return f"{self.verse:03d}"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Harvest official NTVMR variant apparatus XML and normalized JSON "
            "for a Gospel book."
        )
    )
    parser.add_argument(
        "--book",
        choices=sorted(BOOKS.keys()),
        default="john",
        help="Gospel book to harvest. Defaults to john.",
    )
    parser.add_argument(
        "--project-name",
        default=None,
        help="NTVMR project name. Defaults to the configured book-specific project.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Root output directory. Defaults to data/ntvmr-apparatus.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=DEFAULT_WORKERS,
        help="Concurrent fetch workers. Defaults to 3.",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=DEFAULT_TIMEOUT,
        help="Per-request timeout in seconds. Defaults to 20.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Refetch verses even if XML and JSON output already exist.",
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
        help="Stop after the first N verse requests after filtering.",
    )
    return parser.parse_args()


def load_book_plan(book_key: str) -> tuple[dict[str, Any], list[VerseRef]]:
    book_config = BOOKS[book_key]
    source_index = Path(book_config["source_index"])
    if not source_index.exists():
        raise FileNotFoundError(f"Missing source index for {book_key}: {source_index}")

    index_data = json.loads(source_index.read_text(encoding="utf-8"))
    chapters = index_data.get("chapters", {})
    if not chapters:
        raise ValueError(f"No chapter data found in {source_index}")

    refs: list[VerseRef] = []
    for chapter_key in sorted(chapters.keys(), key=lambda value: int(value)):
        chapter_num = int(chapter_key)
        max_verse = int(chapters[chapter_key]["max_verse"])
        for verse_num in range(1, max_verse + 1):
            refs.append(
                VerseRef(
                    chapter=chapter_num,
                    verse=verse_num,
                    osis=f"{book_config['osis_book']}.{chapter_num}.{verse_num}",
                )
            )
    return book_config, refs


def filter_refs(refs: list[VerseRef], chapter: int | None, verse: int | None, limit: int | None) -> list[VerseRef]:
    if verse is not None and chapter is None:
        raise ValueError("--verse requires --chapter")

    filtered = refs
    if chapter is not None:
        filtered = [ref for ref in filtered if ref.chapter == chapter]
    if verse is not None:
        filtered = [ref for ref in filtered if ref.verse == verse]
    if limit is not None:
        filtered = filtered[: max(limit, 0)]
    if not filtered:
        raise ValueError("No verses matched the requested filters")
    return filtered


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def build_url(project_name: str, verse_ref: VerseRef) -> str:
    params = urllib.parse.urlencode(
        {
            "projectName": project_name,
            "indexContent": verse_ref.osis,
            "format": "xml",
        }
    )
    return f"{API_ENDPOINT}?{params}"


def strip_tag_name(tag_name: str) -> str:
    if "}" in tag_name:
        return tag_name.split("}", 1)[1]
    return tag_name


def split_witnesses(witness_string: str) -> list[str]:
    return [token for token in witness_string.split() if token]


def inner_xml(element: ET.Element | None) -> str:
    if element is None:
        return ""
    parts: list[str] = []
    if element.text and element.text.strip():
        parts.append(element.text.strip())
    for child in list(element):
        parts.append(ET.tostring(child, encoding="unicode"))
    return "".join(parts).strip()


def normalize_segments_xml(
    raw_xml: str,
    verse_ref: VerseRef,
    project_name: str,
    source_url: str,
    response_meta: dict[str, Any],
) -> dict[str, Any]:
    root = ET.fromstring(raw_xml)
    if strip_tag_name(root.tag) != "segments":
        raise ValueError(f"Unexpected root element: {root.tag}")

    fully_lac_element = root.find("fullyLacWits")
    fully_lac_raw = inner_xml(fully_lac_element)
    fully_lac_text = " ".join(fully_lac_element.itertext()).strip() if fully_lac_element is not None else ""
    fully_lac_witnesses = split_witnesses(fully_lac_text)

    segments: list[dict[str, Any]] = []
    for segment in root.findall("segment"):
        readings: list[dict[str, Any]] = []
        readings_parent = segment.find("segmentReadings")
        if readings_parent is not None:
            for reading in readings_parent.findall("segmentReading"):
                witness_string = reading.attrib.get("witnesses", "").strip()
                reading_subtext = inner_xml(reading.find("readingSubtext"))
                readings.append(
                    {
                        "label": reading.attrib.get("label", ""),
                        "reading": reading.attrib.get("reading", ""),
                        "segment_reading_id": reading.attrib.get("segmentReadingID"),
                        "witnesses": split_witnesses(witness_string),
                        "witness_string": witness_string,
                        "reading_subtext": reading_subtext or None,
                    }
                )

        segments.append(
            {
                "segment_id": segment.attrib.get("segmentID") or segment.attrib.get("segID"),
                "segment_group_id": segment.attrib.get("segID"),
                "index_content": segment.attrib.get("indexContent"),
                "display_verse": segment.attrib.get("verse"),
                "name": segment.attrib.get("name") or None,
                "wordsegs": int(segment.attrib["wordsegs"]) if segment.attrib.get("wordsegs") else None,
                "context_description": (segment.findtext("contextDescription") or "").strip() or None,
                "reading_count": len(readings),
                "readings": readings,
            }
        )

    segment_count = int(root.attrib.get("count", len(segments)))

    return {
        "status": "success",
        "book": "John",
        "chapter": verse_ref.chapter,
        "verse": verse_ref.verse,
        "osis": verse_ref.osis,
        "project_name": project_name,
        "source_url": source_url,
        "fetched_at": datetime.now(UTC).isoformat(),
        "response": response_meta,
        "has_apparatus": bool(segments),
        "segment_count": segment_count,
        "fully_lac_witnesses": fully_lac_witnesses,
        "fully_lac_raw_xml": fully_lac_raw or None,
        "segments": segments,
    }


def request_xml(url: str, timeout: float) -> tuple[str, dict[str, Any]]:
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/xml,text/xml;q=0.9,*/*;q=0.8",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        charset = response.headers.get_content_charset() or "utf-8"
        raw_xml = response.read().decode(charset, errors="replace")
        meta = {
            "http_status": response.status,
            "content_type": response.headers.get("Content-Type"),
            "content_length": response.headers.get("Content-Length"),
        }
        return raw_xml, meta


def json_path_for(root: Path, verse_ref: VerseRef) -> Path:
    return root / "json" / verse_ref.chapter_key / f"{verse_ref.verse_key}.json"


def xml_path_for(root: Path, verse_ref: VerseRef) -> Path:
    return root / "xml" / verse_ref.chapter_key / f"{verse_ref.verse_key}.xml"


def load_existing_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, payload: dict[str, Any]) -> None:
    ensure_dir(path.parent)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_xml(path: Path, raw_xml: str) -> None:
    ensure_dir(path.parent)
    path.write_text(raw_xml.strip() + "\n", encoding="utf-8")


def load_results_from_disk(refs: list[VerseRef], output_root: Path, project_name: str) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for ref in refs:
        normalized_path = json_path_for(output_root, ref)
        if normalized_path.exists():
            results.append(load_existing_json(normalized_path))
            continue

        results.append(
            {
                "status": "error",
                "book": "John",
                "chapter": ref.chapter,
                "verse": ref.verse,
                "osis": ref.osis,
                "project_name": project_name,
                "source_url": build_url(project_name, ref),
                "fetched_at": datetime.now(UTC).isoformat(),
                "error": {
                    "kind": "missing_output",
                    "message": f"Missing normalized JSON output: {normalized_path}",
                },
            }
        )
    return results


def harvest_one(
    verse_ref: VerseRef,
    output_root: Path,
    project_name: str,
    timeout: float,
    force: bool,
) -> dict[str, Any]:
    normalized_path = json_path_for(output_root, verse_ref)
    raw_xml_path = xml_path_for(output_root, verse_ref)

    if not force and normalized_path.exists() and raw_xml_path.exists():
        cached = load_existing_json(normalized_path)
        cached.setdefault("cache", {})
        cached["cache"]["used_existing_files"] = True
        return cached

    source_url = build_url(project_name, verse_ref)

    try:
        raw_xml, response_meta = request_xml(source_url, timeout=timeout)
        normalized = normalize_segments_xml(
            raw_xml=raw_xml,
            verse_ref=verse_ref,
            project_name=project_name,
            source_url=source_url,
            response_meta=response_meta,
        )
        write_xml(raw_xml_path, raw_xml)
        write_json(normalized_path, normalized)
        return normalized
    except urllib.error.HTTPError as error:
        payload = {
            "status": "error",
            "book": "John",
            "chapter": verse_ref.chapter,
            "verse": verse_ref.verse,
            "osis": verse_ref.osis,
            "project_name": project_name,
            "source_url": source_url,
            "fetched_at": datetime.now(UTC).isoformat(),
            "error": {
                "kind": "http_error",
                "code": error.code,
                "reason": str(error.reason),
            },
        }
        write_json(normalized_path, payload)
        return payload
    except (urllib.error.URLError, TimeoutError) as error:
        payload = {
            "status": "error",
            "book": "John",
            "chapter": verse_ref.chapter,
            "verse": verse_ref.verse,
            "osis": verse_ref.osis,
            "project_name": project_name,
            "source_url": source_url,
            "fetched_at": datetime.now(UTC).isoformat(),
            "error": {
                "kind": "network_error",
                "message": str(error),
            },
        }
        write_json(normalized_path, payload)
        return payload
    except ET.ParseError as error:
        payload = {
            "status": "error",
            "book": "John",
            "chapter": verse_ref.chapter,
            "verse": verse_ref.verse,
            "osis": verse_ref.osis,
            "project_name": project_name,
            "source_url": source_url,
            "fetched_at": datetime.now(UTC).isoformat(),
            "error": {
                "kind": "parse_error",
                "message": str(error),
            },
        }
        write_json(normalized_path, payload)
        return payload


def summarise_results(
    verse_results: list[dict[str, Any]],
    book_config: dict[str, Any],
    project_name: str,
    output_root: Path,
    started_at: str,
) -> dict[str, Any]:
    by_chapter: dict[str, dict[str, Any]] = {}
    manifest: list[dict[str, Any]] = []
    success_count = 0
    non_empty_count = 0
    empty_count = 0
    error_count = 0

    sorted_results = sorted(verse_results, key=lambda item: (item["chapter"], item["verse"]))
    for result in sorted_results:
        chapter_key = str(result["chapter"])
        chapter_summary = by_chapter.setdefault(
            chapter_key,
            {
                "verse_count": 0,
                "success_count": 0,
                "non_empty_count": 0,
                "empty_count": 0,
                "error_count": 0,
            },
        )
        chapter_summary["verse_count"] += 1

        status = result.get("status")
        has_apparatus = bool(result.get("has_apparatus"))
        if status == "success":
            success_count += 1
            chapter_summary["success_count"] += 1
            if has_apparatus:
                non_empty_count += 1
                chapter_summary["non_empty_count"] += 1
            else:
                empty_count += 1
                chapter_summary["empty_count"] += 1
        else:
            error_count += 1
            chapter_summary["error_count"] += 1

        verse_ref = VerseRef(result["chapter"], result["verse"], result["osis"])
        manifest.append(
            {
                "osis": result["osis"],
                "status": status,
                "has_apparatus": has_apparatus,
                "segment_count": result.get("segment_count"),
                "json_path": str(json_path_for(output_root, verse_ref).relative_to(output_root)),
                "xml_path": str(xml_path_for(output_root, verse_ref).relative_to(output_root)),
            }
        )

    return {
        "metadata": {
            "generated_at": datetime.now(UTC).isoformat(),
            "started_at": started_at,
            "book": book_config["display_name"],
            "book_slug": "john",
            "book_id": book_config["book_id"],
            "osis_book": book_config["osis_book"],
            "project_name": project_name,
            "source_index": str(Path(book_config["source_index"]).relative_to(ROOT_DIR)),
            "api_endpoint": API_ENDPOINT,
        },
        "summary": {
            "verse_count": len(sorted_results),
            "success_count": success_count,
            "non_empty_count": non_empty_count,
            "empty_count": empty_count,
            "error_count": error_count,
        },
        "chapters": by_chapter,
        "verses": manifest,
    }


def main() -> int:
    args = parse_args()
    started_at = datetime.now(UTC).isoformat()
    book_config, refs = load_book_plan(args.book)
    refs = filter_refs(refs, args.chapter, args.verse, args.limit)
    project_name = args.project_name or book_config["default_project_name"]
    output_root = args.output_dir / args.book

    ensure_dir(output_root / "json")
    ensure_dir(output_root / "xml")

    print(
        f"Harvesting {len(refs)} verses for {book_config['display_name']} "
        f"using project '{project_name}' into {output_root}",
        file=sys.stderr,
    )

    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=max(args.workers, 1)) as executor:
        future_map = {
            executor.submit(
                harvest_one,
                verse_ref=ref,
                output_root=output_root,
                project_name=project_name,
                timeout=args.timeout,
                force=args.force,
            ): ref
            for ref in refs
        }

        completed = 0
        for future in as_completed(future_map):
            ref = future_map[future]
            result = future.result()
            completed += 1
            if completed % 25 == 0 or completed == len(refs):
                print(
                    f"[{completed}/{len(refs)}] {ref.osis} -> {result.get('status')}",
                    file=sys.stderr,
                )

    duration = time.perf_counter() - started
    verse_results = load_results_from_disk(refs, output_root, project_name)
    index_payload = summarise_results(
        verse_results=verse_results,
        book_config=book_config,
        project_name=project_name,
        output_root=output_root,
        started_at=started_at,
    )
    index_payload["summary"]["duration_seconds"] = round(duration, 2)

    write_json(output_root / "index.json", index_payload)
    print(
        json.dumps(
            {
                "output_root": str(output_root),
                "summary": index_payload["summary"],
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
