"""Digital Ayurvedic prescription formatter & PDF generator for clinical issuing."""

from __future__ import annotations

import textwrap
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30), name="IST")


def _pdf_escape(raw: str) -> str:
    """Normalize text for Helvetica Type1 Latin-1 PDF strings."""
    cleaned = raw.encode("latin-1", errors="replace").decode("latin-1")
    return cleaned.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _wrap_lines(label: str, value: str, width: int = 80) -> list[str]:
    text = f"{label}: {value}".strip() if label else value.strip()
    return textwrap.wrap(text, width=width) or [""]


def build_prescription_pdf_bytes(
    *,
    clinic_name: str,
    clinic_email: str,
    doctor_name: str,
    doctor_credentials: str,
    doctor_reg_no: str | None,
    patient_name: str,
    patient_code: str,
    visit_date: datetime,
    diagnosis: str,
    medicines: list[dict[str, str]],
    external_therapy: str | None = None,
    pathya_advice: str | None = None,
    follow_up_date: str | None = None,
    doctor_notes: str | None = None,
    appointment_ref: str | None = None,
) -> bytes:
    """Generate a valid single- or multi-page PDF 1.4 prescription document."""
    ist_date = visit_date.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST")
    reg_suffix = f" | Reg: {doctor_reg_no}" if doctor_reg_no else ""
    doc_line = f"Physician: {doctor_name} ({doctor_credentials}){reg_suffix}".strip()

    lines: list[tuple[str, int]] = [
        (f"{clinic_name.upper()} - DIGITAL PRESCRIPTION", 14),
        (f"Pakkam, Gudiyattam, TN 632601 | +91 90259 57054 | {clinic_email}", 9),
        ("-" * 82, 9),
        (doc_line, 10),
        (f"Patient: {patient_name} ({patient_code}) | Date: {ist_date}", 10),
    ]
    if appointment_ref:
        lines.append((f"Appointment Ref: {appointment_ref}", 10))
    lines.append(("-" * 82, 9))
    for w in _wrap_lines("Diagnosis / Assessment", diagnosis, width=78):
        lines.append((w, 11))
    lines.append(("", 9))
    lines.append(("Prescribed Formulations & Medicines:", 11))
    for idx, med in enumerate(medicines, start=1):
        entry = (
            f"{idx}. {med['name']} - {med['dosage']} | {med['timing']} | {med['duration']}"
        )
        for w in textwrap.wrap(entry, width=78):
            lines.append((w, 10))

    if external_therapy:
        lines.append(("", 8))
        lines.append(("External Lepa / Therapy Instructions:", 11))
        for w in textwrap.wrap(external_therapy, width=78):
            lines.append((w, 10))

    if pathya_advice:
        lines.append(("", 8))
        lines.append(("Pathya (Diet & Lifestyle Guidance):", 11))
        for w in textwrap.wrap(pathya_advice, width=78):
            lines.append((w, 10))

    if follow_up_date:
        lines.append(("", 8))
        lines.append((f"Follow-up Review Date: {follow_up_date}", 10))

    if doctor_notes:
        lines.append(("", 8))
        for w in _wrap_lines("Clinical Notes", doctor_notes, width=78):
            lines.append((w, 10))

    lines.append(("", 8))
    lines.append(("-" * 82, 9))
    lines.append(("Issued digitally via Sampoorna Vaidyasala Clinical Portal.", 8))

    # Split into pages (~44 lines per page so content never clips vertically)
    page_chunks: list[list[tuple[str, int]]] = []
    current: list[tuple[str, int]] = []
    for item in lines:
        current.append(item)
        if len(current) >= 44:
            page_chunks.append(current)
            current = []
    if current or not page_chunks:
        page_chunks.append(current)

    objects: list[bytes] = []
    # 1: Catalog, 2: Pages (placeholder), 3: Font Helvetica
    font_obj_num = 3
    page_obj_nums: list[int] = []
    content_entries: list[tuple[int, int, bytes]] = []

    next_obj = 4
    for chunk in page_chunks:
        page_num = next_obj
        content_num = next_obj + 1
        next_obj += 2
        page_obj_nums.append(page_num)

        cmds = ["BT", "50 750 Td"]
        for idx, (text_val, font_size) in enumerate(chunk):
            if idx > 0:
                cmds.append("0 -16 Td")
            cmds.append(f"/F1 {font_size} Tf ({_pdf_escape(text_val)}) Tj")
        cmds.append("ET")
        stream_bytes = "\n".join(cmds).encode("latin-1")
        content_entries.append((page_num, content_num, stream_bytes))

    kids_ref = " ".join(f"{num} 0 R" for num in page_obj_nums)
    objects.append(b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n")
    objects.append(f"2 0 obj << /Type /Pages /Kids [{kids_ref}] /Count {len(page_obj_nums)} >> endobj\n".encode("latin-1"))
    objects.append(b"3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n")

    for page_num, content_num, stream_bytes in content_entries:
        page_obj = (
            f"{page_num} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Contents {content_num} 0 R /Resources << /Font << /F1 {font_obj_num} 0 R >> >> >> endobj\n"
        ).encode("latin-1")
        content_obj = (
            f"{content_num} 0 obj << /Length {len(stream_bytes)} >> stream\n".encode("latin-1")
            + stream_bytes
            + b"\nendstream endobj\n"
        )
        objects.append(page_obj)
        objects.append(content_obj)

    header = b"%PDF-1.4\n"
    body = bytearray()
    offsets: list[int] = [0]
    cursor = len(header)
    for obj_bytes in objects:
        offsets.append(cursor)
        body.extend(obj_bytes)
        cursor += len(obj_bytes)

    xref_start = len(header) + len(body)
    xref_lines = [f"xref\n0 {len(offsets)}\n", "0000000000 65535 f \n"]
    for off in offsets[1:]:
        xref_lines.append(f"{off:010d} 00000 n \n")
    trailer = (
        f"trailer << /Size {len(offsets)} /Root 1 0 R >>\n"
        f"startxref\n{xref_start}\n%%EOF\n"
    )
    return header + bytes(body) + "".join(xref_lines).encode("latin-1") + trailer.encode("latin-1")


def format_prescription_summary(
    *,
    medicines: list[dict[str, str]],
    external_therapy: str | None = None,
    pathya_advice: str | None = None,
    follow_up_date: str | None = None,
) -> str:
    """Create a concise clinical summary string for the Patient Portal card."""
    med_parts = [f"{m['name']} ({m['dosage']}, {m['timing']} for {m['duration']})" for m in medicines]
    parts = [f"Rx: {'; '.join(med_parts)}"]
    if external_therapy:
        parts.append(f"External: {external_therapy}")
    if pathya_advice:
        parts.append(f"Pathya: {pathya_advice}")
    if follow_up_date:
        parts.append(f"Follow-up: {follow_up_date}")
    return " | ".join(parts)[:1950]
