#!/usr/bin/env python3
"""Verify downloaded NTVMR collate apparatus files.

The checker walks through one or more books under
`data/ntvmr-collate-apparatus/<book>/` and validates that:

- every verse JSON can be parsed
- success payloads have the expected companion XML/TXT files
- XML files are parseable
- HTTP metadata does not indicate a failed download
- `index.json` summaries match the verse files on disk
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ntvmr_collate_validation import analyze_apptext, analyze_tei_xml


ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_ROOT = ROOT_DIR / "data" / "ntvmr-collate-apparatus"


@dataclass
class Finding:
    severity: str
    book: str
    path: str
    message: str


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Check NTVMR collate downloads for missing files, broken JSON/XML, and recorded errors."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=DEFAULT_ROOT,
        help="Root directory to scan. Defaults to data/ntvmr-collate-apparatus.",
    )
    parser.add_argument(
        "--book",
        action="append",
        default=[],
        help="Limit the scan to one or more books such as john or matthew.",
    )
    parser.add_argument(
        "--show-ok",
        action="store_true",
        help="Also print per-book OK lines.",
    )
    return parser.parse_args()


def find_books(root: Path, selected_books: list[str]) -> list[Path]:
    if not root.exists():
        raise FileNotFoundError(f"Missing collate output root: {root}")

    if selected_books:
        books = [root / slug for slug in selected_books]
    else:
        books = sorted(path for path in root.iterdir() if path.is_dir())

    missing = [path.name for path in books if not path.exists()]
    if missing:
        raise FileNotFoundError(f"Unknown book directories: {', '.join(sorted(missing))}")
    return books


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def check_success_payload(book_slug: str, json_path: Path, payload: dict[str, Any]) -> list[Finding]:
    findings: list[Finding] = []
    chapter = int(payload["chapter"])
    verse = int(payload["verse"])
    xml_path = json_path.parents[2] / "xml" / f"{chapter:02d}" / f"{verse:03d}.xml"
    txt_path = json_path.parents[2] / "txt" / f"{chapter:02d}" / f"{verse:03d}.txt"

    payload_book_slug = payload.get("book_slug")
    if payload_book_slug is not None and payload_book_slug != book_slug:
        findings.append(
            Finding("error", book_slug, str(json_path), f"book_slug mismatch: {payload_book_slug!r}")
        )

    units = payload.get("units")
    if not isinstance(units, list):
        findings.append(Finding("error", book_slug, str(json_path), "units is missing or not a list"))
    elif payload.get("unit_count") != len(units):
        findings.append(
            Finding(
                "error",
                book_slug,
                str(json_path),
                f"unit_count mismatch: declared {payload.get('unit_count')} but found {len(units)}",
            )
        )

    response = payload.get("response", {})
    tei_status = response.get("tei", {}).get("http_status")
    apptext_status = response.get("apptext", {}).get("http_status")
    if tei_status != 200:
        findings.append(Finding("error", book_slug, str(json_path), f"tei http_status is {tei_status!r}, expected 200"))
    if apptext_status != 200:
        findings.append(
            Finding("error", book_slug, str(json_path), f"apptext http_status is {apptext_status!r}, expected 200")
        )

    if not xml_path.exists():
        findings.append(Finding("error", book_slug, str(xml_path), "missing companion XML file"))
    else:
        xml_text = xml_path.read_text(encoding="utf-8")
        if not xml_text.strip():
            findings.append(Finding("error", book_slug, str(xml_path), "XML file is empty"))
        else:
            try:
                error_message = analyze_tei_xml(xml_text)
            except Exception as error:
                findings.append(Finding("error", book_slug, str(xml_path), f"XML parse error: {error}"))
            else:
                if error_message:
                    findings.append(Finding("error", book_slug, str(xml_path), error_message))

    if not txt_path.exists():
        findings.append(Finding("error", book_slug, str(txt_path), "missing companion TXT file"))
    else:
        txt_text = txt_path.read_text(encoding="utf-8")
        if not txt_text.strip():
            findings.append(Finding("error", book_slug, str(txt_path), "TXT file is empty"))
        else:
            error_message = analyze_apptext(txt_text)
            if error_message:
                findings.append(Finding("error", book_slug, str(txt_path), error_message))

    presence = payload.get("presence", {})
    if not isinstance(presence.get("present"), list):
        findings.append(Finding("error", book_slug, str(json_path), "presence.present is missing or not a list"))
    if not isinstance(presence.get("not_present"), list):
        findings.append(Finding("error", book_slug, str(json_path), "presence.not_present is missing or not a list"))

    return findings


def check_verse_json(book_slug: str, json_path: Path) -> tuple[dict[str, Any] | None, list[Finding]]:
    try:
        payload = load_json(json_path)
    except json.JSONDecodeError as error:
        return None, [Finding("error", book_slug, str(json_path), f"invalid JSON: {error}")]

    findings: list[Finding] = []
    status = payload.get("status")
    if status == "success":
        findings.extend(check_success_payload(book_slug, json_path, payload))
    elif status == "error":
        error_message = payload.get("error", {}).get("message", "unknown error")
        findings.append(Finding("error", book_slug, str(json_path), f"recorded download error: {error_message}"))
    else:
        findings.append(Finding("error", book_slug, str(json_path), f"unexpected status: {status!r}"))

    return payload, findings


def check_index(book_slug: str, book_dir: Path, verse_payloads: list[dict[str, Any]]) -> list[Finding]:
    index_path = book_dir / "index.json"
    findings: list[Finding] = []
    if not index_path.exists():
        return [Finding("error", book_slug, str(index_path), "missing index.json")]

    try:
        index = load_json(index_path)
    except json.JSONDecodeError as error:
        return [Finding("error", book_slug, str(index_path), f"invalid index JSON: {error}")]

    summary = index.get("summary", {})
    verses = index.get("verses", [])
    success_count = sum(1 for payload in verse_payloads if payload.get("status") == "success")
    error_count = sum(1 for payload in verse_payloads if payload.get("status") == "error")
    non_empty_count = sum(
        1 for payload in verse_payloads if payload.get("status") == "success" and payload.get("has_apparatus")
    )

    expected = {
        "verse_count": len(verse_payloads),
        "success_count": success_count,
        "error_count": error_count,
        "non_empty_count": non_empty_count,
    }
    for key, value in expected.items():
        actual = summary.get(key)
        if actual != value:
            findings.append(
                Finding(
                    "error",
                    book_slug,
                    str(index_path),
                    f"summary.{key} mismatch: index has {actual!r}, files show {value!r}",
                )
            )

    if not isinstance(verses, list):
        findings.append(Finding("error", book_slug, str(index_path), "index verses list is missing or invalid"))
    elif len(verses) != len(verse_payloads):
        findings.append(
            Finding(
                "error",
                book_slug,
                str(index_path),
                f"index verses length mismatch: index has {len(verses)}, files show {len(verse_payloads)}",
            )
        )

    return findings


def verse_key_for_finding(book_dir: Path, finding: Finding) -> str | None:
    path = Path(finding.path)
    try:
        relative = path.relative_to(book_dir)
    except ValueError:
        return None
    if relative.name == "index.json":
        return None
    if len(relative.parts) >= 3 and relative.parts[0] in {"json", "xml", "txt"}:
        chapter = relative.parts[1]
        verse = Path(relative.parts[2]).stem
        return f"{chapter}/{verse}"
    return None


def scan_book(book_dir: Path) -> tuple[dict[str, Any], list[Finding]]:
    book_slug = book_dir.name
    json_dir = book_dir / "json"
    findings: list[Finding] = []
    if not json_dir.exists():
        return (
            {
                "book": book_slug,
                "verse_json_files": 0,
                "errors": 1,
                "warnings": 0,
            },
            [Finding("error", book_slug, str(json_dir), "missing json directory")],
        )

    verse_payloads: list[dict[str, Any]] = []
    json_files = sorted(path for path in json_dir.rglob("*.json") if path.name != "index.json")
    for json_path in json_files:
        payload, item_findings = check_verse_json(book_slug, json_path)
        findings.extend(item_findings)
        if payload is not None:
            verse_payloads.append(payload)

    findings.extend(check_index(book_slug, book_dir, verse_payloads))
    errors = sum(1 for finding in findings if finding.severity == "error")
    warnings = sum(1 for finding in findings if finding.severity == "warning")
    affected_verses = {
        verse_key
        for finding in findings
        for verse_key in [verse_key_for_finding(book_dir, finding)]
        if verse_key is not None
    }
    summary = {
        "book": book_slug,
        "verse_json_files": len(json_files),
        "affected_verses": len(affected_verses),
        "errors": errors,
        "warnings": warnings,
    }
    return summary, findings


def main() -> int:
    args = parse_args()
    books = find_books(args.root, args.book)

    all_findings: list[Finding] = []
    summaries: list[dict[str, Any]] = []
    for book_dir in books:
        summary, findings = scan_book(book_dir)
        summaries.append(summary)
        all_findings.extend(findings)
        if args.show_ok and not findings:
            print(f"OK {summary['book']}: {summary['verse_json_files']} verse files checked")

    errors = [finding for finding in all_findings if finding.severity == "error"]
    warnings = [finding for finding in all_findings if finding.severity == "warning"]

    result = {
        "root": str(args.root),
        "books": summaries,
        "error_count": len(errors),
        "warning_count": len(warnings),
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))

    for finding in errors[:50]:
        print(f"ERROR [{finding.book}] {finding.path}: {finding.message}", file=sys.stderr)
    for finding in warnings[:50]:
        print(f"WARNING [{finding.book}] {finding.path}: {finding.message}", file=sys.stderr)

    if len(errors) > 50:
        print(f"... {len(errors) - 50} weitere Fehler ausgelassen", file=sys.stderr)
    if len(warnings) > 50:
        print(f"... {len(warnings) - 50} weitere Warnungen ausgelassen", file=sys.stderr)

    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
