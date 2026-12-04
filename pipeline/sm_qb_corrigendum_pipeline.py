# -*- coding: utf-8 -*-
"""
pipeline/sm_qb_corrigendum_pipeline.py
5-Stage Study Material (SM) -> Question Bank (QB) -> Corrigendum Pipeline:

Stage 1: Sync Google Drive SM/DT & SM/IDT folders -> 'SM Summary' sheet (register new PDFs first).
Stage 2: Process SM Headings (Col C), Sub-headings (Col D), Original SM Content (Col E), and
         zero-omission kid-friendly Provision Summary with keywords (Col F) -> 'SM' sheet + update 'SM Summary' to 100%.
Stage 3: (Only after all SM Summary rows = 100%) Generate Kinetic Studio Prompts from Col F (Col G)
         and Drive Audio File (Col H) for every row in 'SM' (Cols I-K left empty).
Stage 4: (Only after all SM presentations/voices complete) Process Drive QB/DT & QB/IDT -> 'QB' sheet.
Stage 5: (Only after QB complete) Process Drive Corrigendum/DT & Corrigendum/IDT -> 'Corrigendum' sheet.
"""

import os
import sys
import re
import io
import json
import time
import shutil
import argparse
from typing import Dict, Any, List, Optional, Tuple

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

try:
    sys.stdout.reconfigure(encoding='utf-8', line_buffering=True)
except Exception:
    pass

import pymupdf
from docx import Document as DocxDocument
from google.genai import types
from googleapiclient.http import MediaIoBaseDownload

from pipeline.key_rotator import rotator, AllKeysQuotaExhaustedError
from pipeline.cloud_pipeline_runner import (
    sheets_service,
    drive_service,
    SPREADSHEET_ID,
    sanitize_and_format_text,
)
from pipeline.prompt_generator import (
    generate_presentation_prompt,
    synthesize_and_upload_prompt_audio,
)
from pipeline.synthesize_discrete_points import is_audio_ready

# Google Drive Folder IDs (created under 'DT and IDT')
DRIVE_FOLDERS = {
    "SM": {
        "root": "1mq8QJdDSAYR5YdcldfPkEDq9LXPeJl6U",
        "DT": "1FCZcB4Ts55OcGdZx3htlhoOBQgLCKGg-",
        "IDT": "1Nfm_fpCjHIxzqB4Izo-ekbNLUNqpqJFv",
    },
    "QB": {
        "root": "1uBcmQQMPlEw1J_M878YHwolvgz3WIduD",
        "DT": "15WLo3R0qJ3hEfI5EfQ2N9ywIiDvOF_Bf",
        "IDT": "143GnxhlJMY8CpV9EdfOQ3Dl12E-xzYV3",
    },
    "Corrigendum": {
        "root": "1nW2OuB3FXFdVw7IQmNoI7xMgD47nnXBp",
        "DT": "1Lgaca1GjOJ9enKSepLahAcrERPjq4mul",
        "IDT": "1WIOVAk7u1Lmg--Z4lpv6MiEQoFxlqlL7",
    },
}

DRIVE_CACHE_DIR = os.path.join(PROJECT_ROOT, "data", "drive_cache")
MODELS_TO_TRY = [
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-flash-lite-latest",
]


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(text or "").lower()).strip("_")[:48] or "item"


def parse_chapter_from_filename(filename: str) -> int:
    """Extracts chapter number from filenames containing c1, ch1, chapter 1, etc."""
    m = re.search(r"(?:chapter|ch|c)[\s_\-]*(\d+)", filename, re.IGNORECASE)
    if m:
        return int(m.group(1))
    m2 = re.search(r"(\d+)", filename)
    return int(m2.group(1)) if m2 else 1


def list_drive_files(folder_id: str) -> List[Dict[str, Any]]:
    if not drive_service:
        return []
    q = f"'{folder_id}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'"
    files = []
    page_token = None
    while True:
        res = drive_service.files().list(
            q=q,
            fields="nextPageToken, files(id, name, mimeType, modifiedTime)",
            pageToken=page_token,
        ).execute()
        files.extend(res.get("files", []))
        page_token = res.get("nextPageToken")
        if not page_token:
            break
    return sorted(files, key=lambda f: (parse_chapter_from_filename(f["name"]), f["name"]))


def download_drive_file(file_meta: Dict[str, Any], dest_dir: str) -> str:
    """Downloads a Drive file (or exports Google Doc as docx) to dest_dir."""
    os.makedirs(dest_dir, exist_ok=True)
    fid = file_meta["id"]
    name = file_meta["name"]
    mime = file_meta.get("mimeType", "")

    if mime == "application/vnd.google-apps.document":
        out_name = os.path.splitext(name)[0] + ".docx"
        out_path = os.path.join(dest_dir, out_name)
        request = drive_service.files().export_media(
            fileId=fid,
            mimeType="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
    else:
        out_path = os.path.join(dest_dir, name)
        request = drive_service.files().get_media(fileId=fid)

    fh = io.FileIO(out_path, "wb")
    downloader = MediaIoBaseDownload(fh, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    fh.close()
    return out_path


def extract_text_from_file(file_path: str) -> str:
    """Extracts clean text from PDF, DOCX, or TXT."""
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        doc = pymupdf.open(file_path)
        pages = []
        for idx, page in enumerate(doc, 1):
            pages.append(f"--- PAGE {idx} ---\n{page.get_text('text')}")
        doc.close()
        return "\n".join(pages)
    if ext == ".docx":
        doc = DocxDocument(file_path)
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for tbl in doc.tables:
            for row in tbl.rows:
                row_txt = " | ".join(c.text.strip() for c in row.cells if c.text.strip())
                if row_txt:
                    parts.append(row_txt)
        return "\n".join(parts)
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def _call_gemini_json(prompt_text: str, system_inst: str = "") -> Any:
    """Calls Gemini and parses JSON response using KeyRotator."""
    def _call(client):
        last_err = None
        for m in MODELS_TO_TRY:
            try:
                cfg = types.GenerateContentConfig(
                    temperature=0.2,
                    max_output_tokens=16384,
                    response_mime_type="application/json",
                )
                if system_inst:
                    cfg.system_instruction = system_inst
                resp = client.models.generate_content(
                    model=m,
                    contents=[prompt_text],
                    config=cfg,
                )
                raw = (resp.text or "").strip()
                raw = re.sub(r"^```[\w]*\s*", "", raw)
                raw = re.sub(r"\s*```$", "", raw).strip()
                return json.loads(raw)
            except Exception as e:
                last_err = e
                continue
        raise last_err

    return rotator.execute_with_retry(_call, timeout_ms=60000)


def _read_sheet(tab_name: str) -> List[List[str]]:
    res = sheets_service.spreadsheets().values().get(
        spreadsheetId=SPREADSHEET_ID,
        range=f"'{tab_name}'!A1:Z5000",
    ).execute()
    return res.get("values", [])


def _append_row(tab_name: str, row: List[Any]):
    sheets_service.spreadsheets().values().append(
        spreadsheetId=SPREADSHEET_ID,
        range=f"'{tab_name}'!A1",
        valueInputOption="RAW",
        insertDataOption="INSERT_ROWS",
        body={"values": [row]},
    ).execute()


def _update_row(tab_name: str, row_num_1based: int, row: List[Any]):
    sheets_service.spreadsheets().values().update(
        spreadsheetId=SPREADSHEET_ID,
        range=f"'{tab_name}'!A{row_num_1based}",
        valueInputOption="RAW",
        body={"values": [row]},
    ).execute()


# =====================================================================
# STAGE 1: Sync SM/DT & SM/IDT Drive folders -> 'SM Summary' sheet
# =====================================================================
def extract_sm_headings_structure(subject: str, chapter: int, file_path: str) -> List[Dict[str, Any]]:
    """
    Uses Gemini to extract all 1.1 / 1.2 / ... Headings (where 1. is the Chapter Name),
    their 1.1.1 / 1.1.2 Sub-headings (Col D), and any inner Sub-sub-headings (Col E),
    caching locally to avoid repeat API calls.
    """
    cache_dir = os.path.join(DRIVE_CACHE_DIR, "sm", subject.lower())
    os.makedirs(cache_dir, exist_ok=True)
    cache_file = os.path.join(cache_dir, f"ch{chapter}_headings.json")
    if os.path.exists(cache_file):
        with open(cache_file, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list) and data:
                return data

    full_text = extract_text_from_file(file_path)
    prompt = f"""Analyze this {subject} Chapter {chapter} Study Material text.
Note the exact numbering hierarchy:
- Top-level number (like "1.", "Chapter 1") is the CHAPTER NAME (do NOT treat the chapter name itself as a heading).
- Second-level numbers (like "{chapter}.1", "{chapter}.2", "{chapter}.3", ...) are the HEADINGS (Col C: Heading).
- Third-level numbers inside a heading (like "{chapter}.1.1", "{chapter}.1.2", or numbered/lettered sub-sections under it) are the SUB-HEADINGS (Col D: Sub-heading).
- Do NOT over-divide into tiny fourth-level fragments. Keep only clean Headings and Sub-headings.

Extract ALL Headings ({chapter}.1, {chapter}.2, ...) in exact order:
- If a Heading has NO Sub-headings, set "sub_headings" to [].
- Return a JSON array:
  [
    {{
      "heading": "{chapter}.1 Exact Heading Name",
      "sub_headings": [
        {{
          "title": "{chapter}.1.1 Exact Sub-heading Name"
        }}
      ],
      "content_excerpt": "Brief 1-line marker of where this heading starts/ends"
    }}
  ]

Study Material Text (truncated to 250000 chars):
{full_text[:250000]}
"""
    headings = _call_gemini_json(prompt)
    if not isinstance(headings, list) or not headings:
        raise RuntimeError(f"Failed to extract headings from {file_path}")
    with open(cache_file, "w", encoding="utf-8") as f:
        json.dump(headings, f, ensure_ascii=False, indent=2)
    return headings


def sync_sm_folders_to_summary() -> List[Dict[str, Any]]:
    """
    Checks SM/DT and SM/IDT Drive folders against 'SM Summary' sheet.
    Registers any newly added chapter files and returns the full summary list.
    """
    print("\n=== STAGE 1: Syncing Drive SM (DT & IDT) -> 'SM Summary' Sheet ===")
    rows = _read_sheet("SM Summary")
    existing_keys = {}
    summary_records = []

    for r_idx, r in enumerate(rows[1:], start=2):
        if len(r) < 3:
            continue
        subj = str(r[0]).strip().upper()
        fname = str(r[1]).strip()
        ch = int(r[2]) if str(r[2]).strip().isdigit() else parse_chapter_from_filename(fname)
        total_h = int(r[3]) if len(r) > 3 and str(r[3]).strip().isdigit() else 0
        comp_h = int(r[4]) if len(r) > 4 and str(r[4]).strip().isdigit() else 0
        pct = str(r[5]).strip() if len(r) > 5 else "0%"
        rec = {
            "row_num": r_idx,
            "subject": subj,
            "file_name": fname,
            "chapter": ch,
            "total_headings": total_h,
            "completed_headings": comp_h,
            "completion_pct": pct,
        }
        existing_keys[(subj, fname)] = rec
        summary_records.append(rec)

    for subj in ["DT", "IDT"]:
        folder_id = DRIVE_FOLDERS["SM"][subj]
        files = list_drive_files(folder_id)
        print(f"  [SM/{subj}] Found {len(files)} file(s) in Google Drive.")
        for fmeta in files:
            fname = fmeta["name"]
            ch = parse_chapter_from_filename(fname)
            dest_dir = os.path.join(DRIVE_CACHE_DIR, "sm", subj.lower())
            local_path = os.path.join(dest_dir, fname)
            if not os.path.exists(local_path):
                local_path = download_drive_file(fmeta, dest_dir)

            if (subj, fname) not in existing_keys:
                print(f"  [NEW SM FILE] {subj} Ch{ch}: {fname} -> extracting headings...")
                headings = extract_sm_headings_structure(subj, ch, local_path)
                total_h = len(headings)
                new_row = [subj, fname, ch, total_h, 0, "0%"]
                _append_row("SM Summary", new_row)
                rec = {
                    "row_num": len(summary_records) + 2,
                    "subject": subj,
                    "file_name": fname,
                    "chapter": ch,
                    "total_headings": total_h,
                    "completed_headings": 0,
                    "completion_pct": "0%",
                    "local_path": local_path,
                    "file_meta": fmeta,
                }
                summary_records.append(rec)
                existing_keys[(subj, fname)] = rec
                print(f"    ✓ Added '{fname}' to 'SM Summary' ({total_h} headings, 0% complete).")
            else:
                existing_keys[(subj, fname)]["local_path"] = local_path
                existing_keys[(subj, fname)]["file_meta"] = fmeta

    return summary_records


# =====================================================================
# STAGE 2: Process SM Provision Summaries row-by-row until 100%
# =====================================================================
def _upsert_sm_row(row_values: List[Any]):
    rows = _read_sheet("SM")
    target_key = (
        str(row_values[0]).strip().upper(),
        str(row_values[1]).strip(),
        str(row_values[2]).strip(),
        str(row_values[3]).strip(),
    )
    for idx, r in enumerate(rows[1:], start=2):
        if len(r) >= 4:
            k = (
                str(r[0]).strip().upper(),
                str(r[1]).strip(),
                str(r[2]).strip(),
                str(r[3]).strip(),
            )
            if k == target_key:
                _update_row("SM", idx, row_values)
                return idx
    _append_row("SM", row_values)
    return len(rows) + 1


def process_sm_provision_summaries(summary_records: List[Dict[str, Any]]) -> bool:
    """
    Processes each incomplete chapter in 'SM Summary' row-by-row, starting from
    Completed Headings + 1, writing simple keyword-preserving summaries to 'SM'.
    Returns True if ALL chapters in 'SM Summary' are at 100%.
    """
    print("\n=== STAGE 2: Processing SM Provision Summaries ===")
    if not summary_records:
        print("  [INFO] No Study Material files registered in 'SM Summary' yet.")
        return False

    for rec in summary_records:
        subj = rec["subject"]
        ch = rec["chapter"]
        fname = rec["file_name"]
        total_h = rec["total_headings"]
        comp_h = rec["completed_headings"]

        if total_h > 0 and comp_h >= total_h:
            print(f"  [100% DONE] {subj} Ch{ch} ({fname}): {comp_h}/{total_h} headings complete.")
            continue

        local_path = rec.get("local_path") or os.path.join(DRIVE_CACHE_DIR, "sm", subj.lower(), fname)
        if not os.path.exists(local_path) and rec.get("file_meta"):
            local_path = download_drive_file(rec["file_meta"], os.path.dirname(local_path))

        headings = extract_sm_headings_structure(subj, ch, local_path)
        total_h = len(headings)
        full_text = extract_text_from_file(local_path)

        print(f"  [RESUMING SM] {subj} Ch{ch} ({fname}): starting at heading {comp_h + 1}/{total_h}...")
        for h_idx in range(comp_h, total_h):
            h_obj = headings[h_idx]
            heading_title = h_obj["heading"]
            sub_headings = h_obj.get("sub_headings") or []

            sub_list_str = json.dumps(sub_headings, ensure_ascii=False) if sub_headings else "NONE (no sub-headings)"
            prompt = f"""You are preparing structured Study Material notes for {subj} Chapter {ch}.

Heading (Col C, e.g. {ch}.1 / {ch}.2): {heading_title}
Sub-headings in PDF (Col D): {sub_list_str}

Instructions:
1. Do NOT over-divide topics into tiny fragments. Keep strictly 1 row per Sub-heading (Col D), or 1 row for the whole Heading if there are NO sub-headings (in that case set "sub_heading" equal to "{heading_title}").
2. CRITICAL ZERO-OMISSION RULE FOR HEADING INTRO CONTENT: If there is ANY text, constitutional articles, lists, tables, or boxes directly under "{heading_title}" BEFORE the first Sub-heading appears, you MUST emit that introductory section as the FIRST row in the JSON array with "sub_heading": "Overview / Introduction" (do NOT skip content sitting between the main Heading and its first Sub-heading!).
3. For each row, extract:
   - "original_content" (Col E): The EXACT, UNMODIFIED verbatim statutory/Study Material text from the PDF for this Heading/Sub-heading (no summarizing or omitting).
   - "provision_summary" (Col F): A professional, crystal-clear summary written so simply that even a small kid can understand it, while keeping **100% of every rule, threshold, rate, time limit, proviso, exception, and consequence** from original_content (ZERO OMISSION) and **maintaining all exact statutory keywords** (Section numbers, legal terms, conditions).
4. Return a JSON array:
[
  {{
    "heading": "{heading_title}",
    "sub_heading": "...",
    "original_content": "Exact verbatim PDF text for this unit...",
    "provision_summary": "Professional, kid-simple, zero-omission summary preserving all statutory keywords..."
  }}
]

Chapter Text:
{full_text[:250000]}
"""
            units = _call_gemini_json(prompt)
            if not isinstance(units, list) or not units:
                raise RuntimeError(f"Empty summary output for {subj} Ch{ch} heading '{heading_title}'")

            for u in units:
                sub_h = (u.get("sub_heading") or heading_title).strip()
                orig_content = (u.get("original_content") or "").strip()
                prov = (u.get("provision_summary") or "").strip()
                # Cols A-H: Subject, Chapter, Heading, Sub-heading, Original SM Content, Provision Summary, Prompt, Drive Audio (I-K empty)
                sm_row = [subj, ch, heading_title, sub_h, orig_content, prov, "", ""]
                _upsert_sm_row(sm_row)

            comp_h = h_idx + 1
            pct = f"{round((comp_h / total_h) * 100)}%"
            _update_row("SM Summary", rec["row_num"], [subj, fname, ch, total_h, comp_h, pct])
            rec["completed_headings"] = comp_h
            rec["completion_pct"] = pct
            print(f"    ✓ Heading {comp_h}/{total_h} saved ({pct}): {heading_title}")

    all_complete = all(r["total_headings"] > 0 and r["completed_headings"] >= r["total_headings"] for r in summary_records)
    return all_complete


# =====================================================================
# STAGE 3: Generate Presentations & Voices for 'SM' (only at 100% SM)
# =====================================================================
def _is_col_h_ready(val: str) -> bool:
    v = str(val or "").strip()
    if v.startswith("{"):
        try:
            v = str(json.loads(v).get("master_id", "")).strip()
        except Exception:
            return False
    return is_audio_ready(v)


def generate_sm_presentations_and_voices(limit: Optional[int] = None) -> bool:
    """
    Generates Kinetic Studio Prompts from Provision Summary (Col G) and Drive Audio File (Col H)
    for every row in 'SM'. Cols I-K are left empty.
    Returns True if ALL rows in 'SM' have both prompt and Drive audio ready.
    """
    print("\n=== STAGE 3: Generating Presentations & Voices for 'SM' Sheet ===")
    rows = _read_sheet("SM")
    if len(rows) <= 1:
        print("  [INFO] 'SM' sheet has no topic rows yet.")
        return False

    processed = 0
    all_ready = True
    for r_idx, r in enumerate(rows[1:], start=2):
        if len(r) < 6:
            continue
        subj = str(r[0]).strip().upper()
        ch = int(r[1]) if str(r[1]).strip().isdigit() else 1
        heading = str(r[2]).strip()
        sub_heading = str(r[3]).strip()
        orig_content = str(r[4]).strip()
        prov_summary = str(r[5]).strip()
        existing_prompt = str(r[6]).strip() if len(r) > 6 else ""
        existing_drive_id = str(r[7]).strip() if len(r) > 7 else ""

        if not heading or not prov_summary:
            continue

        if existing_prompt and _is_col_h_ready(existing_drive_id):
            continue

        all_ready = False
        if limit is not None and processed >= limit:
            print(f"  [LIMIT REACHED] Processed {processed} SM presentation(s).")
            return False

        unit_label = sub_heading or heading
        slug = _slugify(f"{heading}_{unit_label}")
        print(f"\n---> [{subj} Ch{ch} Row {r_idx}] Generating presentation & audio for: {unit_label}")

        prompt_dsl = existing_prompt
        if not (prompt_dsl and ("SLIDE 1" in prompt_dsl or "SLIDE 2" in prompt_dsl)):
            prompt_dsl = generate_presentation_prompt(
                canonical_topic=f"{heading} — {unit_label}" if sub_heading and sub_heading != heading else heading,
                prov_summary_md=prov_summary,
                q_text="",
                ans_text="",
                subject=subj,
                chapter_no=ch,
                q_num=r_idx - 1,
                cache_key=f"sm_{r_idx - 1}_{slug[:24]}",
            )
            # Pre-save Prompt (Col G) immediately so progress isn't lost if TTS hits quota
            _update_row("SM", r_idx, [
                subj, ch, heading, sub_heading, orig_content,
                prov_summary, prompt_dsl, existing_drive_id,
            ])
            print(f"  ✓ Pre-saved Kinetic Prompt (Col G) for Row {r_idx} ({unit_label}).")

        out_dir = os.path.join(PROJECT_ROOT, "data", "audio", subj.lower(), f"ch{ch}", f"sm_{r_idx - 1}_{slug[:24]}")
        drive_audio_id = synthesize_and_upload_prompt_audio(
            prompt_text=prompt_dsl,
            subject=subj,
            chapter_no=ch,
            q_num=r_idx - 1,
            output_dir=out_dir,
            folder_label=f"Ch{ch}_SM_{r_idx - 1}",
        )

        # Sync discrete per-item audio clips + master audio to redesign_demo/data/audio/sm/
        sm_demo_dir = os.path.join(PROJECT_ROOT, "redesign_demo", "data", "audio", "sm", f"ch{ch}_sm_{r_idx - 1}")
        os.makedirs(sm_demo_dir, exist_ok=True)
        for fname_mp3 in os.listdir(out_dir):
            if fname_mp3.endswith(".mp3") and fname_mp3.startswith("slide"):
                shutil.copy2(os.path.join(out_dir, fname_mp3), os.path.join(sm_demo_dir, fname_mp3))

        # Build compact Col H manifest with per-item Drive IDs & relative audio path (keeping Cols I-K empty)
        col_h_val = drive_audio_id
        timings_path = os.path.join(out_dir, "timings.json")
        if os.path.exists(timings_path):
            try:
                with open(timings_path, "r", encoding="utf-8") as tf:
                    tdata = json.load(tf)
                compact = {
                    "master_id": drive_audio_id,
                    "slides": [
                        {
                            "slide_idx": s.get("slide_idx"),
                            "duration_ms": s.get("duration_ms", 0),
                            "cues": [
                                {
                                    "id": c.get("drive_file_id", ""),
                                    "f": f"sm/ch{ch}_sm_{r_idx - 1}/{c.get('file_name', '')}" if c.get("file_name") else "",
                                    "ms": c.get("duration_ms", 3000),
                                    "label": c.get("label", ""),
                                }
                                for c in s.get("cues", [])
                                if c.get("drive_file_id") and not str(c.get("drive_file_id")).startswith("DRIVE_")
                            ],
                        }
                        for s in tdata
                    ],
                }
                col_h_val = json.dumps(compact, ensure_ascii=False, separators=(",", ":"))
            except Exception:
                col_h_val = drive_audio_id

        local_master = os.path.join(out_dir, f"{subj.lower()}_ch{ch}_q{r_idx - 1}_presentation.mp3")
        demo_audio = os.path.join(PROJECT_ROOT, "redesign_demo", "data", "audio", f"{subj.lower()}-c{ch}-sm{r_idx - 1}.mp3")
        if os.path.exists(local_master):
            os.makedirs(os.path.dirname(demo_audio), exist_ok=True)
            shutil.copy2(local_master, demo_audio)

        _update_row("SM", r_idx, [
            subj, ch, heading, sub_heading, orig_content,
            prov_summary, prompt_dsl, col_h_val,
        ])
        print(f"  ✓ Saved presentation & audio for Row {r_idx} ({unit_label}).")
        processed += 1

    if processed == 0 and all_ready:
        print("  [100% DONE] All SM rows have presentations and audio!")
        return True
    # Re-check if all rows are now complete
    rows_after = _read_sheet("SM")
    return all(
        (len(r) > 7 and bool(str(r[6]).strip()) and _is_col_h_ready(str(r[7]).strip()))
        for r in rows_after[1:]
        if len(r) >= 6 and str(r[5]).strip()
    )


# =====================================================================
# STAGE 4: Process QB/DT & QB/IDT -> 'QB' Sheet (no presentations)
# =====================================================================
def _get_sm_headings_by_subject_chapter() -> Dict[Tuple[str, int], List[str]]:
    rows = _read_sheet("SM")
    mapping: Dict[Tuple[str, int], List[str]] = {}
    for r in rows[1:]:
        if len(r) < 3:
            continue
        subj = str(r[0]).strip().upper()
        ch = int(r[1]) if str(r[1]).strip().isdigit() else 1
        heading = str(r[2]).strip()
        if heading:
            mapping.setdefault((subj, ch), [])
            if heading not in mapping[(subj, ch)]:
                mapping[(subj, ch)].append(heading)
    return mapping


def process_qb_folders():
    print("\n=== STAGE 4: Processing QB (DT & IDT) -> 'QB' Sheet ===")
    sm_headings = _get_sm_headings_by_subject_chapter()
    existing_rows = _read_sheet("QB")
    existing_q_set = {(str(r[0]).upper(), str(r[1]), str(r[3])[:120]) for r in existing_rows[1:] if len(r) >= 4}

    for subj in ["DT", "IDT"]:
        files = list_drive_files(DRIVE_FOLDERS["QB"][subj])
        print(f"  [QB/{subj}] Found {len(files)} file(s) in Google Drive.")
        for fmeta in files:
            fname = fmeta["name"]
            ch = parse_chapter_from_filename(fname)
            dest_dir = os.path.join(DRIVE_CACHE_DIR, "qb", subj.lower())
            local_path = download_drive_file(fmeta, dest_dir)
            text = extract_text_from_file(local_path)
            headings = sm_headings.get((subj, ch), ["General"])

            prompt = f"""Extract all Questions and Answers from this {subj} Chapter {ch} Question Bank file and match EACH question to the single best Heading from the Study Material list below.

Available Headings for {subj} Chapter {ch}:
{json.dumps(headings, ensure_ascii=False)}

Return a JSON array:
[
  {{
    "heading": "Exact matching heading from the list above",
    "question": "Full clean question text",
    "answer": "Full clean answer text"
  }}
]

QB Text:
{text[:90000]}
"""
            qas = _call_gemini_json(prompt)
            for qa in qas:
                heading = (qa.get("heading") or headings[0]).strip()
                q_txt = sanitize_and_format_text(qa.get("question", ""), is_question=True)
                a_txt = sanitize_and_format_text(qa.get("answer", ""), is_question=False)
                key = (subj, str(ch), q_txt[:120])
                if q_txt and key not in existing_q_set:
                    _append_row("QB", [subj, ch, heading, q_txt, a_txt])
                    existing_q_set.add(key)
            print(f"    ✓ Processed QB file '{fname}' ({len(qas)} questions).")


# =====================================================================
# STAGE 5: Process Corrigendum/DT & Corrigendum/IDT -> 'Corrigendum' Sheet
# =====================================================================
def process_corrigendum_folders():
    print("\n=== STAGE 5: Processing Corrigendum (DT & IDT) -> 'Corrigendum' Sheet ===")
    sm_headings = _get_sm_headings_by_subject_chapter()
    existing_rows = _read_sheet("Corrigendum")
    existing_set = {(str(r[0]).upper(), str(r[1]), str(r[2]), str(r[3])[:120]) for r in existing_rows[1:] if len(r) >= 4}

    for subj in ["DT", "IDT"]:
        files = list_drive_files(DRIVE_FOLDERS["Corrigendum"][subj])
        print(f"  [Corrigendum/{subj}] Found {len(files)} file(s) in Google Drive.")
        for fmeta in files:
            fname = fmeta["name"]
            ch = parse_chapter_from_filename(fname)
            dest_dir = os.path.join(DRIVE_CACHE_DIR, "corrigendum", subj.lower())
            local_path = download_drive_file(fmeta, dest_dir)
            text = extract_text_from_file(local_path)
            headings = sm_headings.get((subj, ch), ["General"])

            prompt = f"""Extract all new Amendments / Corrigendum items from this {subj} Chapter {ch} file and match EACH amendment to the single best Heading from the Study Material list below.

Available Headings for {subj} Chapter {ch}:
{json.dumps(headings, ensure_ascii=False)}

Return a JSON array:
[
  {{
    "heading": "Exact matching heading from the list above",
    "amendments": "Clear explanation of the amendment / change"
  }}
]

Corrigendum Text:
{text[:90000]}
"""
            items = _call_gemini_json(prompt)
            for it in items:
                heading = (it.get("heading") or headings[0]).strip()
                amend = (it.get("amendments") or "").strip()
                key = (subj, str(ch), heading, amend[:120])
                if amend and key not in existing_set:
                    _append_row("Corrigendum", [subj, ch, heading, amend])
                    existing_set.add(key)
            print(f"    ✓ Processed Corrigendum file '{fname}' ({len(items)} amendments).")


def run_full_workflow(stage: str = "all", limit: Optional[int] = None):
    try:
        if stage in ("all", "sm_summary", "sm"):
            summary_records = sync_sm_folders_to_summary()
            if stage == "sm_summary":
                return
            sm_100_done = process_sm_provision_summaries(summary_records)
            if not sm_100_done:
                print("\n[GATE] Not all SM chapters are 100% complete yet. Stopping before Presentations.")
                return
        if stage in ("all", "presentations"):
            pres_done = generate_sm_presentations_and_voices(limit=limit)
            if not pres_done:
                print("\n[GATE] Not all SM presentations/voices are complete yet. Stopping before QB.")
                return
        if stage in ("all", "qb"):
            process_qb_folders()
        if stage in ("all", "corrigendum"):
            process_corrigendum_folders()
        print("\n=== ALL REQUESTED STAGES COMPLETE ===")
    except AllKeysQuotaExhaustedError as qe:
        print(f"\n[QUOTA PAUSE] {qe}")
        print("Progress has been checkpointed in Google Sheets. Re-run to resume cleanly.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="5-Stage SM -> QB -> Corrigendum Pipeline")
    parser.add_argument("--stage", default="all", choices=["all", "sm_summary", "sm", "presentations", "qb", "corrigendum"])
    parser.add_argument("--limit", type=int, default=None, help="Max presentations to synthesize in Stage 3")
    args = parser.parse_args()
    run_full_workflow(stage=args.stage, limit=args.limit)
