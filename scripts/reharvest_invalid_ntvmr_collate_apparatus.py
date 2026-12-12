#!/usr/bin/env python3
"""Re-download affected NTVMR collate verses detected by the checker."""

from __future__ import annotations

import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import UTC, datetime
from pathlib import Path

import check_ntvmr_collate_apparatus as checker
import harvest_ntvmr_collate_apparatus as harvester


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Retry only the NTVMR collate verses that currently look corrupted or otherwise invalid."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=checker.DEFAULT_ROOT,
        help="Root directory to scan. Defaults to data/ntvmr-collate-apparatus.",
    )
    parser.add_argument(
        "--book",
        action="append",
        default=[],
        help="Limit the run to one or more books such as john or matthew.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Retry only the first N affected verses per selected book.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=harvester.DEFAULT_WORKERS,
        help="Concurrent workers for the retry run. Defaults to 2.",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=harvester.DEFAULT_TIMEOUT,
        help="Per-request timeout in seconds. Defaults to 30.",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=harvester.DEFAULT_RETRIES,
        help="Retry count per verse after the first attempt. Defaults to 2.",
    )
    parser.add_argument(
        "--document-group-id",
        type=int,
        default=-1,
        help="NTVMR document group id used for collate. Defaults to -1.",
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
        "--dry-run",
        action="store_true",
        help="Only report which verses would be retried.",
    )
    return parser.parse_args()


def affected_verse_keys(book_dir: Path, findings: list[checker.Finding]) -> list[str]:
    keys = {
        key
        for finding in findings
        for key in [checker.verse_key_for_finding(book_dir, finding)]
        if key is not None
    }
    return sorted(keys, key=lambda value: tuple(int(part) for part in value.split("/")))


def refs_for_keys(book_config: dict[str, object], keys: list[str]) -> list[dict[str, object]]:
    ref_map = {
        (int(ref["chapter"]), int(ref["verse"])): ref
        for ref in harvester.load_verse_refs(book_config)
    }
    selected_refs: list[dict[str, object]] = []
    for key in keys:
        chapter_text, verse_text = key.split("/")
        ref = ref_map.get((int(chapter_text), int(verse_text)))
        if ref is not None:
            selected_refs.append(ref)
    return selected_refs


def rebuild_index(
    book_config: dict[str, object],
    book_dir: Path,
    document_group_id: int,
    lang: str,
    base_text: str,
    started_at: str,
    duration: float,
) -> None:
    refs = harvester.load_verse_refs(book_config)
    results = harvester.load_results_from_disk(book_dir, refs)
    index_payload = harvester.build_index(
        book_config=book_config,
        output_dir=book_dir,
        refs=refs,
        results=results,
        document_group_id=document_group_id,
        lang=lang,
        base_text=base_text,
        started_at=started_at,
        duration=duration,
    )
    harvester.write_json(book_dir / "index.json", index_payload)


def retry_book(
    book_dir: Path,
    args: argparse.Namespace,
) -> dict[str, object]:
    slug = book_dir.name
    if slug not in harvester.BOOK_CONFIGS:
        raise ValueError(f"Unsupported book slug: {slug}")
    book_config = harvester.BOOK_CONFIGS[slug]

    before_summary, findings = checker.scan_book(book_dir)
    keys = affected_verse_keys(book_dir, findings)
    if args.limit is not None:
        keys = keys[: max(args.limit, 0)]
    refs = refs_for_keys(book_config, keys)

    if args.dry_run or not refs:
        return {
            "book": slug,
            "before": before_summary,
            "retried_verses": len(refs),
            "after": before_summary,
        }

    started_at = datetime.now(UTC).isoformat()
    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=max(args.workers, 1)) as executor:
        futures = {
            executor.submit(
                harvester.harvest_one,
                book_config=book_config,
                ref=ref,
                output_dir=book_dir,
                document_group_id=args.document_group_id,
                lang=args.lang,
                base_text=args.base_text,
                timeout=args.timeout,
                retries=args.retries,
                force=True,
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
                    f"[{slug} {completed}/{len(refs)}] {ref['osis']} -> {result['status']}",
                    file=sys.stderr,
                )

    duration = time.perf_counter() - started
    rebuild_index(
        book_config=book_config,
        book_dir=book_dir,
        document_group_id=args.document_group_id,
        lang=args.lang,
        base_text=args.base_text,
        started_at=started_at,
        duration=duration,
    )
    after_summary, _ = checker.scan_book(book_dir)
    return {
        "book": slug,
        "before": before_summary,
        "retried_verses": len(refs),
        "after": after_summary,
    }


def main() -> int:
    args = parse_args()
    books = checker.find_books(args.root, args.book)

    summaries: list[dict[str, object]] = []
    for book_dir in books:
        summaries.append(retry_book(book_dir, args))

    print(
        json.dumps(
            {
                "root": str(args.root),
                "dry_run": args.dry_run,
                "books": summaries,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
