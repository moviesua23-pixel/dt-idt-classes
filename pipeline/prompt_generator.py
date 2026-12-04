# -*- coding: utf-8 -*-
"""
pipeline/prompt_generator.py
Upgraded Lossless Kinetic Presentation Prompt Generator (18 Layouts + 2-Pass Zero-Omission Audit)
Generates clean, summarized-yet-lossless Kinetic Studio prompts from Column 6 Provision Summaries,
verifies 100% statutory anchor retention (sections, %, ₹ thresholds, time limits),
synthesizes expressive Aoede neural voice for each slide/actor, and uploads to Google Drive.
"""

import os
import sys
import re
import json
import time
from typing import Dict, Any, List, Optional, Tuple
from pydub import AudioSegment
from google.genai import types

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from pipeline.key_rotator import rotator, AllKeysQuotaExhaustedError
try:
    from pipeline.key_rotator import is_quota_error
except ImportError:
    def is_quota_error(err: Exception) -> bool:
        msg = str(err).lower()
        return any(k in msg for k in ("429", "quota", "resource_exhausted", "rate limit", "too many requests"))

from pipeline.synthesize_discrete_points import (
    synthesize_point_audio,
    upload_audio_to_drive,
    get_or_create_drive_subfolder,
    VOICE_DT_FOLDER_ID,
    VOICE_IDT_FOLDER_ID,
    drive_service
)

# ==============================================================================
# UNIFIED 18-LAYOUT SYSTEM PROMPT (8-15 Word Visual / 20-30 Word Voice Rule)
# ==============================================================================
PROMPT_GENERATOR_SYSTEM_PROMPT = """You are an expert CA Final / Inter Direct Tax and Indirect Tax presentation designer at TaxMaster.
You convert a Provision Summary (Col F) into a crisp, colorful, corporate-grade Kinetic Presentation Studio script so students grasp 100% of the provision visually in a SUMMARIZED manner WITHOUT OMITTING ANY SINGLE FACT.

AUDIO & PRONUNCIATION RULES (STRICT):
1. Universal Domain Principle: ANY and EVERY word or concept related to tax, law, statutory provisions, finance, accounting, computation, asset types, legal terms, sections, sub-sections, rules, dates, years, and assessment years MUST be in standard ENGLISH.
2. Malayalam is used STRICTLY for friendly teacher explanations, conversational scaffolding, and connectives — written ONLY in Romanized Manglish (English alphabet, NEVER Malayalam Unicode characters) for crystal-clear neural TTS.
3. NATURAL MANGLISH POLISH: Speak like a real Kerala CA teacher—warm, direct English legal phrases mixed with natural Malayalam connectives.

VISUAL COMPRESSION VS. ZERO-OMISSION BALANCE (CRITICAL):
- ON-SCREEN TEXT (8-15 words per item): Keep every card, row, tile, and node crisp, punchy, and scannable—NEVER dump 40-60 word paragraphs on screen. ALWAYS preserve exact statutory anchors on screen: Section/Sub-section numbers, ₹ limits, % rates, holding periods, dates, and legal keywords ("earlier of", "lower of", "provided that").
- VOICEOVER `(dialogue: "...")` (18-30 words per item): Put the full conversational explanation, teacher intuition, and connectives in `(dialogue: "...")`.
- ZERO OMISSION: Cover 100% of every article, section, sub-clause, proviso, exception, ₹ threshold, % rate, time limit, formula, and case law in the source summary. Never invent Acts or sections not present in the source.
- SPLIT INSTEAD OF CRAM (SMART DENSITY CAPS): Minimum 4 slides, NO maximum (use 8, 12, 16+ slides if needed). Cap each slide at 3-4 cards (`para`/`proviso`/`case`/`trap`), 4-5 rows (`compare`/`table`/`amendment`), 4-5 milestones (`timeline`/`waterfall`), 4-6 tiles (`bento`), or 2-4 nodes (`threshold`/`least_of`/`journey`). If a topic has more items, split cleanly into Part 1 & Part 2 slides—NEVER drop an item.

UNIFIED 18-LAYOUT DECISION MATRIX (EXACT MULTI-LINE DSL PARSED BY script_studio.js):
DEFAULT LAYOUT RULE: Check the specialized layout triggers below FIRST; whenever no specialized pattern clearly applies (general statutory rules, definitions, legislative intent, conceptual explanations), default cleanly to `layout (para)`. Specialized triggers: A vs B -> `compare`, Rule + "Provided that"/Exceptions -> `proviso`, Slabs/Rates -> `table`/`matrix`, ₹/% limits -> `threshold`, "Lower/Higher/Earlier of" -> `least_of`, Math Equations/Fractions -> `formula`, Finance Act/GST Amendments (Old vs New) -> `amendment`, Proforma (`+`/`-`/`=`) -> `computation`/`waterfall`, Dates/Steps/Parties -> `timeline`/`flow`/`journey`, Case Law -> `case`, Exam Mistake -> `trap`, Short Revision Pillars -> `bento`. Never force a specialized layout on plain prose, and avoid >2 consecutive `para` slides if the topic contains comparisons, thresholds, exceptions, or steps.
Slide 1 is ALWAYS `layout (heading)` alone. All Slides 2+ use ONE layout per slide with per-item `(dialogue: "...")`:

1. Opening Title (SLIDE 1 ONLY):
   SLIDE 1:
   NARRATION: Warm Manglish intro introducing the topic...
   layout (heading) (Main Title — Section Reference)

2. Core Statutory Rule / Explanation (`para` — max 3-4 crisp cards, 8-15 words each):
   layout (para) (Heading — Section) (dialogue: "Optional intro...")
   (Concise rule point 1 with exact section/anchor) (dialogue: "Manglish explanation...")

3. Side-by-Side Comparison (`compare` — max 4-5 rows):
   layout (compare) (Heading) (Left Column Title) (Right Column Title) (dialogue: "Optional intro...")
   (Basis) (Left crisp rule) (Right crisp rule) (dialogue: "Manglish comparison...")

4. Chronological Deadlines & Holding Periods (`timeline` — max 4-5 milestones):
   layout (timeline) (Heading) (dialogue: "Optional intro...")
   (Date / Window) (Concise milestone rule) (dialogue: "Manglish explanation...")

5. Rule + Proviso + Exception + Explanation (`proviso` — max 4 cards):
   layout (proviso) (Heading) (dialogue: "Optional intro...")
   (rule) (Main charging/operative rule) (dialogue: "...")
   (proviso) (Provided that condition...) (dialogue: "...")
   (exception) (Specific exclusion/override...) (dialogue: "...")
   (explanation) (Statutory clarification...) (dialogue: "...")

6. Rates, Slabs & Multi-Column Matrices (`table` — max 4-5 rows):
   layout (table) (Heading) [ (Col 1) (Col 2) (Col 3) ] (dialogue: "Optional intro...")
   (Cell 1) (Cell 2) (Cell 3) (dialogue: "...")

7. Judicial Ruling / Case Study (`case`):
   layout (case) (Case Name / Scenario) (dialogue: "Optional intro...")
   (facts) (Crisp facts...) (dialogue: "...")
   (issue) (Core legal question...) (dialogue: "...")
   (provision) (Applicable section...) (dialogue: "...")
   (held) (Final binding principle...) (dialogue: "...")

8. Step-by-Step Decision Tree (`flow` — place `(yes)` and `(no)` consecutively after `(step)` to fork):
   layout (flow) (Heading) (dialogue: "Optional intro...")
   (step) (Statutory test question?) (dialogue: "...")
   (yes) (Outcome if condition met) (dialogue: "...")
   (no) (Outcome if condition NOT met) (dialogue: "...")
   (end) (Final statutory result) (dialogue: "...")

9. Mathematical Formula (`formula` — supports ÷ stacked fractions, √(...) roots, ^n):
   layout (formula) (Heading) (Formula Expression) (dialogue: "Optional intro...")
   (Variable Name) (Crisp statutory meaning) (dialogue: "...")

10. Exam Traps & Common Mistakes (`trap` — ONLY when a real exam trap/tip exists):
    layout (trap) (Heading) (dialogue: "Optional intro...")
    (trap) (Common student mistake...) (dialogue: "...")
    (tip) (Correct exam rule...) (dialogue: "...")

11. At-a-Glance Revision Grid (`bento` — 4 to 6 crisp tiles):
    layout (bento) (Heading) (dialogue: "Optional intro...")
    (Tile Label) (Crisp 8-12 word takeaway) (dialogue: "...")

12. Symbolic Proforma Computation (`computation` — for XXX proformas without real numbers):
    layout (computation) (Proforma: Heading) [ (Particulars) (Amount (₹)) ] (dialogue: "Optional intro...")
    (+) (Full Value of Consideration) (XXX) (dialogue: "...")
    (-) (Less: Cost of Acquisition) ((XXX)) (dialogue: "...")
    (=) (Taxable Capital Gain) (XXX) (dialogue: "...")

13. Safe-Harbor & Threshold Gauge (`threshold` — Sec 50C 110%, 44AB audit, 56(2)(x) ₹50k, GST ₹20L/40L):
    layout (threshold) (Heading) (dialogue: "Optional intro...")
    (safe) (Up to Limit) (Exempt / Safe harbor consequence) (dialogue: "...")
    (limit) (Exact Cutoff) (Threshold rule / tolerance margin) (dialogue: "...")
    (trigger) (Above Limit) (Taxability / Audit / TDS triggers) (dialogue: "...")

14. Lower / Higher / Earlier Picker (`least_of` — HRA, Gratuity, Sec 50C, Time of Supply, Sec 16(4)):
    layout (least_of) (Heading) (LEAST OF 3 / HIGHER OF 2 / EARLIEST OF) (dialogue: "Optional intro...")
    (Option 1 Title) (Crisp condition 1) (dialogue: "...")
    (Option 2 Title) (Crisp condition 2) (dialogue: "...")

15. Party-to-Party Transaction Flow (`journey` — GST FCM/RCM, Bill-to-Ship-to, TDS, Job Work, Clubbing):
    layout (journey) (Heading) (dialogue: "Optional intro...")
    (Supplier) (building) (Crisp role of party 1) (Goods / Invoice ->) (dialogue: "...")
    (Recipient) (person) (Crisp role of party 2) (Pays Tax / TDS ->) (dialogue: "...")
    (Government) (landmark) (Tax receipt / ITC credit) (END) (dialogue: "...")

16. 2x2 Statutory Classification Grid (`matrix` — ROR/NR x Indian/Foreign, Intra/Inter x FCM/RCM):
    layout (matrix) (Heading) (Col 1 | Col 2) (Row 1 | Row 2) (dialogue: "Optional intro...")
    (TAXABLE) (Row 1 + Col 1 crisp rule) (dialogue: "...")
    (EXEMPT) (Row 1 + Col 2 crisp rule) (dialogue: "...")
    (RCM) (Row 2 + Col 1 crisp rule) (dialogue: "...")
    (BLOCKED) (Row 2 + Col 2 crisp rule) (dialogue: "...")

17. Finance Act / GST Council Amendment Diff (`amendment` — Old Law vs New Law):
    layout (amendment) (Heading) (PRE-AMENDMENT (OLD LAW)) (AMENDED LAW (APPLICABLE)) (dialogue: "Optional intro...")
    (Aspect) (Old statutory position) (New applicable position) (dialogue: "...")

18. Priority & Set-Off Cascade (`waterfall` — GST ITC Cross-Utilization, Sec 54 Exemptions, Loss Set-Off):
    layout (waterfall) (Heading) (dialogue: "Optional intro...")
    (start) (Initial Pool) (Starting credit / gross figure) (dialogue: "...")
    (step) (Priority 1) (First utilization / deduction) (dialogue: "...")
    (block) (Prohibition) (Blocked cross-utilization rule) (dialogue: "...")
    (net) (Final Balance) (Net payable / carry forward) (dialogue: "...")

STRICT RULES:
- NEVER mix raw `shape (...)` lines on a slide that uses `layout (...)`. Never add `shape (man)` or `shape (woman)`.
- Output ONLY the raw script text starting directly with `SLIDE 1:`. No markdown code fences.
"""


def extract_statutory_anchors(source_text: str) -> List[str]:
    """Extracts exact statutory anchors (sections, %, ₹ amounts, time limits) for zero-omission verification."""
    if not source_text:
        return []
    anchors = set()
    # Sections / Articles / Rules (e.g. 50C, 54F, 115BAC, 2(24), 17(5), Rule 42)
    for m in re.finditer(r'(?:Section|Sec\.?|u/s|Article|Rule)\s*(\d+[A-Za-z]{0,4}(?:\(\d+[a-z]?\))*)', source_text, re.I):
        anchors.add(m.group(1).strip())
    # Percentages (e.g. 10%, 12.5%, 110%)
    for m in re.finditer(r'\d+(?:\.\d+)?%', source_text):
        anchors.add(m.group(0))
    # Rupee / Lakh / Crore thresholds (e.g. ₹50,000, Rs. 10 Crore, ₹20 lakhs)
    for m in re.finditer(r'(?:₹|Rs\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:lakhs?|lacs?|crores?|cr\.?|k))?', source_text, re.I):
        anchors.add(re.sub(r'\s+', ' ', m.group(0)).strip())
    # Time windows (e.g. 2 years, 6 months, 180 days, 30 days)
    for m in re.finditer(r'\d+\s*(?:years?|months?|days?)', source_text, re.I):
        anchors.add(re.sub(r'\s+', ' ', m.group(0)).lower())
    return sorted(anchors)


def audit_zero_omission_coverage(source_text: str, script_text: str) -> List[str]:
    """Returns list of statutory anchors present in source_text but missing from script_text."""
    anchors = extract_statutory_anchors(source_text)
    if not anchors:
        return []
    script_norm = re.sub(r'\s+', ' ', script_text or '').lower()
    missing = []
    for a in anchors:
        a_norm = a.lower()
        # Flexible match for ₹ vs Rs.
        alt = a_norm.replace('rs.', '₹').replace('rs ', '₹').replace('₹ ', '₹')
        alt2 = a_norm.replace('₹', '').strip()
        if (a_norm not in script_norm) and (alt not in script_norm) and (len(alt2) < 3 or alt2 not in script_norm):
            missing.append(a)
    return missing


def validate_and_clean_kinetic_prompt(text: str) -> Optional[str]:
    """Sanitizes generated DSL, converts legacy man/woman to person, and strips orphan shapes on layout slides."""
    if not text or len(text) < 300:
        return None
    text = re.sub(r'shape\s*\(\s*(?:man|woman)\s*\)', 'shape (person)', text, flags=re.IGNORECASE)
    has_dsl = bool(re.search(r'(?:layout|shape|SLIDE|SCENE|dialogue\s*:)', text, re.IGNORECASE))
    if not has_dsl:
        return None

    blocks = re.split(r'(?i)(?=(?:^|\n)\s*(?:SLIDE|SCENE)\s*\d*\s*:)', text)
    cleaned_blocks = []
    for blk in blocks:
        if "layout (" in blk.lower():
            lines = [ln for ln in blk.splitlines() if not re.match(r'^\s*shape\s*\(', ln, re.IGNORECASE)]
            cleaned_blocks.append("\n".join(lines))
        else:
            cleaned_blocks.append(blk)
    return "\n".join(cleaned_blocks).strip()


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
    2-Pass Lossless Prompt Generator:
      Pass 1: Extracts statutory anchors & generates full multi-slide Kinetic Studio DSL (with MAX_TOKENS auto-continuation).
      Pass 2: Programmatically audits zero-omission coverage of sections, %, ₹ thresholds, and time windows;
              automatically runs a targeted repair pass if any statutory anchor was omitted.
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
                if cached_prompt and not cached_prompt.startswith('{') and not cached_prompt.startswith('[') and len(cached_prompt) >= 500 and ('SLIDE 2' in cached_prompt or 'SCENE 2' in cached_prompt) and 'layout (' in cached_prompt:
                    print(f"  [PROMPT CACHE] Reusing cached Kinetic Studio prompt for {subject} Ch{chapter_no} {fname_key}")
                    return cached_prompt
            except Exception:
                pass

    source_anchors = extract_statutory_anchors(prov_summary_md)
    anchors_hint = ", ".join(source_anchors[:45]) if source_anchors else "All provisions in summary"

    user_content = f"""Subject: {subject}
Statutory Topic: {canonical_topic}

MANDATORY STATUTORY ANCHORS THAT MUST APPEAR IN THE SLIDES (ZERO OMISSION):
{anchors_hint}

Column 6 Statutory Provision Summary (FULL):
{prov_summary_md}

Exam Question Context (if relevant):
{q_text[:2500]}

Exam Answer Context (if relevant):
{ans_text[:2500]}

Generate a complete, crisp, summarized-yet-lossless Kinetic Studio presentation script using the 18 unified layouts (`heading`, `para`, `compare`, `timeline`, `proviso`, `table`, `case`, `flow`, `formula`, `trap`, `bento`, `computation`, `threshold`, `least_of`, `journey`, `matrix`, `amendment`, `waterfall`).
Remember:
- Keep on-screen text scannable (8-15 words per item) while preserving 100% of statutory anchors above.
- Put full conversational Manglish explanation (English alphabet only) in `(dialogue: "...")`.
- Split dense topics across extra slides rather than cramming or omitting any point.
Output ONLY the raw script text starting with SLIDE 1:.
"""

    models_to_try = [
        'gemini-2.5-flash',
        'gemini-3.5-flash',
        'gemini-flash-lite-latest'
    ]

    def _generate_with_continuation(client, model_name: str, prompt_body: str) -> Tuple[str, str]:
        response = client.models.generate_content(
            model=model_name,
            contents=[prompt_body],
            config=types.GenerateContentConfig(
                system_instruction=PROMPT_GENERATOR_SYSTEM_PROMPT,
                temperature=0.25,
                max_output_tokens=16384
            )
        )
        if not response.candidates:
            return "", ""
        cand = response.candidates[0]
        text = (response.text or "").strip()
        text = re.sub(r'^```[\w]*\s*', '', text)
        text = re.sub(r'\s*```$', '', text).strip()
        finish = str(getattr(cand, 'finish_reason', '') or '').upper()

        # Auto-continue up to 2 times if MAX_TOKENS truncated the script mid-presentation
        cont_tries = 0
        while 'MAX_TOKENS' in finish and cont_tries < 2 and len(text) > 200:
            cont_tries += 1
            slide_nums = [int(n) for n in re.findall(r'(?i)SLIDE\s+(\d+)\s*:', text)]
            next_s = (max(slide_nums) + 1) if slide_nums else 2
            print(f"  [CONTINUATION {cont_tries}] Output hit MAX_TOKENS on {model_name}. Continuing cleanly from SLIDE {next_s}...")
            cont_prompt = f"""{prompt_body}

PARTIAL SCRIPT ALREADY GENERATED (DO NOT REPEAT THESE SLIDES):
{text[-3500:]}

Continue seamlessly starting strictly with `SLIDE {next_s}:` to finish all remaining uncovered points from the Provision Summary. Output ONLY the remaining slides."""
            resp2 = client.models.generate_content(
                model=model_name,
                contents=[cont_prompt],
                config=types.GenerateContentConfig(
                    system_instruction=PROMPT_GENERATOR_SYSTEM_PROMPT,
                    temperature=0.25,
                    max_output_tokens=16384
                )
            )
            if not resp2.candidates or not resp2.text:
                break
            chunk = re.sub(r'^```[\w]*\s*', '', resp2.text.strip())
            chunk = re.sub(r'\s*```$', '', chunk).strip()
            text = text + "\n\n" + chunk
            finish = str(getattr(resp2.candidates[0], 'finish_reason', '') or '').upper()
        return text, finish

    def _call(client):
        last_err = None
        for m in models_to_try:
            try:
                text, _ = _generate_with_continuation(client, m, user_content)
                validated = validate_and_clean_kinetic_prompt(text)
                if not validated:
                    if text:
                        print(f"  [WARN] Model {m} returned incomplete script ({len(text)} chars). Trying next model...")
                    continue

                # PASS 2: Programmatic Zero-Omission Audit + Auto-Repair if any anchor was missed
                missing = audit_zero_omission_coverage(prov_summary_md, validated)
                if missing:
                    print(f"  [ZERO-OMISSION AUDIT] {len(missing)} anchor(s) missed ({', '.join(missing[:8])}). Running targeted repair slide...")
                    slide_nums = [int(n) for n in re.findall(r'(?i)SLIDE\s+(\d+)\s*:', validated)]
                    next_s = (max(slide_nums) + 1) if slide_nums else 2
                    repair_prompt = f"""The generated presentation script for "{canonical_topic}" omitted these exact statutory anchors from the source summary:
MISSING ANCHORS: {', '.join(missing)}

SOURCE SUMMARY:
{prov_summary_md}

Generate 1 to 2 concise supplemental slides starting at `SLIDE {next_s}:` using the best matching layout(s) (`threshold`, `proviso`, `table`, `bento`, `timeline`, or `para`) to cover 100% of those missing anchors cleanly (8-15 words per on-screen item, full Manglish dialogue). Output ONLY the new slides starting with `SLIDE {next_s}:`."""
                    try:
                        rep_text, _ = _generate_with_continuation(client, m, repair_prompt)
                        rep_clean = validate_and_clean_kinetic_prompt(rep_text)
                        if rep_clean:
                            validated = validated + "\n\n" + rep_clean
                            rem = audit_zero_omission_coverage(prov_summary_md, validated)
                            print(f"  [ZERO-OMISSION REPAIR] Complete. Remaining uncovered anchors: {len(rem)}")
                    except Exception as rep_err:
                        print(f"  [WARN] Zero-omission repair skipped due to error: {rep_err}")
                else:
                    print(f"  [ZERO-OMISSION AUDIT] 100% of {len(source_anchors)} statutory anchors verified!")
                return validated
            except Exception as e:
                last_err = e
                if is_quota_error(e):
                    raise e
                continue
        raise (last_err or RuntimeError("All models returned invalid/empty kinetic script."))

    cleaned_prompt = rotator.execute_with_retry(_call, timeout_ms=90000)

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
            if not line_s:
                continue
            # 1. Standalone shape or layout line with inline dialogue (when NOT a multi-item bracket block)
            m_shape = re.search(r'(?:shape|layout)\s*\(([^)]+)\)\s*(?:\(([^)]+)\))?.*?\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', line_s, re.IGNORECASE)
            if m_shape and '[' not in line_s:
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

            # 2. Multi-item / node / checklist / para-line entries with their own (dialogue: "...")
            item_matches = list(re.finditer(r'\(([^()]+)\)\s*(?:\([^()]*\)\s*)*\(dialogue\s*:\s*["\']([\s\S]+?)["\']\)', line_s, re.IGNORECASE))
            if item_matches:
                for m_it in item_matches:
                    ilabel = m_it.group(1).strip()
                    dtext = " ".join(m_it.group(2).split()).strip()
                    if not dtext:
                        continue
                    if design_type == "clause":
                        slug_suffix = f"clause_{chr(96 + min(seq, 26))}" if seq <= 26 else f"clause_{seq}"
                    else:
                        slug_suffix = f"{design_type}_{seq:02d}"
                    cues.append({
                        "part": seq,
                        "shape": design_type,
                        "label": ilabel[:60],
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
    output_dir: Optional[str] = None,
    folder_label: Optional[str] = None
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
                "shape": "person",
                "label": "Teacher",
                "file_slug": "slide1_01_person",
                "text": f"Statutory explanation for Chapter {chapter_no} Question {q_num} under {subject}."
            }],
            "combined": f"Statutory explanation for Chapter {chapter_no} Question {q_num} under {subject}."
        }]

    # Ensure Google Drive Question/SM Folder exists: Voice > [Subject] > folder_label or Ch[Ch]_Q[Q]
    parent_folder_id = VOICE_IDT_FOLDER_ID if subject.upper() == 'IDT' else VOICE_DT_FOLDER_ID
    q_folder_name = folder_label if folder_label else (f"Ch{chapter_no}_Q{q_num}" if chapter_no > 1 else f"Q{q_num}")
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
