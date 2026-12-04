# -*- coding: utf-8 -*-
"""
pipeline/prompt_generator.py
Generates Universal Statutory Kinetic Presentation Prompts from Column 6 Provision Summaries,
synthesizes expressive Aoede neural voice for each slide/actor, concatenates audio,
and uploads to Google Drive.
"""

import os
import sys
import re
import json
import time
from typing import Dict, Any, List, Optional
from pydub import AudioSegment
from google.genai import types

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from pipeline.key_rotator import rotator, AllKeysQuotaExhaustedError
from pipeline.synthesize_discrete_points import (
    synthesize_point_audio,
    upload_audio_to_drive,
    get_or_create_drive_subfolder,
    VOICE_DT_FOLDER_ID,
    VOICE_IDT_FOLDER_ID,
    drive_service
)

# Universal Domain Principle prompt instructions for Gemini
PROMPT_GENERATOR_SYSTEM_PROMPT = """You are an expert CA Final Direct Tax and Indirect Tax faculty at TaxMaster.
You convert statutory tax provision summaries into high-impact, visual presentation studio scripts for CA students.

AUDIO & PRONUNCIATION RULES (STRICT):
1. Universal Domain Principle: ANY and EVERY word or concept related to tax, law, statutory provisions, finance, accounting, computation, asset types, legal terms, sections, sub-sections, rules, dates, years, and assessment years MUST be in standard ENGLISH.
   Examples of mandatory English: Section 48, Section 54, Section 143(2), Assessment Year 2026-27, Financial Year 2025-26, Cost of Acquisition, Fair Market Value, Long Term Capital Gain, Full Value of Consideration, Indexed Cost of Acquisition, Cost of Improvement, Transfer Expenses, Capital Gains Account Scheme, Deductions, Capital Asset, Transfer, Net Profit, Depreciation.
2. Malayalam is used STRICTLY for friendly teacher explanations, conversational scaffolding, and connectives (Manglish code-switching standard in Kerala CA coaching, written in English alphabet).
3. Never transliterate legal terms, sections, or dates into Malayalam characters.

PRESENTATION SCRIPT SYNTAX RULES:
The script MUST be organized into 2 to 4 SLIDES.
Follow this exact DSL format:

SLIDE 1: <Descriptive Slide Title in English> (Cards Design)
theme (<theme_color>)
heading (<Statutory Section / Provision in English>) (<Statutory Framework / Subtitle in English>)
shape (man) (CA Rajesh) (left center) (dialogue: "<Teacher explanation in Manglish introducing the doctrine>")
shape (list, cards) (<List Title in English>) (right center) [
  (<Item 1: Short summary in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Item 2: Short summary in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Item 3: Short summary in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Item 4: Short summary in English>) (dialogue: "<Teacher explanation in Manglish>")
]

SLIDE 2: <Descriptive Slide Title in English> (Timeline Design)
theme (<theme_color>)
heading (<Process Title in English>) (<Statutory Reference in English>)
shape (woman) (Tax Officer) (left center) (dialogue: "<Teacher explanation in Manglish>")
shape (list, timeline) (<Timeline Title in English>) (right center) [
  (<Step 1: Description in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Step 2: Description in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Step 3: Description in English>) (dialogue: "<Teacher explanation in Manglish>")
  (<Step 4: Description in English>) (dialogue: "<Teacher explanation in Manglish>")
]

SLIDE 3: <Descriptive Slide Title in English> (Clause Design)
theme (<theme_color>)
heading (<Title in English>) (<Statutory Conditions & Provisos in English>)
shape (list, clause) (<Eligibility / Conditions Title in English>) (center) [
  (Clause A: <Condition in English>) (dialogue: "<Teacher explanation in Manglish>")
  (Clause B: <Condition in English>) (dialogue: "<Teacher explanation in Manglish>")
  (Clause C: <Condition in English>) (dialogue: "<Teacher explanation in Manglish>")
  (Clause D: <Condition in English>) (dialogue: "<Teacher explanation in Manglish>")
]

SYNTAX GUIDELINES:
- Valid theme colors: indigo, blue, amber, emerald, rose, purple, cyan, slate.
- Valid positions: left center, right center, center, left top, right top.
- Valid list designs: cards, timeline, clause, pills, obsidian.
- Valid character shapes: shape (man) (<Name>), shape (woman) (<Name>).
- Valid domain vector shapes if needed: shape (land_property), shape (factory), shape (building), shape (tax_calculation), shape (balance_sheet), shape (document_verified), shape (money_bag), shape (rupee_coin), shape (car_automobile).
- Each list item inside [ ... ] MUST have its title and an inline (dialogue: "...") tag.
- Output ONLY the raw script text. Do not wrap in markdown code fences (no ```).
"""

def generate_presentation_prompt(
    canonical_topic: str,
    prov_summary_md: str,
    q_text: str = "",
    ans_text: str = "",
    subject: str = "DT",
    chapter_no: Optional[int] = None,
    q_num: Optional[int] = None,
    cache_key: Optional[str] = None
) -> str:
    """
    Calls Gemini API via KeyRotator to generate a structured Kinetic Presentation Prompt
    explaining the Column 6 Provision Summary in the exact Studio DSL format.
    Caches prompts to disk to save quota across resumption runs.
    """
    prompt_cache_file = None
    if chapter_no is not None and (q_num is not None or cache_key is not None):
        cache_dir = os.path.join(PROJECT_ROOT, 'data', 'prompts', subject.lower(), f'ch{chapter_no}')
        os.makedirs(cache_dir, exist_ok=True)
        fname_key = cache_key if cache_key else f"q{q_num}"
        prompt_cache_file = os.path.join(cache_dir, f"{fname_key}.prompt.txt")
        if os.path.exists(prompt_cache_file):
            try:
                with open(prompt_cache_file, 'r', encoding='utf-8') as f:
                    cached_prompt = f.read().strip()
                if cached_prompt and not cached_prompt.startswith('{') and not cached_prompt.startswith('[') and len(cached_prompt) >= 500 and ('SLIDE 2' in cached_prompt or 'SCENE 2' in cached_prompt):
                    print(f"  [PROMPT CACHE] Reusing cached Kinetic Studio prompt for {subject} Ch{chapter_no} {fname_key}")
                    return cached_prompt
            except Exception:
                pass

    user_content = f"""Subject: {subject}
Statutory Topic: {canonical_topic}

Column 6 Statutory Provision Summary:
{prov_summary_md}

Exam Question Context (if relevant):
{q_text[:600]}

Exam Answer Context (if relevant):
{ans_text[:600]}

Generate the kinetic presentation studio script with 3 slides explaining this statutory provision clearly and visually.
Follow the exact syntax:
SLIDE 1: ... (Cards Design)
theme (...)
heading (...) (...)
shape (man) (...) (left center) (dialogue: "...")
shape (list, cards) (...) (right center) [
  (...) (dialogue: "...")
]

SLIDE 2: ... (Timeline Design)
theme (...)
heading (...) (...)
shape (woman) (...) (left center) (dialogue: "...")
shape (list, timeline) (...) (right center) [
  (...) (dialogue: "...")
]

SLIDE 3: ... (Clause Design)
theme (...)
heading (...) (...)
shape (list, clause) (...) (center) [
  (...) (dialogue: "...")
]

Output only the raw script text.
"""

    models_to_try = [
        'gemini-3.8-flash',
        'gemini-3.7-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-2.5-flash-lite',
        'gemini-flash-lite-latest'
    ]

    def _call(client):
        last_err = None
        for m in models_to_try:
            try:
                response = client.models.generate_content(
                    model=m,
                    contents=[user_content],
                    config=types.GenerateContentConfig(
                        system_instruction=PROMPT_GENERATOR_SYSTEM_PROMPT,
                        temperature=0.3,
                        max_output_tokens=8192
                    )
                )
                if not response.candidates:
                    continue
                cand = response.candidates[0]
                text = response.text.strip() if response.text else ""
                # Strip markdown code fences if wrapped
                text = re.sub(r'^```[\w]*\s*', '', text)
                text = re.sub(r'\s*```$', '', text).strip()
                # Ensure the generated script is complete and not truncated
                if len(text) >= 500 and ('SLIDE 2' in text or 'SCENE 2' in text):
                    return text
                elif text:
                    print(f"  [WARN] Model {m} returned truncated script ({len(text)} chars). Trying next model...")
            except Exception as e:
                last_err = e
                continue
        raise last_err

    cleaned_prompt = rotator.execute_with_retry(_call)

    if prompt_cache_file and cleaned_prompt:
        try:
            with open(prompt_cache_file, 'w', encoding='utf-8') as f:
                f.write(cleaned_prompt)
        except Exception:
            pass

    return cleaned_prompt

def extract_dialogues_from_prompt(prompt_text: str) -> List[Dict[str, Any]]:
    """
    Extracts all dialogues from the prompt grouped by slide, preserving reading order.
    Extracts from both inline `(dialogue: "...")` tags (across shapes and list items)
    and standalone `DIALOGUE: ...` lines, associating each dialogue with its shape/element name.
    """
    slide_blocks = re.split(r'(?i)(?:^|\n)\s*(?:SLIDE|SCENE)\s*(\d+)?:?\s*', prompt_text)
    slides = []
    current_slide = 1

    i = 1
    while i < len(slide_blocks):
        s_num_str = slide_blocks[i]
        content = slide_blocks[i+1] if i + 1 < len(slide_blocks) else ""
        i += 2

        slide_idx = int(s_num_str) if s_num_str and s_num_str.isdigit() else current_slide
        current_slide = slide_idx + 1

        dialogues = []
        cues = []
        seq = 1

        design_type = "card"
        if "timeline" in content.lower():
            design_type = "step"
        elif "clause" in content.lower():
            design_type = "clause"

        for line in content.splitlines():
            line_s = line.strip()
            # 1. Standalone shape line: e.g. shape (man) (CA Rajesh) ... (dialogue: "...")
            m_shape = re.search(r'shape\s*\(([^)]+)\)\s*(?:\(([^)]+)\))?.*?\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', line_s, re.IGNORECASE)
            if m_shape:
                stype = m_shape.group(1).strip().lower()
                slabel = (m_shape.group(2) or stype).strip()
                dtext = " ".join(m_shape.group(3).split()).strip()
                clean_slug = re.sub(r'[^a-zA-Z0-9]+', '_', stype).strip('_').lower() or "shape"
                cues.append({
                    "part": seq,
                    "shape": stype,
                    "label": slabel,
                    "file_slug": f"slide{slide_idx}_{seq:02d}_{clean_slug}",
                    "text": dtext
                })
                dialogues.append(dtext)
                seq += 1
                continue

            # 2. List item line: e.g. (Clause A: Condition) (dialogue: "...") or (Card 1) (dialogue: "...")
            m_item = re.search(r'^\s*\(([^)]+)\)\s*\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', line_s, re.IGNORECASE)
            if m_item:
                ilabel = m_item.group(1).strip()
                dtext = " ".join(m_item.group(2).split()).strip()
                if design_type == "clause":
                    slug_suffix = f"clause_{chr(96 + min(seq, 26))}" if seq <= 26 else f"clause_{seq}"
                else:
                    item_num = seq - 1 if seq > 1 else seq
                    slug_suffix = f"{design_type}{item_num}"
                cues.append({
                    "part": seq,
                    "shape": design_type,
                    "label": ilabel,
                    "file_slug": f"slide{slide_idx}_{seq:02d}_{slug_suffix}",
                    "text": dtext
                })
                dialogues.append(dtext)
                seq += 1
                continue

            # 3. Any other inline (dialogue: "...")
            for m_gen in re.finditer(r'\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', line_s, re.IGNORECASE):
                dtext = " ".join(m_gen.group(1).split()).strip()
                if dtext and dtext not in dialogues:
                    cues.append({
                        "part": seq,
                        "shape": "element",
                        "label": f"Element {seq}",
                        "file_slug": f"slide{slide_idx}_{seq:02d}_element{seq}",
                        "text": dtext
                    })
                    dialogues.append(dtext)
                    seq += 1

        if dialogues:
            slides.append({
                "slide_idx": slide_idx,
                "dialogues": dialogues,
                "cues": cues,
                "combined": " ".join(dialogues)
            })

    # Fallback if no slide header was detected
    if not slides:
        all_inline = [
            " ".join(m.group(1).split()).strip()
            for m in re.finditer(r'\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', prompt_text, re.IGNORECASE)
            if " ".join(m.group(1).split()).strip()
        ]
        if all_inline:
            cues = [
                {
                    "part": idx + 1,
                    "shape": "card",
                    "label": f"Item {idx + 1}",
                    "file_slug": f"slide1_{idx+1:02d}_card{idx+1}",
                    "text": t
                }
                for idx, t in enumerate(all_inline)
            ]
            slides.append({
                "slide_idx": 1,
                "dialogues": all_inline,
                "cues": cues,
                "combined": " ".join(all_inline)
            })

    return slides

def build_and_save_timings_manifest(slides: list, output_dir: str) -> list:
    """
    Builds and saves exact millisecond timings manifest for shapes & dialogues into timings.json.
    Can be called incrementally to safeguard partial progress.
    """
    slides_timings = []
    c_time_ms = 0
    item_pause_ms = 280
    slide_pause_ms = 500
    for s_info in slides:
        s_idx = s_info['slide_idx']
        cues = s_info.get('cues', [])
        s_start_ms = c_time_ms
        for cue in cues:
            clip_filename = cue.get('file_name', f"{cue['file_slug']}.mp3")
            c_path = os.path.join(output_dir, clip_filename)
            c_dur = len(AudioSegment.from_mp3(c_path)) if os.path.exists(c_path) else 3000
            cue_rel_start = c_time_ms - s_start_ms
            cue['duration_ms'] = c_dur
            cue['slide_rel_start_ms'] = cue_rel_start
            cue['slide_rel_end_ms'] = cue_rel_start + c_dur
            cue['global_start_ms'] = c_time_ms
            cue['global_end_ms'] = c_time_ms + c_dur
            c_time_ms += c_dur + item_pause_ms

        s_end_ms = max(s_start_ms, c_time_ms - item_pause_ms)
        slides_timings.append({
            "slide_idx": s_idx,
            "start_ms": s_start_ms,
            "end_ms": s_end_ms,
            "duration_ms": s_end_ms - s_start_ms,
            "cues": cues
        })
        c_time_ms += slide_pause_ms

    timings_path = os.path.join(output_dir, "timings.json")
    try:
        with open(timings_path, 'w', encoding='utf-8') as tf:
            json.dump(slides_timings, tf, indent=2)
    except Exception as ex:
        print(f"  [WARN] Failed to save timings manifest: {ex}")
    return slides_timings

def synthesize_and_upload_prompt_audio(
    prompt_text: str,
    subject: str,
    chapter_no: int,
    q_num: int,
    output_dir: Optional[str] = None
) -> str:
    """
    Synthesizes expressive Aoede voice for each slide's shapes/elements individually,
    saves each with slide+sequence+shape naming, uploads every discrete voice clip to
    the Google Drive question folder (Voice/[Subject]/Ch[Ch]_Q[Q]), builds an incremental
    millisecond timings manifest with discrete file IDs, and concatenates a master fallback MP3.
    Safeguards partial progress to timings.json so no work is lost on quota exhaustion.
    Returns: Master Google Drive Audio File ID.
    """
    if not output_dir:
        output_dir = os.path.join(PROJECT_ROOT, 'data', 'audio', subject.lower(), f'ch{chapter_no}', f'q{q_num}')
    os.makedirs(output_dir, exist_ok=True)

    slides = extract_dialogues_from_prompt(prompt_text)
    if not slides:
        print(f"  [WARN] No dialogues found in prompt for Q{q_num}. Generating placeholder audio.")
        slides = [{
            "slide_idx": 1,
            "dialogues": [f"Statutory explanation for Chapter {chapter_no} Question {q_num} under {subject}."],
            "cues": [{
                "part": 1,
                "shape": "man",
                "label": "Teacher",
                "file_slug": "slide1_01_man",
                "text": f"Statutory explanation for Chapter {chapter_no} Question {q_num} under {subject}."
            }],
            "combined": f"Statutory explanation for Chapter {chapter_no} Question {q_num} under {subject}."
        }]

    # Ensure Google Drive Question Folder exists: Voice > [Subject] > Ch[Ch]_Q[Q]
    parent_folder_id = VOICE_IDT_FOLDER_ID if subject.upper() == 'IDT' else VOICE_DT_FOLDER_ID
    q_folder_name = f"Ch{chapter_no}_Q{q_num}" if chapter_no > 1 else f"Q{q_num}"
    q_folder_id = get_or_create_drive_subfolder(parent_folder_id, q_folder_name)
    print(f"  [GOOGLE DRIVE FOLDER] Using {subject.upper()} folder: {q_folder_name} (ID: {q_folder_id})")

    # Load existing timings to reuse already uploaded Drive file IDs across resumes
    existing_cue_map = {}
    timings_path = os.path.join(output_dir, "timings.json")
    if os.path.exists(timings_path):
        try:
            with open(timings_path, 'r', encoding='utf-8') as tf:
                old_timings = json.load(tf)
                for sm in old_timings:
                    for c in sm.get('cues', []):
                        slug = c.get('file_slug')
                        fid = c.get('drive_file_id')
                        if slug and fid and not str(fid).startswith('DRIVE_'):
                            existing_cue_map[slug] = fid
        except Exception:
            pass

    slide_audio_segments = []
    item_pause = AudioSegment.silent(duration=280)   # 280ms pause between list items / actors
    slide_pause = AudioSegment.silent(duration=500)  # 500ms pause between slides

    for s_info in slides:
        s_idx = s_info['slide_idx']
        cues = s_info.get('cues', [])
        if not cues:
            cues = [
                {"part": d_i + 1, "shape": "item", "label": f"Item {d_i + 1}", "file_slug": f"slide{s_idx}_{d_i+1:02d}_item{d_i+1}", "text": dt}
                for d_i, dt in enumerate(s_info['dialogues'])
            ]
            s_info['cues'] = cues

        current_slide_segs = []
        for cue in cues:
            d_idx = cue['part'] - 1
            d_text = cue['text']
            file_slug = cue['file_slug']
            clip_filename = f"{file_slug}.mp3"
            clip_path = os.path.join(output_dir, clip_filename)
            legacy_clip_path = os.path.join(output_dir, f"slide_{s_idx}_part_{d_idx+1}.mp3")
            txt_path = os.path.join(output_dir, f"{file_slug}.txt")

            # Check if audio can be reused from disk
            text_matches = False
            active_clip_path = clip_path if os.path.exists(clip_path) else legacy_clip_path
            if os.path.exists(active_clip_path) and os.path.getsize(active_clip_path) > 1000:
                if os.path.exists(txt_path):
                    try:
                        with open(txt_path, 'r', encoding='utf-8') as f:
                            text_matches = (f.read().strip() == d_text.strip())
                    except Exception:
                        text_matches = False
                else:
                    text_matches = True

            if text_matches:
                print(f"    [TTS Slide {s_idx} Part {d_idx+1}/{len(cues)}] Reusing existing audio clip: {os.path.basename(active_clip_path)}")
                if not os.path.exists(clip_path) and os.path.exists(legacy_clip_path):
                    import shutil
                    shutil.copy2(legacy_clip_path, clip_path)
            else:
                print(f"    [TTS Slide {s_idx} Part {d_idx+1}/{len(cues)}] Synthesizing Aoede voice ({len(d_text.split())} words)...")
                try:
                    synthesize_point_audio(d_text, clip_path)
                except AllKeysQuotaExhaustedError:
                    print(f"    [QUOTA PAUSE] Saving partial timings before exiting...")
                    build_and_save_timings_manifest(slides, output_dir)
                    raise
                try:
                    with open(txt_path, 'w', encoding='utf-8') as f:
                        f.write(d_text.strip())
                except Exception:
                    pass

            # Check if this clip was already uploaded to Drive in a previous run
            if file_slug in existing_cue_map:
                cue['drive_file_id'] = existing_cue_map[file_slug]
                cue['stream_url'] = f"https://drive.google.com/uc?export=download&id={existing_cue_map[file_slug]}"
                cue['file_name'] = clip_filename
                cue['audio_file'] = f"{subject.lower()}/ch{chapter_no}/q{q_num}/{clip_filename}"

            # Upload discrete file to Google Drive folder if not already uploaded
            if os.path.exists(clip_path):
                if not cue.get('drive_file_id') or str(cue.get('drive_file_id')).startswith('DRIVE_'):
                    try:
                        clip_drive_id = upload_audio_to_drive(clip_path, q_folder_id, clip_filename)
                        cue['drive_file_id'] = clip_drive_id
                        cue['stream_url'] = f"https://drive.google.com/uc?export=download&id={clip_drive_id}"
                        cue['file_name'] = clip_filename
                        cue['audio_file'] = f"{subject.lower()}/ch{chapter_no}/q{q_num}/{clip_filename}"
                        existing_cue_map[file_slug] = clip_drive_id
                        print(f"    ✓ Uploaded discrete voice to Drive: {clip_filename} -> {clip_drive_id}")
                    except Exception as ex:
                        print(f"    [WARN] Discrete upload failed for {clip_filename}: {ex}")
                        cue['drive_file_id'] = f"DRIVE_{file_slug.upper()}"
                        cue['stream_url'] = ""
                        cue['file_name'] = clip_filename
                        cue['audio_file'] = f"{subject.lower()}/ch{chapter_no}/q{q_num}/{clip_filename}"

                # Incremental timings update on disk after each processed cue
                build_and_save_timings_manifest(slides, output_dir)

                seg = AudioSegment.from_mp3(clip_path)
                current_slide_segs.append(seg)
                current_slide_segs.append(item_pause)

        if current_slide_segs:
            slide_combined = current_slide_segs[0]
            for seg in current_slide_segs[1:]:
                slide_combined += seg
            slide_audio_segments.append(slide_combined)
            slide_audio_segments.append(slide_pause)

    if not slide_audio_segments:
        raise RuntimeError("Failed to generate any slide audio segments.")

    # Combine all slide audio into unified master MP3
    combined = slide_audio_segments[0]
    for seg in slide_audio_segments[1:]:
        combined += seg

    master_mp3_path = os.path.join(output_dir, f"{subject.lower()}_ch{chapter_no}_q{q_num}_presentation.mp3")
    combined.export(master_mp3_path, format="mp3")
    print(f"  [MASTER AUDIO COMPILED] Duration: {len(combined)/1000.0:.1f}s -> {master_mp3_path}")

    # Build and save final millisecond timing manifest for shapes & dialogues
    build_and_save_timings_manifest(slides, output_dir)
    print(f"  [TIMINGS MANIFEST] Saved exact cue timestamps & Drive IDs -> {timings_path}")

    # Upload master presentation audio to Google Drive folder
    file_name = f"{subject.upper()}_Ch{chapter_no}_Q{q_num}_Presentation.mp3"
    drive_file_id = upload_audio_to_drive(master_mp3_path, q_folder_id, file_name)
    print(f"  [GOOGLE DRIVE MASTER UPLOADED] File ID: {drive_file_id}")
    return drive_file_id
