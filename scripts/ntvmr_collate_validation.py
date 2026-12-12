#!/usr/bin/env python3
"""Shared validation helpers for NTVMR collate payloads."""

from __future__ import annotations

import xml.etree.ElementTree as ET


DIRECT_ERROR_MARKERS = (
    "<html",
    "<!doctype html",
)

STRONG_ASCII_TOKENS = {
    "apache",
    "arial",
    "background",
    "color",
    "errorh1",
    "family",
    "font",
    "http",
    "internal",
    "jasper",
    "server",
    "servlet",
    "status",
    "tahoma",
    "tomcat",
}


def direct_error_markers(content: str) -> list[str]:
    lowered = content.lower()
    markers: list[str] = []
    for marker in DIRECT_ERROR_MARKERS:
        if marker in lowered:
            markers.append(marker)
    return markers


def is_suspicious_ascii_token(text: str) -> bool:
    if not text:
        return False
    if not all(ord(ch) < 128 for ch in text):
        return False
    normalized = text.strip().lower()
    if not normalized:
        return False
    if normalized in STRONG_ASCII_TOKENS:
        return True
    if normalized.startswith("#"):
        return True
    if normalized.endswith("px"):
        return True
    if any(ch.isalpha() for ch in normalized):
        return True
    if normalized.isdigit() and len(normalized) >= 2:
        return True
    return False


def analyze_tei_xml(xml_text: str) -> str | None:
    direct_markers = direct_error_markers(xml_text)
    if direct_markers:
        return f"XML contains direct error markers: {', '.join(direct_markers)}"

    root = ET.fromstring(xml_text)
    ecm_tokens: list[str] = []
    suspicious_tokens: list[str] = []
    for rdg in root.findall(".//{http://www.tei-c.org/ns/1.0}rdg"):
        witnesses = (rdg.attrib.get("wit") or "").split()
        if "ECM" not in witnesses:
            continue
        text = "".join(rdg.itertext()).strip()
        if not text:
            continue
        ecm_tokens.append(text)
        if is_suspicious_ascii_token(text):
            suspicious_tokens.append(text)

    if not ecm_tokens:
        return None

    strong_hits = sorted({token for token in suspicious_tokens if token.lower() in STRONG_ASCII_TOKENS})
    suspicious_ratio = len(suspicious_tokens) / len(ecm_tokens)
    if strong_hits and suspicious_ratio >= 0.2:
        return (
            "XML ECM readings look corrupted by a server error page: "
            f"{len(suspicious_tokens)}/{len(ecm_tokens)} suspicious ASCII tokens; examples: {', '.join(strong_hits[:8])}"
        )
    if len(suspicious_tokens) >= 10 and suspicious_ratio >= 0.5:
        return (
            "XML ECM readings look corrupted by ASCII error payloads: "
            f"{len(suspicious_tokens)}/{len(ecm_tokens)} suspicious tokens"
        )
    return None


def analyze_apptext(txt_text: str) -> str | None:
    direct_markers = direct_error_markers(txt_text)
    if direct_markers:
        return f"TXT contains direct error markers: {', '.join(direct_markers)}"

    labels: list[str] = []
    suspicious_labels: list[str] = []
    for raw_line in txt_text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("Not Present in ") or line.startswith("Present in "):
            continue
        if not line.endswith("]"):
            continue
        label = line[:-1].strip()
        if not label:
            continue
        labels.append(label)
        if is_suspicious_ascii_token(label):
            suspicious_labels.append(label)

    if not labels:
        return None

    strong_hits = sorted({label for label in suspicious_labels if label.lower() in STRONG_ASCII_TOKENS})
    suspicious_ratio = len(suspicious_labels) / len(labels)
    if strong_hits and suspicious_ratio >= 0.2:
        return (
            "TXT headings look corrupted by a server error page: "
            f"{len(suspicious_labels)}/{len(labels)} suspicious ASCII headings; examples: {', '.join(strong_hits[:8])}"
        )
    if len(suspicious_labels) >= 10 and suspicious_ratio >= 0.5:
        return (
            "TXT headings look corrupted by ASCII error payloads: "
            f"{len(suspicious_labels)}/{len(labels)} suspicious headings"
        )
    return None
