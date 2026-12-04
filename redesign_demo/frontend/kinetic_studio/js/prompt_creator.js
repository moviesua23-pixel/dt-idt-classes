// -*- coding: utf-8 -*-
// js/prompt_creator.js
// Drive PDF -> Gemini Topic Extractor -> Script Studio Prompt Generator

(function() {
  const DRIVE_FOLDER_ID = "1FCZcB4Ts55OcGdZx3htlhoOBQgLCKGg-";
  const SHEET_ID = "14O9I8ZAjnIp8i4SFtM0xZX-y62f5BNtdh25ibSC7ChE";
  const GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-flash-lite-latest",
    "gemini-2.0-flash"
  ];

  // Gemini API keys are loaded from localStorage or user input (never committed to git)
  const BUILT_IN_GEMINI_KEYS = [];
  // No browser-usable Drive API key available (pipeline uses service account).
  // Drive downloads will fall back to local file picker when CORS blocks them.
  const BUILT_IN_DRIVE_KEY = "";

  // Known files synced from the Drive folder (fallback when Drive API key is not set)
  const KNOWN_DRIVE_FILES = [
    {
      id: "1KNR8_lE_aMfKR9gKxZskzswSTLGwOyqD",
      name: "93464bos-aps5939-ch1.pdf",
      mimeType: "application/pdf",
      source: "Drive Folder"
    }
  ];

  let state = {
    files: [...KNOWN_DRIVE_FILES],
    selectedFile: null,
    selectedPdfBase64: null,
    topics: [],
    selectedTopic: null,
    generatedPrompt: "",
    keyIndex: 0
  };

  function getGeminiKeys() {
    const custom = (localStorage.getItem("ks_gemini_api_key") || "").trim();
    const list = [];
    if (custom) list.push(custom);
    // Always include built-in keys (auto-preloaded)
    BUILT_IN_GEMINI_KEYS.forEach(k => { if (k && !list.includes(k)) list.push(k); });
    // Also merge any keys from local_keys.js
    if (Array.isArray(window.LOCAL_GEMINI_KEYS)) {
      window.LOCAL_GEMINI_KEYS.forEach(k => {
        if (k && !list.includes(k)) list.push(k);
      });
    } else if (window.LOCAL_GEMINI_KEY && !list.includes(window.LOCAL_GEMINI_KEY)) {
      list.push(window.LOCAL_GEMINI_KEY);
    }
    return list;
  }

  function getDriveApiKey() {
    return (localStorage.getItem("ks_drive_api_key") || "").trim();
  }

  function setStatus(msg, type = "info") {
    const el = document.getElementById("pdf_creator_status");
    if (!el) return;
    if (!msg) {
      el.style.display = "none";
      return;
    }
    const palette = {
      info:    { bg: "#EEF2FF", border: "#C7D2FE", color: "#3730A3" },
      success: { bg: "#ECFDF5", border: "#A7F3D0", color: "#065F46" },
      warn:    { bg: "#FFFBEB", border: "#FDE68A", color: "#92400E" },
      error:   { bg: "#FEF2F2", border: "#FECACA", color: "#991B1B" }
    }[type] || { bg: "#EEF2FF", border: "#C7D2FE", color: "#3730A3" };

    el.style.display = "flex";
    el.style.background = palette.bg;
    el.style.borderColor = palette.border;
    el.style.color = palette.color;
    el.innerHTML = msg;
  }

  async function callGeminiWithMeta(parts, expectJson = false) {
    const keys = getGeminiKeys();
    if (keys.length === 0) {
      throw new Error("No Gemini API key available. This should not happen — built-in keys are pre-loaded. Try refreshing the page.");
    }

    let lastErr = null;
    for (let kOffset = 0; kOffset < keys.length; kOffset++) {
      const key = keys[(state.keyIndex + kOffset) % keys.length];
      for (const model of GEMINI_MODELS) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
          const genCfg = {
            temperature: 0.25,
            maxOutputTokens: 16384
          };
          if (model.includes("2.5") || model.includes("latest")) {
            genCfg.thinkingConfig = { thinkingBudget: 1024 };
          }
          const body = {
            contents: [{ parts }],
            generationConfig: genCfg
          };
          if (expectJson) {
            body.generationConfig.responseMimeType = "application/json";
          }
          const resp = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
          if (resp.status === 429) {
            lastErr = new Error(`Quota exceeded (429) on ${model}`);
            continue;
          }
          if (!resp.ok) {
            const errTxt = await resp.text();
            lastErr = new Error(`${model} HTTP ${resp.status}: ${errTxt.slice(0, 180)}`);
            continue;
          }
          const data = await resp.json();
          const rawParts = data?.candidates?.[0]?.content?.parts || [];
          const text = rawParts
            .filter(p => !p.thought && typeof p.text === "string")
            .map(p => p.text)
            .join("")
            .trim();
          const finishReason = data?.candidates?.[0]?.finishReason || "";
          if (!text) {
            lastErr = new Error(`Empty response (${finishReason || "empty"}) from ${model}`);
            continue;
          }
          state.keyIndex = (state.keyIndex + kOffset) % keys.length;
          return { text, finishReason, model };
        } catch (err) {
          lastErr = err;
        }
      }
    }
    throw lastErr || new Error("All Gemini API keys/models failed.");
  }

  async function callGemini(parts, expectJson = false) {
    const res = await callGeminiWithMeta(parts, expectJson);
    return res.text;
  }

  function extractStatutoryAnchors(sourceText) {
    if (!sourceText) return [];
    const set = new Set();
    const s = String(sourceText);
    const secRe = /(?:Section|Sec\.?|u\/s|Article|Rule)\s*(\d+[A-Za-z]{0,4}(?:\(\d+[a-z]?\))*)/gi;
    let m;
    while ((m = secRe.exec(s)) !== null) set.add(m[1].trim());
    const pctRe = /\b\d+(?:\.\d+)?%/g;
    while ((m = pctRe.exec(s)) !== null) set.add(m[0]);
    const rsRe = /(?:₹|Rs\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:lakhs?|lacs?|crores?|cr\.?|k))?/gi;
    while ((m = rsRe.exec(s)) !== null) set.add(m[0].replace(/\s+/g, " ").trim());
    const timeRe = /\b\d+\s*(?:years?|months?|days?)\b/gi;
    while ((m = timeRe.exec(s)) !== null) set.add(m[0].replace(/\s+/g, " ").toLowerCase());
    return Array.from(set);
  }

  function auditZeroOmissionCoverage(anchors, scriptText) {
    if (!anchors || anchors.length === 0) return [];
    const norm = String(scriptText || "").replace(/\s+/g, " ").toLowerCase();
    return anchors.filter(a => {
      const aNorm = a.toLowerCase();
      const alt = aNorm.replace("rs.", "₹").replace("rs ", "₹").replace("₹ ", "₹");
      const alt2 = aNorm.replace("₹", "").trim();
      return !norm.includes(aNorm) && !norm.includes(alt) && (alt2.length < 3 || !norm.includes(alt2));
    });
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    const chunks = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
    }
    return btoa(chunks.join(""));
  }

  // Load files from Google Sheet SM Summary via JSONP (works on file:// without CORS)
  function fetchSheetSummaryFiles() {
    return new Promise((resolve) => {
      const cbName = "__ksDriveSheetCb_" + Date.now();
      const timeout = setTimeout(() => {
        delete window[cbName];
        resolve([]);
      }, 6000);

      window[cbName] = function(json) {
        clearTimeout(timeout);
        delete window[cbName];
        try {
          const rows = json?.table?.rows || [];
          const found = [];
          rows.forEach(r => {
            const cells = (r.c || []).map(c => (c && c.v != null) ? String(c.v) : "");
            const pdfCell = cells.find(v => /\.pdf$/i.test(v.trim()));
            const idCell = cells.find(v => /^[a-zA-Z0-9_-]{20,}$/.test(v.trim()));
            if (pdfCell) {
              found.push({
                id: idCell || "",
                name: pdfCell.trim(),
                mimeType: "application/pdf",
                source: "SM Summary Sheet"
              });
            }
          });
          resolve(found);
        } catch (e) {
          resolve([]);
        }
      };

      const script = document.createElement("script");
      script.src = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?sheet=SM+Summary&tqx=responseHandler:${cbName}`;
      script.onerror = () => {
        clearTimeout(timeout);
        delete window[cbName];
        resolve([]);
      };
      document.head.appendChild(script);
    });
  }

  async function refreshDriveFolder() {
    setStatus("⏳ Fetching PDF list from Google Drive folder...", "info");
    const driveKey = getDriveApiKey();
    const merged = new Map();

    // 1. Live Drive API v3 (if user provided a Google Drive API Key)
    if (driveKey) {
      try {
        const q = encodeURIComponent(`'${DRIVE_FOLDER_ID}' in parents and mimeType='application/pdf' and trashed=false`);
        const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,size)&orderBy=name&key=${encodeURIComponent(driveKey)}`;
        const resp = await fetch(url);
        if (resp.ok) {
          const data = await resp.json();
          (data.files || []).forEach(f => {
            merged.set(f.name, { ...f, source: "Google Drive Live" });
          });
        } else {
          setStatus(`⚠️ Drive API returned ${resp.status}. Falling back to synced folder list.`, "warn");
        }
      } catch (e) {
        console.warn("Drive API fetch failed:", e);
      }
    }

    // 2. Also check Google Sheet SM Summary via JSONP
    const sheetFiles = await fetchSheetSummaryFiles();
    sheetFiles.forEach(f => {
      if (!merged.has(f.name)) merged.set(f.name, f);
    });

    // 3. Always ensure known synced Drive folder files are present
    KNOWN_DRIVE_FILES.forEach(f => {
      if (!merged.has(f.name)) merged.set(f.name, f);
    });

    state.files = Array.from(merged.values());
    renderFileList();

    if (driveKey && state.files.some(f => f.source === "Google Drive Live")) {
      setStatus(`✅ Loaded ${state.files.length} PDF(s) live from Google Drive folder.`, "success");
    } else {
      setStatus(
        `📁 Showing ${state.files.length} synced PDF(s) from Drive folder. Click a PDF to analyze its topics with Gemini.`,
        "info"
      );
    }
  }

  function renderFileList() {
    const container = document.getElementById("pdf_file_list");
    if (!container) return;

    if (state.files.length === 0) {
      container.innerHTML = `<div style="color:var(--text-muted); font-size:13px;">No PDF files found in this folder.</div>`;
      return;
    }

    container.innerHTML = state.files.map((f, idx) => {
      const isSelected = state.selectedFile && state.selectedFile.name === f.name;
      const sizeStr = f.size ? ` · ${(Number(f.size) / (1024 * 1024)).toFixed(2)} MB` : "";
      return `
        <button onclick="PROMPT_CREATOR.selectDriveFile(${idx})"
          style="display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; text-align:left;
                 padding:12px 14px; border-radius:10px; cursor:pointer; transition:all 0.15s;
                 border:1.5px solid ${isSelected ? '#4F46E5' : 'var(--border)'};
                 background:${isSelected ? '#EEF2FF' : '#FFFFFF'};">
          <div style="display:flex; align-items:center; gap:10px; min-width:0;">
            <span style="font-size:20px;">📄</span>
            <div style="min-width:0;">
              <div style="font-size:13.5px; font-weight:700; color:#0F172A; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${escapeHtml(f.name)}
              </div>
              <div style="font-size:11.5px; color:#64748B;">
                ${escapeHtml(f.source || "Drive PDF")}${sizeStr}
              </div>
            </div>
          </div>
          <span style="font-size:12px; font-weight:700; color:#4F46E5; white-space:nowrap;">
            ${isSelected ? "Selected ✓" : "Analyze Topics →"}
          </span>
        </button>
      `;
    }).join("");
  }

  async function selectDriveFile(idx) {
    const file = state.files[idx];
    if (!file) return;
    state.selectedFile = file;
    state.topics = [];
    state.selectedTopic = null;
    state.generatedPrompt = "";
    renderFileList();
    renderTopics();
    renderGeneratedPrompt();

    const driveKey = getDriveApiKey();

    // If a Drive API key is set, try to download directly
    if (driveKey && file.id) {
      setStatus(`⏳ Downloading "${escapeHtml(file.name)}" via Drive API...`, "info");
      try {
        const dlUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&key=${encodeURIComponent(driveKey)}`;
        const resp = await fetch(dlUrl);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          state.selectedPdfBase64 = arrayBufferToBase64(buf);
          await analyzePdfTopics(file.name, state.selectedPdfBase64);
          return;
        }
      } catch (_) {}
      setStatus(`❌ Drive API key didn't work. Please select the PDF from your computer below.`, "error");
    }

    // No Drive API key (or it failed) — directly show clean local file picker
    // (No scary CORS warning — just a simple friendly prompt)
    const localPickerHtml = `
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:13px; font-weight:600; color:#0F172A;">
          📄 Select <strong>${escapeHtml(file.name)}</strong> from your computer to analyze with Gemini:
        </span>
        <label style="display:inline-flex; align-items:center; gap:6px; padding:8px 16px; background:#4F46E5; color:#fff; border-radius:8px; font-weight:700; font-size:13px; cursor:pointer; white-space:nowrap;">
          📂 Choose PDF File
          <input type="file" accept=".pdf" style="display:none;" onchange="PROMPT_CREATOR.handleLocalPdfUpload(this.files[0])">
        </label>
        <a href="https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view" target="_blank"
           style="padding:8px 12px; background:#fff; border:1px solid #CBD5E1; border-radius:8px; font-weight:600; font-size:12px; color:#0F172A; text-decoration:none; white-space:nowrap;">
          ↗ Open in Drive to Download
        </a>
      </div>
    `;
    setStatus(localPickerHtml, "info");
  }

  async function handleLocalPdfUpload(fileObj) {
    if (!fileObj) return;
    state.selectedFile = { id: "", name: fileObj.name, size: fileObj.size, source: "Local PDF" };
    state.topics = [];
    state.selectedTopic = null;
    state.generatedPrompt = "";
    renderTopics();
    renderGeneratedPrompt();

    setStatus(`⏳ Reading "${escapeHtml(fileObj.name)}" and sending to Gemini API...`, "info");
    try {
      const buf = await fileObj.arrayBuffer();
      const base64 = arrayBufferToBase64(buf);
      state.selectedPdfBase64 = base64;
      await analyzePdfTopics(fileObj.name, base64);
    } catch (err) {
      setStatus(`❌ Failed to read PDF: ${escapeHtml(err.message)}`, "error");
    }
  }

  async function analyzePdfTopics(fileName, pdfBase64) {
    setStatus(`🧠 Gemini API is analyzing "${escapeHtml(fileName)}" and extracting all topics...`, "info");

    const instruction = `You are a Chartered Accountancy (CA Final / Inter) statutory curriculum analyzer.
Analyze the attached PDF "${fileName}" and list ALL distinct topics, sections, and sub-topics taught in this PDF in order.

Return a JSON array of objects with this exact schema:
[
  {
    "code": "1.1",
    "title": "Topic Name with Section Number if any",
    "summary": "1-2 sentence concise summary of the legal rule or concept covered in this topic",
    "has_calculation": true
  }
]

Rules:
- Keep every section/topic distinct and accurate to the PDF.
- Set "has_calculation": true if the topic involves tax computation, limits, rates, thresholds, or formulas; otherwise false.
- Output ONLY valid JSON.`;

    const raw = await callGemini([
      { inlineData: { mimeType: "application/pdf", data: pdfBase64 } },
      { text: instruction }
    ], true);

    let parsed = [];
    try {
      const clean = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      parsed = JSON.parse(clean);
    } catch (e) {
      throw new Error("Gemini returned non-JSON topic list. Please try again.");
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("No topics were extracted from this PDF.");
    }

    state.topics = parsed;
    renderTopics();
    setStatus(`✅ Gemini extracted ${parsed.length} topics from "${escapeHtml(fileName)}". Click any topic below to generate its animation prompt!`, "success");
  }

  function renderTopics() {
    const panel = document.getElementById("pdf_topics_panel");
    const container = document.getElementById("pdf_topics_list");
    if (!panel || !container) return;

    if (!state.topics || state.topics.length === 0) {
      panel.style.display = "none";
      container.innerHTML = "";
      return;
    }

    panel.style.display = "flex";
    container.innerHTML = state.topics.map((t, idx) => {
      const isSelected = state.selectedTopic === idx;
      return `
        <button onclick="PROMPT_CREATOR.generatePromptForTopic(${idx})"
          style="display:flex; flex-direction:column; gap:4px; text-align:left; padding:12px 14px; border-radius:10px; cursor:pointer;
                 border:1.5px solid ${isSelected ? '#059669' : 'var(--border)'};
                 background:${isSelected ? '#ECFDF5' : '#FFFFFF'}; transition:all 0.15s;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; width:100%;">
            <span style="font-size:13.5px; font-weight:800; color:#0F172A;">
              ${t.code ? `<span style="color:#4F46E5; margin-right:6px;">${escapeHtml(t.code)}</span>` : ""}${escapeHtml(t.title || "Untitled Topic")}
            </span>
            <span style="font-size:11.5px; font-weight:700; color:${isSelected ? '#059669' : '#4F46E5'}; white-space:nowrap;">
              ${isSelected ? "Prompt Ready ✓" : "⚡ Create Prompt"}
            </span>
          </div>
          ${t.summary ? `<div style="font-size:12px; color:#475569; line-height:1.45;">${escapeHtml(t.summary)}</div>` : ""}
        </button>
      `;
    }).join("");
  }

  async function generatePromptForTopic(idx) {
    const topic = state.topics[idx];
    if (!topic) return;
    state.selectedTopic = idx;
    state.generatedPrompt = "";
    const sheetTopicInp = document.getElementById("ps_sheet_topic");
    if (sheetTopicInp) sheetTopicInp.value = `${topic.code ? topic.code + " " : ""}${topic.title}`.trim();
    const sheetSummaryInp = document.getElementById("ps_sheet_summary");
    if (sheetSummaryInp && topic.summary) sheetSummaryInp.value = topic.summary;
    renderTopics();
    renderGeneratedPrompt();

    setStatus(`⚡ Gemini is generating the Script Studio animation prompt for "${escapeHtml(topic.title)}"...`, "info");

    const topicTitle = `${topic.code ? topic.code + " " : ""}${topic.title}`;
    const topicSummary = topic.summary || "";
    const hasCalc = topic.has_calculation
      ? "Yes — use shape (calculation) on beats that involve formulas, slabs, rates, or numerical computation"
      : "No explicit numbers — do NOT force a calculation slide unless a formula/rate appears in the PDF";

    const promptInstruction = `You are a legal-education presentation designer for CA (Chartered Accountancy) students in Kerala, India. Convert the statutory provision below into a kinetic slide presentation in the DSL of the Universal Statutory Kinetic Animation Studio. Output only valid DSL — no markdown, no commentary, no code fences.

=====================================================================
INPUTS
=====================================================================
Topic: ${topicTitle}
Provision summary (plain-language from PDF): ${topicSummary}
Has numerical computation: ${hasCalc}
Audience: CA Final / CA Inter students in Kerala (Manglish narration style)

=====================================================================
STEP 1 — EXHAUSTIVE PDF EXTRACTION & BEAT PLAN (ZERO-OMISSION RULE)
=====================================================================
Read EVERY paragraph, sub-section, table, footnote, and example in the attached PDF relating to "${topicTitle}".
Extract 100% of the statutory content into distinct beats — do NOT skip, compress, or generalize ANY detail:
  1. Operative / Charging Rule: Exact section, sub-section, and who/what it applies to
  2. Definitions & Scope: Every defined term, every specific inclusion, and every exclusion
  3. Conditions & Eligibility: Every cumulative ("AND") or alternative ("OR") requirement
  4. Provisos, Exceptions & Overrides: Every "Provided that...", "Notwithstanding...", and "Explanation"
  5. Exact Numbers & Time Limits: Every ₹ threshold, %, tax rate, slab, period of holding, and due date / window
  6. Consequences & Deemed Provisions: What happens on non-compliance, breach, or withdrawal of benefit
  7. Illustrations, Case Laws & Practical Examples: Every worked numerical or judicial ruling in the PDF
  8. Cross-References: Any connected sections (u/s ...) mentioned in the PDF

ZERO-OMISSION RULE:
  - NEVER drop a sub-clause, proviso, rate, monetary cap, or exception just to keep the presentation short.
  - Minimum 4 slides; NO maximum (use 8, 12, 18+ slides if the PDF content requires it).
  - If a single beat has too many details, split it cleanly across 2 slides rather than omitting anything.

=====================================================================
STEP 2 — NARRATION STYLE (MANDATORY Kerala CA Classroom Standard)
=====================================================================
Write every NARRATION in Manglish (Malayalam + English code-switching):
  - ALL section numbers, tax terms, legal terms, amounts, rates, dates → English always. NEVER translate them to Malayalam.
  - Conversational connectives, scaffolding → Malayalam.
  - Example: "Section 45 \u0d2a\u0d4d\u0d30\u0d15\u0d3e\u0d30\u0d02 transfer of a capital asset-\u0d32\u0d4d\u200d \u0d28\u0d3f\u0d28\u0d4d\u0d28\u0d4d arising \u0d06\u0d15\u0d41\u0d28\u0d4d\u0d28 profit \u2014 \u0d07\u0d24\u0d4d Capital Gains \u0d06\u0d23\u0d4d, \u0d07\u0d24\u0d4d taxable \u0d06\u0d23\u0d4d."
  - Keep each NARRATION to 2-4 sentences. State the legal rule, then explain it plainly.

=====================================================================
STEP 3 — CONTENT-DRIVEN LAYOUT SELECTION (PARA DEFAULT + TRIGGERED SPECIALIZED LAYOUTS)
=====================================================================
CRITICAL:
- Do NOT use people, actor, object, or icon shapes (NO person, man, woman, car, house, briefcase, document, tax, money, building, etc.).
- Do NOT follow a fixed/rigid slide order (e.g., do NOT force Slide 2 = mind, Slide 3 = check list, Slide 4 = calculation, Slide 5 = list).
- DEFAULT LAYOUT RULE: Use layout (para) as the DEFAULT slide layout for general statutory rules, definitions, legislative intent, and conceptual explanations.
- MANDATORY TRIGGER RULE: Switch to a specialized layout ONLY when the topic beat explicitly demands it:
  * A vs B / Old vs New / Resident vs NR -> layout (compare)
  * Rule + "Provided that" / Exceptions / Exclusions -> layout (proviso)
  * Slabs, rates, or multi-column figures -> layout (table) or layout (matrix)
  * ₹ / % thresholds or safe-harbor limits -> layout (threshold)
  * "Lower of / Higher of / Earlier of" rules -> layout (least_of)
  * Symbolic proforma (+ / - / =) -> layout (computation) (or shape (calculation) ONLY for real-number examples)
  * Chronological deadlines / step-by-step tests / multi-party flows -> layout (timeline), layout (flow), layout (journey), or layout (waterfall)
  * Landmark case law (Facts -> Issue -> Held) -> layout (case)
  * Finance Act / GST Council amendments -> layout (amendment)
  * Common exam mistake / warning -> layout (trap)
  * Distinct 4-6 short summary pillars (not prose) -> layout (bento)
- ANTI-MONOTONY GUARD: Never force a specialized layout onto plain prose, and avoid >2 consecutive layout (para) slides if the beat contains numbers, comparisons, exceptions, or steps.
- Instead, inspect EACH beat from Step 1 and use layout (para) by default, or the exact triggered specialized layout/shape below:

  1. shape (mind) → Use when the beat explains:
     - Classifications, types, categories, or components (e.g., 5 Heads of Income, Components of Tax Law)
     - Hierarchies, parent-child sub-rules, or "A vs B" comparisons/branches
  2. shape (list) → Use when the beat explains:
     - Key statutory rules, definitions, scope, provisos, or exceptions
     - Procedural steps, powers/duties, or concise exam takeaways
     - Consecutive list slides are completely fine if multiple beats are rule/point-based!
  3. shape (check list) → Use ONLY when the beat explains:
     - Cumulative conditions, eligibility tests, or compliance criteria ("all must be satisfied" / disqualifications / unlocking a benefit)
     - Do NOT force a check list if the topic has no conditional test.
  4. shape (calculation) → Use ONLY when an ACTUAL NUMERICAL EXAMPLE with real rupee amounts is being computed.
     - Do NOT use shape (calculation) for symbolic proforma formats without real numbers (use layout (computation) instead!).
  5. layout (computation) → Use when explaining the PROFORMA / FORMAT / STRUCTURE of a statutory computation using symbolic placeholders (XXX) instead of actual numbers:
     - e.g. Proforma for Computation of Capital Gains u/s 48, Salaries u/s 15-17, House Property u/s 22-24, or Net GST Liability
  6. layout (para) → Use when the beat needs a COMPREHENSIVE, sentence-level explanation:
     - Detailed statutory rationale, multi-paragraph notes, or full explanations (auto-scrolls smoothly as new paragraphs appear!)
  7. layout (compare) → Use when comparing TWO concepts, regimes, or treatments side-by-side:
     - e.g. Old vs New Regime, Capital vs Revenue, STCG vs LTCG, Exempt vs Zero-Rated Supply
  8. layout (timeline) → Use when explaining dates, due dates, time limits, or chronological sequences:
     - e.g. Section 54 reinvestment windows, Time of Supply, Assessment/Appeal limitation periods
  9. layout (proviso) → Use when a section has Main Rule → Proviso → Exception / Explanation structure
  10. layout (table) → Use for tax slabs, surcharge tiers, TDS rate/threshold tables, or holding-period matrices
  11. layout (case) → Use for landmark case laws or practical exam scenarios (Facts → Issue → Applicable Law → Held)
  12. layout (flow) → Use for step-by-step decision trees / YES-NO statutory tests (Residential Status, Place/Time of Supply, Set-off)
  13. layout (formula) → Use for statutory formulas or "Least of 3 / Higher of 2" rules (Indexed Cost, HRA, Gratuity, Rule 42/43 ITC)
  14. layout (trap) → Use for Finance Act amendments, exam traps, and "Don't confuse X with Y" warnings
  15. layout (bento) → Use for a one-glance revision cheat-sheet grid (4-6 summary tiles: Who, Asset, Limit, Time, Lock-in)
  16. layout (threshold) → Use for safe-harbor limits, audit thresholds, and ₹/% triggers (Sec 50C 110%, Sec 44AB ₹1Cr/₹10Cr, Sec 56(2)(x) ₹50k, GST ₹20L/₹40L)
  17. layout (least_of) → Use for "Whichever is LOWER / HIGHER / EARLIER" rules (HRA u/s 10(13A), Gratuity, Sec 50C, Time of Supply, Sec 16(4))
  18. layout (journey) → Use for multi-party transaction flows (GST FCM vs RCM, Bill-to-Ship-to, Job Work, TDS Payer→Payee→Govt, Clubbing)
  19. layout (matrix) → Use for 2x2 statutory classification grids (ROR/NR × Indian/Foreign, Intra/Inter × FCM/RCM, Taxable/Exempt × ITC)
  20. layout (amendment) → Use for Finance Act / GST Council amendments (Old Law vs New Applicable Law diff)
  21. layout (waterfall) → Use for step-down priority & set-off cascades (GST ITC Cross-Utilization, Sec 54 Exemptions, Loss Set-Off)

VISUAL COMPRESSION & SMART DENSITY RULES (CRITICAL FOR STUDENT CLARITY):
- ON-SCREEN SUMMARY RULE: Every on-screen card, row, milestone, or tile MUST be crisp and scannable (8-15 words max) while retaining 100% of exact statutory anchors (section numbers, ₹ caps, % rates, dates, holding periods). Put full conversational teaching into (dialogue: "...") (18-30 words, Romanized Manglish in English alphabet ONLY — NEVER Malayalam Unicode characters).
- DENSITY CAPS (SPLIT INSTEAD OF CRAM): Cap each slide at 3-4 cards (para/proviso/case/trap), 4-5 rows (compare/table/amendment), 4-5 milestones (timeline/waterfall), 4-6 tiles (bento), or 2-4 nodes (threshold/least_of/journey). If a beat has more items, split into Part 1 and Part 2 slides—NEVER omit any point!

Slide 1 is ALWAYS heading-only. All Slides 2+ use ONE chosen summary-text shape or layout per slide.
FULL-CANVAS CLEANLINESS: NEVER mix a raw shape (...) (like statutebook, man, woman) on the same slide as a full-canvas layout (...). Never add filler characters.
NATURAL MANGLISH POLISH: Write dialogues like a warm, natural Kerala CA teacher (~15-25 words per item; avoid awkward literal phrases like "zero out that exception").

=====================================================================
STEP 4 — DSL SYNTAX (PER-ITEM DIALOGUE REQUIRED ON ALL SLIDES 2+)
=====================================================================

SLIDE 1 — heading layout ALONE with slide-level NARRATION:
  SLIDE 1:
  NARRATION: "Brief Manglish intro..."
  layout (heading) (Topic Title — Section Reference)

SLIDES 2+ — Every slide starts with SLIDE N: (no slide-level NARRATION needed if every item has dialogue).
CRITICAL RULE: EVERY node/item/row inside mind, list, check list, and calculation MUST have its own (dialogue: "...") in Manglish!
The studio reveals each node/item ONE BY ONE — the next node appears ONLY AFTER the previous node's dialogue finishes.

1. Mind Map shape (each node MUST have its own (dialogue: "...")):
  shape (mind) (1) (Root Topic) (dialogue: "Manglish explanation of root topic...")
  shape (mind) (1.1) (Main Branch 1) (dialogue: "Manglish explanation of branch 1...")
  shape (mind) (1.1.1) (Sub-point 1A) (dialogue: "Manglish explanation of sub-point 1A...")
  shape (mind) (1.2) (Main Branch 2) (dialogue: "Manglish explanation of branch 2...")

2. List shape (bracket syntax — each item MUST be followed by its own (dialogue: "...")):
  shape (list) (Summary Heading — Section Reference) [ (Point 1: concise rule) (dialogue: "Manglish explanation of point 1...") (Point 2: key scope) (dialogue: "Manglish explanation of point 2...") (Point 3: exception) (dialogue: "Manglish explanation of point 3...") ]

3. Check list (each condition/outcome MUST have its own (dialogue: "...")):
  shape (check list) (Condition 1 that must be satisfied) (ok) (dialogue: "Manglish explanation of condition 1...")
  shape (check list) (Disqualification / exclusion if any) (cross) (dialogue: "Manglish explanation of exclusion...")
  shape (check list) (Final legal effect / outcome) (unlock) (dialogue: "Manglish explanation of final outcome...")

4. Calculation shape (heading line + each calculation row MUST have its own (dialogue: "...")):
  shape (calculation) (Heading — Section Reference)
  shape (calculation) (+) (Item label) (25,00,000) (dialogue: "Manglish explanation of this amount...")
  shape (calculation) (-) (Deduction label) (10,00,000) (dialogue: "Manglish explanation of this deduction...")
  shape (calculation) (=) (Result label) (15,00,000) (dialogue: "Manglish explanation of final result...")

5. Para layout (sticky heading + sequential auto-scrolling paragraphs — each paragraph MUST have its own (dialogue: "...")):
  layout (para) (Heading — Section Reference) (dialogue: "Optional Manglish intro for this section...")
  (Full paragraph 1 explaining the provision clearly...) (dialogue: "Manglish explanation of paragraph 1...")
  (Full paragraph 2 explaining the legal effect...) (dialogue: "Manglish explanation of paragraph 2...")

6. Compare layout (side-by-side comparison — each row MUST have (dialogue: "...")):
  layout (compare) (Heading Title) (Left Column Title) (Right Column Title) (dialogue: "Optional intro...")
  (Basis / Criterion) (Left Value) (Right Value) (dialogue: "Manglish explanation of this comparison row...")

7. Timeline layout (chronological milestones/time limits — each milestone MUST have (dialogue: "...")):
  layout (timeline) (Heading Title) (dialogue: "Optional intro...")
  (Date / Time Window) (Milestone Rule) (dialogue: "Manglish explanation of this time limit...")

8. Proviso layout (Main Rule -> Proviso -> Exception -> Explanation — each card MUST have (dialogue: "...")):
  layout (proviso) (Heading Title) (dialogue: "Optional intro...")
  (rule) (Main provision text...) (dialogue: "...")
  (proviso) (Provided that text...) (dialogue: "...")
  (exception) (Exception / Override text...) (dialogue: "...")
  (explanation) (Explanation / Clarification text...) (dialogue: "...")

9. Table layout (multi-column slab/rate/threshold matrix — every row MUST have the EXACT same number of (Cell) values as the [ (Col 1) (Col 2) ... ] header, never leave a column blank, and MUST end with (dialogue: "...")):
  layout (table) (Heading Title) [ (Column 1) (Column 2) (Column 3) ] (dialogue: "Optional intro...")
  (Cell 1) (Cell 2) (Cell 3) (dialogue: "Manglish explanation of this row...")

10. Case layout (Facts -> Issue -> Provision -> Held — each stage MUST have (dialogue: "...")):
  layout (case) (Case / Scenario Title) (dialogue: "Optional intro...")
  (facts) (Facts of the case...) (dialogue: "...")
  (issue) (Legal issue...) (dialogue: "...")
  (provision) (Applicable section/rule...) (dialogue: "...")
  (held) (Court ruling / Conclusion...) (dialogue: "...")

11. Flow layout (Multi-branch Decision Flowchart — place (yes) and (no) consecutively after (step) to fork left & right; each node MUST have (dialogue: "...")):
  layout (flow) (Heading Title) (dialogue: "Optional intro...")
  (step) (Condition or check...) (dialogue: "...")
  (yes) (If YES -> Outcome...) (dialogue: "...")
  (no) (If NO -> Outcome...) (dialogue: "...")
  (end) (Final determination...) (dialogue: "...")

12. Formula layout (Pinned equation supporting ÷ stacked fractions, √(...) roots, and ^n superscripts — each term MUST have (dialogue: "...")):
  layout (formula) (Heading Title) (Formula Expression e.g. EOQ = √(2 × A × O ÷ C)) (dialogue: "Optional intro...")
  (Variable / Option Name) (Rule / Meaning...) (dialogue: "...")

13. Trap layout (Exam Traps, Amendments & Correct Rules — each card MUST have (dialogue: "...")):
  layout (trap) (Heading Title) (dialogue: "Optional intro...")
  (trap) (Common exam mistake...) (dialogue: "...")
  (amendment) (New Finance Act amendment...) (dialogue: "...")
  (tip) (Correct rule to apply...) (dialogue: "...")

14. Bento layout (4-6 revision tiles on one grid — each tile MUST have (dialogue: "...")):
  layout (bento) (Heading Title) (dialogue: "Optional intro...")
  (Tile Label e.g. ELIGIBLE ASSESSEE) (Concise rule...) (dialogue: "...")

15. Computation Proforma layout (symbolic XXX format WITHOUT actual numbers — optional [ (Col 1) (Col 2) ] custom column headers; each row MUST have (dialogue: "...")):
  layout (computation) (Proforma: Heading — Section Reference) [ (Particulars) (Amount (₹)) ] (dialogue: "Optional intro...")
  (+) (Particulars / Gross Item) (XXX) (dialogue: "Manglish explanation of this step...")
  (-) (Less: Deduction / Exemption) (XXX) (dialogue: "Manglish explanation of this deduction...")
  (=) (Net / Taxable Result) (XXX) (dialogue: "Manglish explanation of result...")

=====================================================================

16. Threshold Gauge layout (safe / limit / trigger zones — each zone MUST have (dialogue: "...")):
  layout (threshold) (Heading Title) (dialogue: "Optional intro...")
  (safe) (Up to 110% of Consideration) (Actual Sale Consideration accepted as FVC) (dialogue: "...")
  (limit) (Exact 110% Cutoff) (10% safe harbor tolerance margin) (dialogue: "...")
  (trigger) (Above 110%) (Stamp Duty Value deemed as FVC) (dialogue: "...")

17. Least-Of / Higher-Of / Earlier-Of Picker layout (each option MUST have (dialogue: "...")):
  layout (least_of) (Heading Title) (LEAST OF 3) (dialogue: "Optional intro...")
  (Option 1 Label) (Crisp 8-12 word rule 1) (dialogue: "...")
  (Option 2 Label) (Crisp 8-12 word rule 2) (dialogue: "...")
  (Option 3 Label) (Crisp 8-12 word rule 3) (dialogue: "...")

18. Party-to-Party Journey layout (2-4 corporate nodes — each node MUST have (dialogue: "...")):
  layout (journey) (Heading Title) (dialogue: "Optional intro...")
  (Supplier) (building) (Issues invoice without GST) (Goods / Services ->) (dialogue: "...")
  (Recipient) (person) (Pays GST directly under RCM) (Pays Tax ->) (dialogue: "...")
  (Government) (landmark) (Receives RCM tax; ITC eligible) (END) (dialogue: "...")

19. 2x2 Classification Matrix layout (4 quadrants — each MUST have (dialogue: "...")):
  layout (matrix) (Heading Title) (Col 1 | Col 2) (Row 1 | Row 2) (dialogue: "Optional intro...")
  (TAXABLE) (Row 1 + Col 1 crisp rule) (dialogue: "...")
  (EXEMPT) (Row 1 + Col 2 crisp rule) (dialogue: "...")
  (RCM) (Row 2 + Col 1 crisp rule) (dialogue: "...")
  (BLOCKED) (Row 2 + Col 2 crisp rule) (dialogue: "...")

20. Finance Act Amendment Diff layout (Old Law -> New Law — each row MUST have (dialogue: "...")):
  layout (amendment) (Heading Title) (PRE-AMENDMENT (OLD LAW)) (AMENDED LAW (APPLICABLE)) (dialogue: "Optional intro...")
  (Aspect) (Old law rule) (New applicable rule) (dialogue: "...")

21. Priority & Set-Off Waterfall layout (start / step / add / deduct / block / net — each MUST have (dialogue: "...")):
  layout (waterfall) (Heading Title) (dialogue: "Optional intro...")
  (start) (IGST Pool) (Exhaust IGST credit 100% first) (dialogue: "...")
  (step) (CGST Credit) (Use for CGST first, then IGST) (dialogue: "...")
  (block) (Cross-Setoff Blocked) (CGST cannot set off SGST or vice versa) (dialogue: "...")
  (net) (Cash Ledger) (Pay remaining balance via Cash Ledger) (dialogue: "...")

STEP 5 — DESIGN RULES
=====================================================================
  - Slide 1: layout (heading) ALONE — absolutely no other shapes or layouts on this slide.
  - All other slides (Slide 2+): NEVER include layout (heading) or shape (heading).
  - NEVER use pictorial/actor shapes (no person, man, woman, taxpayer, building, document, briefcase, money, tax, etc.).
  - NEVER use a fixed/cookie-cutter slide sequence — let the topic's content decide whether a slide uses mind, list, check list, calculation, para, compare, timeline, proviso, table, case, flow, formula, trap, bento, or computation.
  - Put ONLY ONE summary-text shape group or layout per slide.
  - Keep every text line crisp, readable, and exam-oriented (key phrases, section numbers, rules, exceptions).
  - NO markdown, NO code fences, NO commentary — output ONLY raw DSL lines.
  - Start output directly with "SLIDE 1:" — nothing before it.

=====================================================================
STEP 6 — SELF-CHECK (run silently before output)
=====================================================================
  - Is Slide 1 heading-only with no other shapes and a slide-level NARRATION?
  - Are Slides 2+ completely free of layout (heading) and shape (heading)? (heading is ONLY allowed on Slide 1)
  - Are Slides 2+ using ONLY mind, list, check list, calculation, para, compare, timeline, proviso, table, case, flow, formula, trap, bento, or computation (zero people/icon shapes)?
  - Does EVERY node/item/row/paragraph/stage on Slides 2+ have its own (dialogue: "...") in Manglish?
  - Does each slide's shape genuinely match the content of that beat (rather than a fixed order)?
  - ZERO-OMISSION CHECK: Compare your slides against the PDF for "${topicTitle}" — did you include EVERY sub-section, proviso, exception, monetary limit, %, time limit, and example? If anything is missing, add slides for it.
  - Does every dialogue follow Manglish style with English legal terms?

=====================================================================
SYNTAX EXAMPLES (show how different beats pick different shapes — do NOT copy a fixed order):
=====================================================================
--- Example A (Classification / Rule-heavy beat) ---
SLIDE 1:
NARRATION: "\u0d07\u0d28\u0d4d\u0d28\u0d4d \u0d28\u0d2e\u0d4d\u0d2e\u0d33\u0d4d\u200d Capital Receipts vs Revenue Receipts discuss \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d42\u0d02. Income-tax Act-\u0d32\u0d4d\u200d taxable \u0d06\u0d35\u0d41\u0d28\u0d4d\u0d28\u0d24\u0d4d revenue receipts \u0d06\u0d23\u0d4d."
layout (heading) (Capital Receipts vs Revenue Receipts — Section 2(24))

SLIDE 2:
shape (mind) (1) (Receipts u/s 2(24)) (dialogue: "Section 2(24) \u0d06\u0d23\u0d4d Income-\u0d28\u0d4d\u0d31\u0d46 definition. \u0d07\u0d24\u0d3f\u0d32\u0d4d\u200d receipts-\u0d28\u0d46 two main categories \u0d06\u0d2f\u0d3f classify \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d3e\u0d02.")
shape (mind) (1.1) (Revenue Receipts) (dialogue: "\u0d06\u0d26\u0d4d\u0d2f\u0d24\u0d4d\u0d24\u0d46 category \u0d06\u0d23\u0d4d Revenue Receipts \u2014 recurring day-to-day income.")
shape (mind) (1.1.1) (Always Taxable by default) (dialogue: "Revenue receipts by default Income-tax Act-\u0d32\u0d4d\u200d always taxable \u0d06\u0d23\u0d4d.")
shape (mind) (1.2) (Capital Receipts) (dialogue: "\u0d30\u0d23\u0d4d\u0d1f\u0d3e\u0d2e\u0d24\u0d4d\u0d24\u0d46 category \u0d06\u0d23\u0d4d Capital Receipts \u2014 asset sale \u0d05\u0d32\u0d4d\u0d32\u0d46\u0d19\u0d4d\u0d15\u0d3f\u0d32\u0d4d\u200d one-time receipts.")
shape (mind) (1.2.1) (NOT Taxable unless specifically included) (dialogue: "Capital receipts generally taxable \u0d05\u0d32\u0d4d\u0d32, statutory inclusion \u0d09\u0d23\u0d4d\u0d1f\u0d46\u0d19\u0d4d\u0d15\u0d3f\u0d32\u0d4d\u200d \u0d2e\u0d3e\u0d24\u0d4d\u0d30\u0d02 taxable.")

SLIDE 3:
shape (list) (Core Statutory Rules — Section 2(24)) [ (Revenue Receipts: Always Taxable — Salary, Rent, Profit, Interest) (dialogue: "Salary, rent, business profit, interest \u0d0e\u0d28\u0d4d\u0d28\u0d3f\u0d35 revenue receipts \u0d06\u0d23\u0d4d, \u0d05\u0d24\u0d41\u0d15\u0d4a\u0d23\u0d4d\u0d1f\u0d4d always taxable.") (Capital Receipts: Generally NOT Taxable by default) (dialogue: "Capital receipts by default total income-\u0d32\u0d4d\u200d include \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d3f\u0d32\u0d4d\u0d32.") (Specific Inclusion: Capital Gains u/s 45 is Taxable) (dialogue: "\u0d0e\u0d28\u0d4d\u0d28\u0d3e\u0d32\u0d4d\u200d Section 45 Capital Gains specifically include \u0d1a\u0d46\u0d2f\u0d4d\u0d24\u0d3f\u0d1f\u0d4d\u0d1f\u0d41\u0d33\u0d4d\u0d33\u0d24\u0d41\u0d15\u0d4a\u0d23\u0d4d\u0d1f\u0d4d taxable \u0d06\u0d23\u0d4d.") ]

--- Example B (Condition / Computation beat) ---
SLIDE 4:
shape (check list) (Assessee is Individual or HUF) (ok) (dialogue: "Section 54 exemption claim \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d3e\u0d28\u0d4d\u200d \u0d06\u0d26\u0d4d\u0d2f\u0d02 assessee Individual \u0d05\u0d32\u0d4d\u0d32\u0d46\u0d19\u0d4d\u0d15\u0d3f\u0d32\u0d4d\u200d HUF \u0d06\u0d2f\u0d3f\u0d30\u0d3f\u0d15\u0d4d\u0d15\u0d23\u0d02.")
shape (check list) (Long-term Capital Asset is Residential House) (ok) (dialogue: "Transfer \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d28\u0d4d\u0d28 asset long-term residential house \u0d06\u0d2f\u0d3f\u0d30\u0d3f\u0d15\u0d4d\u0d15\u0d23\u0d02.")
shape (check list) (Reinvestment outside time limit u/s 54) (cross) (dialogue: "Time limit-\u0d28\u0d41 \u0d2a\u0d41\u0d31\u0d24\u0d4d\u0d24\u0d4d invest \u0d1a\u0d46\u0d2f\u0d4d\u0d24\u0d3e\u0d32\u0d4d\u200d exemption \u0d15\u0d3f\u0d1f\u0d4d\u0d1f\u0d3f\u0d32\u0d4d\u0d32.")
shape (check list) (Exemption u/s 54 Allowed) (unlock) (dialogue: "\u0d08 conditions satisfy \u0d1a\u0d46\u0d2f\u0d4d\u0d24\u0d3e\u0d32\u0d4d\u200d Section 54 exemption unlock \u0d06\u0d15\u0d41\u0d02.")

SLIDE 5:
shape (calculation) (Computation of Capital Gains u/s 48)
shape (calculation) (+) (Full Value of Consideration) (25,00,000) (dialogue: "\u0d06\u0d26\u0d4d\u0d2f\u0d02 Full Value of Consideration 25,00,000 rupees \u0d0e\u0d1f\u0d41\u0d15\u0d4d\u0d15\u0d41\u0d28\u0d4d\u0d28\u0d41.")
shape (calculation) (-) (Cost of Acquisition u/s 55) (10,00,000) (dialogue: "\u0d05\u0d24\u0d3f\u0d32\u0d4d\u200d \u0d28\u0d3f\u0d28\u0d4d\u0d28\u0d4d Cost of Acquisition 10,00,000 rupees deduct \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d28\u0d4d\u0d28\u0d41.")
shape (calculation) (-) (Cost of Improvement u/s 55) (3,00,000) (dialogue: "Cost of Improvement 3,00,000 rupees \u0d15\u0d42\u0d1f\u0d3f deduct \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d28\u0d4d\u0d28\u0d41.")
shape (calculation) (-) (Expenditure on Transfer u/s 48) (50,000) (dialogue: "Transfer expenditure 50,000 rupees minus \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d28\u0d4d\u0d28\u0d41.")
shape (calculation) (=) (Capital Gains) (11,50,000) (dialogue: "\u0d05\u0d2a\u0d4d\u0d2a\u0d4b\u0d33\u0d4d\u200d net Capital Gains 11,50,000 rupees \u0d06\u0d23\u0d4d.")

--- Example C (Comprehensive Explanation beat using layout (para)) ---
SLIDE 6:
layout (para) (Proviso & Legal Rationale — Section 45) (dialogue: "Section 45-\u0d32\u0d46 charging provision detail \u0d06\u0d2f\u0d3f \u0d28\u0d4b\u0d15\u0d4d\u0d15\u0d3e\u0d02.")
(Capital Gains arising from transfer of a capital asset in the previous year is chargeable to tax under the head Capital Gains in the year of transfer.) (dialogue: "Transfer nadakkunna previous year-il thanne Capital Gains taxable aakum.")
(However, specific exceptions exist where taxability is deferred to the year of receipt, such as insurance compensation u/s 45(1A) or compulsory acquisition u/s 45(5).) (dialogue: "Pakshe Section 45(1A), 45(5) polulla cases-il amount receive cheyyunna year-il aanu tax.")
=====================================================================
Now generate the FULL detailed presentation for the topic above from the PDF. Cover every element, every section, every condition, every exception, and every computation. Use as many slides as needed.`

    try {
      const parts = [];
      if (state.selectedPdfBase64) {
        parts.push({ inlineData: { mimeType: "application/pdf", data: state.selectedPdfBase64 } });
      }
      parts.push({ text: promptInstruction });

      const res = await callGeminiWithMeta(parts, false);
      let generated = res.text.replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/i, "").trim();
      let finishReason = res.finishReason || "";

      // Auto-continue up to 2 times if Gemini hit MAX_TOKENS mid-presentation (prevents silent cutoff!)
      let contCount = 0;
      while (finishReason === "MAX_TOKENS" && contCount < 2) {
        contCount++;
        const slideMatches = Array.from(generated.matchAll(/SLIDE\s+(\d+)\s*:/gi)).map(m => parseInt(m[1], 10));
        const nextSlide = slideMatches.length ? Math.max(...slideMatches) + 1 : 2;
        setStatus(`⏳ Long provision hit token limit — continuing seamlessly from Slide ${nextSlide} (Pass ${contCount})...`, "info");
        const contParts = [];
        if (state.selectedPdfBase64) {
          contParts.push({ inlineData: { mimeType: "application/pdf", data: state.selectedPdfBase64 } });
        }
        contParts.push({
          text: `${promptInstruction}\n\nPARTIAL SCRIPT ALREADY GENERATED (DO NOT REPEAT THESE SLIDES):\n${generated.slice(-3500)}\n\nContinue seamlessly starting strictly with "SLIDE ${nextSlide}:" to finish ALL remaining uncovered points from the PDF for "${topicTitle}". Output ONLY the remaining slides.`
        });
        const contRes = await callGeminiWithMeta(contParts, false);
        const contChunk = contRes.text.replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/i, "").trim();
        if (contChunk) generated = generated + "\n\n" + contChunk;
        finishReason = contRes.finishReason || "";
      }

      // Automated Zero-Omission Anchor Audit against topic title & summary
      const anchors = extractStatutoryAnchors(`${topicTitle} ${topicSummary}`);
      let missing = auditZeroOmissionCoverage(anchors, generated);
      if (missing.length > 0) {
        setStatus(`🔍 Zero-omission audit found ${missing.length} missed anchor(s) (${missing.slice(0, 4).join(", ")}). Auto-repairing...`, "info");
        const slideMatches = Array.from(generated.matchAll(/SLIDE\s+(\d+)\s*:/gi)).map(m => parseInt(m[1], 10));
        const nextSlide = slideMatches.length ? Math.max(...slideMatches) + 1 : 2;
        const repParts = [];
        if (state.selectedPdfBase64) {
          repParts.push({ inlineData: { mimeType: "application/pdf", data: state.selectedPdfBase64 } });
        }
        repParts.push({
          text: `The Kinetic Studio script for "${topicTitle}" missed these exact statutory anchors: ${missing.join(", ")}. Generate 1-2 crisp supplemental slides starting strictly at "SLIDE ${nextSlide}:" using the best layout (threshold, proviso, table, bento, timeline, or para) to cover 100% of them (8-15 words on screen, Romanized Manglish dialogue). Output ONLY the new slides.`
        });
        try {
          const repRes = await callGeminiWithMeta(repParts, false);
          const repChunk = repRes.text.replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/i, "").trim();
          if (repChunk) {
            generated = generated + "\n\n" + repChunk;
            missing = auditZeroOmissionCoverage(anchors, generated);
          }
        } catch (repErr) {
          console.warn("[ZERO-OMISSION] Repair pass skipped:", repErr);
        }
      }

      state.generatedPrompt = generated;
      renderGeneratedPrompt();
      const slideCount = (generated.match(/SLIDE\s+\d+\s*:/gi) || []).length;
      const auditNote = missing.length === 0
        ? `100% anchor coverage verified (${slideCount} slides)`
        : `${slideCount} slides generated (${missing.length} anchor(s) to double-check)`;
      setStatus(`✅ Prompt ready for "${escapeHtml(topic.title)}" — ${auditNote}! Click "Open in Script Studio & Run".`, "success");
    } catch (err) {
      setStatus(`❌ Failed to generate prompt: ${escapeHtml(err.message)}`, "error");
    }
  }

  function renderGeneratedPrompt() {
    const panel = document.getElementById("pdf_output_panel");
    const box = document.getElementById("pdf_generated_prompt");
    if (!panel || !box) return;

    if (!state.generatedPrompt) {
      panel.style.display = "none";
      box.value = "";
      return;
    }

    panel.style.display = "flex";
    box.value = state.generatedPrompt;
  }

  function sendToScriptStudio(autoRun = false) {
    const box = document.getElementById("pdf_generated_prompt");
    const text = (box ? box.value : state.generatedPrompt || "").trim();
    if (!text) return;

    const target = document.getElementById("script_prompt_input");
    if (target) {
      target.value = text;
    }
    switchStudioTab("script");
    if (autoRun && window.SCRIPT_STUDIO && typeof window.SCRIPT_STUDIO.runPresentation === "function") {
      window.SCRIPT_STUDIO.runPresentation();
    }
  }

  function copyGeneratedPrompt() {
    const box = document.getElementById("pdf_generated_prompt");
    const text = (box ? box.value : state.generatedPrompt || "").trim();
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setStatus("📋 Prompt copied to clipboard!", "success");
    });
  }

  function switchStudioTab(tab) {
    const btnScript = document.getElementById("tab_btn_script");
    const btnPdf = document.getElementById("tab_btn_pdf");
    const secScript = document.getElementById("prompt_studio_section");
    const secPdf = document.getElementById("pdf_prompt_section");
    const secAnim = document.getElementById("animation_section");

    if (tab === "pdf") {
      if (btnScript) btnScript.classList.remove("active");
      if (btnPdf) btnPdf.classList.add("active");
      if (secScript) secScript.style.display = "none";
      if (secAnim) secAnim.style.display = "none";
      if (secPdf) secPdf.style.display = "flex";
      if (state.files.length <= 1) {
        refreshDriveFolder();
      }
    } else {
      if (btnPdf) btnPdf.classList.remove("active");
      if (btnScript) btnScript.classList.add("active");
      if (secPdf) secPdf.style.display = "none";
      if (secScript) secScript.style.display = "flex";
    }
  }

  function toggleApiSettings(forceShow) {
    const box = document.getElementById("pdf_api_settings");
    if (!box) return;
    const show = typeof forceShow === "boolean" ? forceShow : (box.style.display === "none");
    box.style.display = show ? "flex" : "none";
    if (show) {
      const gIn = document.getElementById("inp_gemini_key");
      const dIn = document.getElementById("inp_drive_key");
      if (gIn) gIn.value = localStorage.getItem("ks_gemini_api_key") || "";
      if (dIn) dIn.value = localStorage.getItem("ks_drive_api_key") || "";
    }
  }

  function saveApiSettings() {
    const gIn = document.getElementById("inp_gemini_key");
    const dIn = document.getElementById("inp_drive_key");
    if (gIn) localStorage.setItem("ks_gemini_api_key", gIn.value.trim());
    if (dIn) localStorage.setItem("ks_drive_api_key", dIn.value.trim());
    toggleApiSettings(false);
    refreshDriveFolder();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.PROMPT_CREATOR = {
    switchStudioTab,
    refreshDriveFolder,
    selectDriveFile,
    handleLocalPdfUpload,
    generatePromptForTopic,
    sendToScriptStudio,
    copyGeneratedPrompt,
    toggleApiSettings,
    saveApiSettings
  };

  document.addEventListener("DOMContentLoaded", () => {
    renderFileList();
  });
})();
