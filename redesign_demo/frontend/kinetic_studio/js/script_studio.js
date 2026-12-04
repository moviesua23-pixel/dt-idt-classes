// -*- coding: utf-8 -*-
// static/js/script_studio.js
// Statutory Kinetic Studio - Prompt-to-Animation Script Engine
// Parses natural prompt lines:
//   shape (Type) (Text) (Position) (Intro) (Motion, Start Time, End Position)
// and renders high-fidelity canvas animations with timeline and narration.

(function() {
  // Standard 9-slot logical coordinate grid on 1280x720 canvas
  const GRID_POSITIONS = {
    "left top":      { x: 230, y: 150 },
    "top left":      { x: 230, y: 150 },
    "left center":   { x: 230, y: 360 },
    "center left":   { x: 230, y: 360 },
    "left":          { x: 230, y: 360 },
    "left bottom":   { x: 230, y: 570 },
    "bottom left":   { x: 230, y: 570 },

    "center top":    { x: 640, y: 150 },
    "top center":    { x: 640, y: 150 },
    "top":           { x: 640, y: 150 },
    "center":        { x: 640, y: 360 },
    "middle":        { x: 640, y: 360 },
    "center bottom": { x: 640, y: 570 },
    "bottom center": { x: 640, y: 570 },
    "bottom":        { x: 640, y: 570 },

    "right top":     { x: 1050, y: 150 },
    "top right":     { x: 1050, y: 150 },
    "right center":  { x: 1050, y: 360 },
    "center right":  { x: 1050, y: 360 },
    "right":         { x: 1050, y: 360 },
    "right bottom":  { x: 1050, y: 570 },
    "bottom right":  { x: 1050, y: 570 }
  };

  const SORTED_GRID_KEYS = Object.keys(GRID_POSITIONS).sort((a, b) => b.length - a.length);

  const SHAPE_PALETTES = {
    // Characters & Persons
    man:       { icon: "user",        accent: "indigo", label: "MAN / ACTOR",          category: "man" },
    person:    { icon: "user",        accent: "indigo", label: "PERSON / ACTOR",        category: "man" },
    human:     { icon: "user",        accent: "indigo", label: "PERSON / ACTOR",        category: "man" },
    boy:       { icon: "user",        accent: "indigo", label: "MAN / ACTOR",          category: "man" },
    male:      { icon: "user",        accent: "indigo", label: "MAN / ACTOR",          category: "man" },
    woman:     { icon: "user",        accent: "purple", label: "WOMAN / ACTOR",        category: "woman" },
    women:     { icon: "user",        accent: "purple", label: "WOMAN / ACTOR",        category: "woman" },
    girl:      { icon: "user",        accent: "purple", label: "WOMAN / ACTOR",        category: "woman" },
    female:    { icon: "user",        accent: "purple", label: "WOMAN / ACTOR",        category: "woman" },
    lady:      { icon: "user",        accent: "purple", label: "WOMAN / ACTOR",        category: "woman" },
    bailor:    { icon: "user",        accent: "indigo", label: "BAILOR / OWNER",       category: "man" },
    bailee:    { icon: "user",        accent: "emerald",label: "BAILEE / CUSTODIAN",   category: "woman" },
    lawyer:    { icon: "user",        accent: "indigo", label: "ADVOCATE / COUNSEL",   category: "man" },
    judge:     { icon: "gavel",       accent: "amber",  label: "JUDICIAL AUTHORITY",   category: "man" },
    taxpayer:  { icon: "user",        accent: "indigo", label: "ASSESSEE / TAXPAYER",  category: "man" },
    officer:   { icon: "shield",      accent: "emerald",label: "ASSESSING OFFICER",    category: "woman" },

    // Vehicles
    car:       { icon: "truck",       accent: "sky",    label: "CAR / MOTOR VEHICLE",  category: "car" },
    automobile:{ icon: "truck",       accent: "sky",    label: "AUTOMOBILE",           category: "car" },
    auto:      { icon: "truck",       accent: "sky",    label: "VEHICLE / AUTO",       category: "car" },
    vehicle:   { icon: "truck",       accent: "sky",    label: "MOTOR VEHICLE",        category: "car" },
    truck:     { icon: "truck",       accent: "sky",    label: "HEAVY TRUCK / TRANSIT", category: "truck" },
    lorry:     { icon: "truck",       accent: "sky",    label: "CARGO LORRY",          category: "truck" },
    van:       { icon: "truck",       accent: "sky",    label: "DELIVERY VAN",         category: "car" },
    ship:      { icon: "ship",        accent: "sky",    label: "CARGO VESSEL",         category: "ship" },
    boat:      { icon: "ship",        accent: "sky",    label: "VESSEL / BOAT",        category: "ship" },

    // Clothes, Garments & Textiles
    clothes:   { icon: "package",     accent: "emerald",label: "TAILORED CLOTHES",     category: "clothes" },
    cloth:     { icon: "package",     accent: "amber",  label: "TEXTILE / FABRIC",     category: "cloth" },
    coat:      { icon: "award",       accent: "emerald",label: "TAILORED COAT / SUIT",  category: "clothes" },
    suit:      { icon: "award",       accent: "indigo", label: "BUSINESS SUIT",        category: "clothes" },
    shirt:     { icon: "package",     accent: "emerald",label: "GARMENT / SHIRT",      category: "clothes" },
    dress:     { icon: "package",     accent: "purple", label: "DRESS / APPAREL",      category: "clothes" },
    fabric:    { icon: "package",     accent: "amber",  label: "WOVEN FABRIC / BOLT",  category: "cloth" },
    textile:   { icon: "package",     accent: "amber",  label: "TEXTILE MATERIAL",     category: "cloth" },
    garment:   { icon: "package",     accent: "emerald",label: "GARMENT APPAREL",      category: "clothes" },

    // Cargo, Boxes & Goods
    box:       { icon: "package",     accent: "amber",  label: "CARGO CRATE / BOX",    category: "box" },
    package:   { icon: "package",     accent: "amber",  label: "POSTAL PACKAGE",       category: "box" },
    parcel:    { icon: "package",     accent: "amber",  label: "SEALED PARCEL",        category: "box" },
    cargo:     { icon: "package",     accent: "amber",  label: "FREIGHT CARGO",        category: "box" },
    goods:     { icon: "package",     accent: "amber",  label: "MOVABLE PROPERTY",     category: "box" },
    jewel:     { icon: "jewel",       accent: "amber",  label: "JEWEL / BULLION",      category: "jewel" },
    gold:      { icon: "jewel",       accent: "amber",  label: "GOLD / VALUABLE ASSET",category: "jewel" },

    // Buildings & Facilities
    building:  { icon: "building",    accent: "indigo", label: "PREMISES / DEPOT",     category: "building" },
    factory:   { icon: "factory",     accent: "indigo", label: "INDUSTRIAL FACTORY",   category: "factory" },
    store:     { icon: "store",       accent: "emerald",label: "COMMERCIAL STORE",     category: "store" },
    shop:      { icon: "store",       accent: "emerald",label: "REPAIR SHOP / STORE",  category: "store" },
    court:     { icon: "scale",       accent: "amber",  label: "COURT OF LAW",         category: "court" },
    courthouse:{ icon: "scale",       accent: "amber",  label: "JUDICIAL COURTHOUSE",  category: "court" },
    bank:      { icon: "bank",        accent: "emerald",label: "ESCROW BANK",          category: "bank" },

    // Legal & Financial Symbols
    money:     { icon: "currency",    accent: "emerald",label: "CONSIDERATION / SUM",  category: "money" },
    cash:      { icon: "currency",    accent: "emerald",label: "LIQUID CASH",          category: "money" },
    currency:  { icon: "currency",    accent: "emerald",label: "CURRENCY / SUM",       category: "money" },
    document:  { icon: "fileText",    accent: "amber",  label: "CONTRACT / DEED",      category: "document" },
    contract:  { icon: "fileText",    accent: "amber",  label: "CONTRACT DEED",        category: "document" },
    deed:      { icon: "fileText",    accent: "amber",  label: "STATUTORY DEED",       category: "document" },
    scale:     { icon: "scale",       accent: "indigo", label: "LEGAL BALANCE",        category: "scale" },
    scales:    { icon: "scale",       accent: "indigo", label: "LEGAL BALANCE",        category: "scale" },
    gavel:     { icon: "gavel",       accent: "amber",  label: "JUDICIAL DECREE",      category: "gavel" },
    pill:      { icon: "checkCircle", accent: "emerald",label: "STATUTORY VERDICT",    category: "pill" },
    timeline:  { icon: "clock",       accent: "indigo", label: "STATUTORY TIMELINE",   category: "timeline" },
    clause:    { icon: "fileText",    accent: "amber",  label: "STATUTORY CLAUSE",     category: "clause" },
    badge:     { icon: "checkCircle", accent: "indigo", label: "STATUTORY COVENANT",   category: "pill" },
    shield:    { icon: "shield",      accent: "indigo", label: "STATUTORY IMMUNITY",   category: "shield" },
    heading:   { icon: "bookmark",    accent: "indigo", label: "HEADING / TITLE",      category: "heading" },
    title:     { icon: "bookmark",    accent: "indigo", label: "HEADING / TITLE",      category: "heading" },
    headline:  { icon: "bookmark",    accent: "indigo", label: "HEADING / TITLE",      category: "heading" },

    // Tax & Finance
    tax:        { icon: "currency",    accent: "rose",    label: "TAX / LEVY",           category: "money" },
    income_tax: { icon: "currency",    accent: "rose",    label: "INCOME TAX",           category: "money" },
    gst:        { icon: "currency",    accent: "amber",   label: "GST / INDIRECT TAX",   category: "money" },
    tds:        { icon: "currency",    accent: "amber",   label: "TDS / DEDUCTION",      category: "money" },
    salary:     { icon: "currency",    accent: "emerald", label: "SALARY / INCOME",      category: "money" },
    rent:       { icon: "currency",    accent: "emerald", label: "RENTAL INCOME",        category: "money" },
    interest:   { icon: "currency",    accent: "sky",     label: "INTEREST INCOME",      category: "money" },
    dividend:   { icon: "currency",    accent: "purple",  label: "DIVIDEND INCOME",      category: "money" },
    refund:     { icon: "currency",    accent: "emerald", label: "TAX REFUND",           category: "money" },
    penalty:    { icon: "currency",    accent: "rose",    label: "PENALTY / FINE",       category: "money" },

    // Property
    house:          { icon: "building",   accent: "emerald", label: "RESIDENTIAL HOUSE",    category: "building" },
    residential_house: { icon: "building", accent: "emerald", label: "RESIDENTIAL HOUSE",   category: "building" },
    flat:           { icon: "building",   accent: "sky",     label: "FLAT / APARTMENT",     category: "building" },
    land:           { icon: "building",   accent: "amber",   label: "LAND / PLOT",          category: "building" },
    warehouse:      { icon: "factory",    accent: "indigo",  label: "WAREHOUSE / GODOWN",   category: "factory" },
    office:         { icon: "building",   accent: "indigo",  label: "OFFICE PREMISES",      category: "building" },

    // Business & Assets
    briefcase:   { icon: "fileText",   accent: "indigo",  label: "BUSINESS / ASSET",     category: "document" },
    startup:     { icon: "fileText",   accent: "emerald", label: "STARTUP / COMPANY",    category: "document" },
    certificate: { icon: "fileText",   accent: "amber",   label: "SHARES / SECURITIES",  category: "document" },
    shares:      { icon: "fileText",   accent: "sky",     label: "SHARES / EQUITY",      category: "document" },
    bonds:       { icon: "fileText",   accent: "indigo",  label: "BONDS / DEBENTURES",   category: "document" },
    investment:  { icon: "currency",   accent: "emerald", label: "INVESTMENT",           category: "money" },

    // Text label shape (renders as a text card)
    text:        { icon: "fileText",   accent: "slate",   label: "TEXT / LABEL",         category: "document" },
    label:       { icon: "fileText",   accent: "slate",   label: "LABEL / NOTE",         category: "document" },
    note:        { icon: "fileText",   accent: "amber",   label: "NOTE / ANNOTATION",    category: "document" },

    // Additional shapes used by Gemini-generated prompts
    book:        { icon: "fileText",   accent: "indigo",  label: "STATUTE / TEXTBOOK",   category: "document" },
    textbook:    { icon: "fileText",   accent: "indigo",  label: "TEXTBOOK / ACT",       category: "document" },
    act:         { icon: "fileText",   accent: "amber",   label: "LEGISLATIVE ACT",      category: "document" },
    company:     { icon: "building",   accent: "indigo",  label: "COMPANY / ENTERPRISE", category: "building" },
    firm:        { icon: "building",   accent: "emerald", label: "FIRM / PARTNERSHIP",   category: "building" },
    people:      { icon: "user",       accent: "indigo",  label: "GROUP / ASSESSEE",     category: "man" },
    group:       { icon: "user",       accent: "purple",  label: "GROUP OF PERSONS",     category: "man" },
    individual:  { icon: "user",       accent: "indigo",  label: "INDIVIDUAL ASSESSEE",  category: "man" },
    huf:         { icon: "user",       accent: "emerald", label: "HUF / JOINT FAMILY",   category: "man" },
    trust:       { icon: "shield",     accent: "amber",   label: "TRUST / AOP",          category: "shield" },
    ngo:         { icon: "shield",     accent: "emerald", label: "NGO / CHARITABLE",     category: "shield" },
    arrow:       { icon: "fileText",   accent: "slate",   label: "FLOW / DIRECTION",     category: "document" },
    flowchart:   { icon: "fileText",   accent: "indigo",  label: "FLOW / PROCESS",       category: "document" },
    graph:       { icon: "fileText",   accent: "sky",     label: "DATA / CHART",         category: "document" },
    calendar:    { icon: "clock",      accent: "sky",     label: "DATE / TIMELINE",      category: "timeline" },
    clock:       { icon: "clock",      accent: "indigo",  label: "TIME / PERIOD",        category: "timeline" }
  };

  /**
   * Resolves shape metadata with smart fuzzy classification
   */
  function resolveShapeMeta(shapeType) {
    if (!shapeType) return { icon: "package", accent: "indigo", label: "SHAPE", category: "goods", overlay: null, custom: null };

    // 1. Delegate to Universal 19-Category Shape Catalog
    if (window.SHAPE_CATALOG && window.SHAPE_CATALOG.lookup) {
      const entry = window.SHAPE_CATALOG.lookup(shapeType);
      if (entry) {
        return {
          icon: entry.icon || "package",
          accent: entry.accent || "indigo",
          label: entry.badgeLabel || entry.categoryTitle || shapeType.toUpperCase(),
          category: entry.category || "goods",
          overlay: entry.overlay || null,
          custom: entry.custom || null
        };
      }
    }

    const clean = shapeType.trim().toLowerCase();

    // 1. Direct exact match
    if (SHAPE_PALETTES[clean]) {
      return { ...SHAPE_PALETTES[clean] };
    }

    // 2. Keyword heuristic classification
    if (clean.includes("timeline") || clean.includes("chronology")) {
      return { icon: "clock", accent: "indigo", label: "STATUTORY TIMELINE", category: "timeline" };
    }
    if (clean.includes("clause") || clean.includes("proviso")) {
      return { icon: "fileText", accent: "amber", label: "STATUTORY CLAUSE", category: "clause" };
    }
    if (clean.includes("pill") || clean.includes("badge")) {
      return { icon: "checkCircle", accent: "emerald", label: "STATUTORY VERDICT", category: "pill" };
    }
    if (clean.includes("document") || clean.includes("deed") || clean.includes("contract")) {
      return { icon: "fileText", accent: "amber", label: "CONTRACT / DEED", category: "document" };
    }
    if (clean.includes("woman") || clean.includes("women") || clean.includes("girl") || clean.includes("female") || clean.includes("lady") || clean.includes("mrs") || clean.includes("ms")) {
      return { icon: "user", accent: "purple", label: "WOMAN / ACTOR", category: "woman" };
    }
    if (clean.includes("man") || clean.includes("person") || clean.includes("human") || clean.includes("male") || clean.includes("boy") || clean.includes("mr") || clean.includes("actor") || clean.includes("bailor") || clean.includes("taxpayer") || clean.includes("client")) {
      return { icon: "user", accent: "indigo", label: "MAN / ACTOR", category: "man" };
    }
    if (clean.includes("truck") || clean.includes("lorry")) {
      return { icon: "truck", accent: "sky", label: "TRUCK / TRANSIT", category: "truck" };
    }
    if (clean.includes("car") || clean.includes("auto") || clean.includes("vehicle") || clean.includes("motor") || clean.includes("van") || clean.includes("bus")) {
      return { icon: "truck", accent: "sky", label: "CAR / VEHICLE", category: "car" };
    }
    if (clean.includes("cloth") || clean.includes("fabric") || clean.includes("textile") || clean.includes("silk") || clean.includes("cotton") || clean.includes("wool") || clean.includes("linen")) {
      return { icon: "package", accent: "amber", label: "CLOTH / FABRIC", category: "cloth" };
    }
    if (clean.includes("clothes") || clean.includes("coat") || clean.includes("suit") || clean.includes("shirt") || clean.includes("dress") || clean.includes("jacket") || clean.includes("garment") || clean.includes("apparel")) {
      return { icon: "award", accent: "emerald", label: "CLOTHES / GARMENT", category: "clothes" };
    }
    if (clean.includes("factory") || clean.includes("workshop") || clean.includes("plant") || clean.includes("mill")) {
      return { icon: "factory", accent: "indigo", label: "FACTORY / WORKSHOP", category: "factory" };
    }
    if (clean.includes("court") || clean.includes("tribunal") || clean.includes("bench")) {
      return { icon: "scale", accent: "amber", label: "COURT OF LAW", category: "court" };
    }
    if (clean.includes("store") || clean.includes("shop") || clean.includes("market") || clean.includes("retail")) {
      return { icon: "store", accent: "emerald", label: "COMMERCIAL STORE", category: "store" };
    }
    if (clean.includes("bank") || clean.includes("treasury") || clean.includes("vault")) {
      return { icon: "bank", accent: "emerald", label: "FINANCIAL BANK", category: "bank" };
    }
    if (clean.includes("build") || clean.includes("office") || clean.includes("depot") || clean.includes("tower")) {
      return { icon: "building", accent: "indigo", label: "PREMISES / OFFICE", category: "building" };
    }
    if (clean.includes("box") || clean.includes("crate") || clean.includes("package") || clean.includes("parcel") || clean.includes("cargo") || clean.includes("goods") || clean.includes("shipment")) {
      return { icon: "package", accent: "amber", label: "CARGO / GOODS", category: "box" };
    }
    if (clean.includes("jewel") || clean.includes("gold") || clean.includes("bullion") || clean.includes("diamond")) {
      return { icon: "jewel", accent: "amber", label: "PRECIOUS JEWEL", category: "jewel" };
    }
    if (clean.includes("money") || clean.includes("cash") || clean.includes("rupee") || clean.includes("dollar") || clean.includes("fund") || clean.includes("price") || clean.includes("fee") || clean.includes("compensation")) {
      return { icon: "currency", accent: "emerald", label: "CONSIDERATION / SUM", category: "money" };
    }
    if (clean.includes("doc") || clean.includes("contract") || clean.includes("deed") || clean.includes("paper") || clean.includes("card") || clean.includes("agreement") || clean.includes("notice") || clean.includes("letter")) {
      return { icon: "fileText", accent: "amber", label: "CONTRACT / DEED", category: "document" };
    }
    if (clean.includes("scale") || clean.includes("justice") || clean.includes("balance")) {
      return { icon: "scale", accent: "indigo", label: "LEGAL BALANCE", category: "scale" };
    }
    if (clean.includes("gavel") || clean.includes("decree") || clean.includes("order") || clean.includes("verdict")) {
      return { icon: "gavel", accent: "amber", label: "JUDICIAL GAVEL", category: "gavel" };
    }
    if (clean.includes("pill") || clean.includes("badge") || clean.includes("tag") || clean.includes("stamp") || clean.includes("status")) {
      return { icon: "checkCircle", accent: "emerald", label: "STATUTORY VERDICT", category: "pill" };
    }
    if (clean.includes("ship") || clean.includes("boat") || clean.includes("vessel")) {
      return { icon: "ship", accent: "sky", label: "MARINE VESSEL", category: "ship" };
    }

    return {
      icon: "package",
      accent: "indigo",
      label: shapeType.toUpperCase(),
      category: "generic"
    };
  }

  /**
   * Resolves text position like "left top" or percentage "(20%, 40%)" to {x, y}
   */
  function resolvePosition(posStr, defaultPos = { x: 640, y: 340 }) {
    if (!posStr) return defaultPos;
    const clean = posStr.trim().toLowerCase();

    // Check pre-defined 9 grid positions
    if (GRID_POSITIONS[clean]) {
      return { ...GRID_POSITIONS[clean] };
    }

    // Check partial matches with sorted keys (longest first)
    for (let key of SORTED_GRID_KEYS) {
      if (clean.includes(key)) {
        return { ...GRID_POSITIONS[key] };
      }
    }

    // Check percentage coordinate e.g. "30%, 40%"
    const pctMatch = clean.match(/(\d+)\s*%\s*,\s*(\d+)\s*%/);
    if (pctMatch) {
      return {
        x: Math.round((parseInt(pctMatch[1], 10) / 100) * 1280),
        y: Math.round((parseInt(pctMatch[2], 10) / 100) * 720)
      };
    }

    return defaultPos;
  }

  /**
   * Parses the motion command string:
   * e.g. "Movement to Right, after 1 second, Right top"
   * e.g. "Movement to Left, after 2 seconds, left center"
   * e.g. "stay"
   */
  function parseMotion(motionStr, startPos) {
    if (!motionStr) return { hasMotion: false };
    const clean = motionStr.trim().toLowerCase();

    if (clean === "stay" || clean === "none" || clean === "hold" || clean === "anchor") {
      return { hasMotion: false };
    }

    // Extract start delay (seconds -> ms)
    let delayMs = 1000;
    const delayMatch = clean.match(/after\s*(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)?/);
    if (delayMatch) {
      delayMs = Math.round(parseFloat(delayMatch[1]) * 1000);
    }

    // Extract motion duration (seconds -> ms)
    let durationMs = 1500;
    const durMatch = clean.match(/(?:in|over|duration|for|takes?)\s*(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)?/);
    if (durMatch) {
      durationMs = Math.round(parseFloat(durMatch[1]) * 1000);
    }

    // Extract target position (longest position matches first)
    let targetPos = null;
    for (let key of SORTED_GRID_KEYS) {
      if (clean.includes(key)) {
        targetPos = { ...GRID_POSITIONS[key] };
        break;
      }
    }

    // If no explicit position name found, infer from direction keyword
    if (!targetPos) {
      if (clean.includes("to right") || clean.includes("towards right")) {
        targetPos = { x: Math.min(1050, startPos.x + 400), y: startPos.y };
      } else if (clean.includes("to left") || clean.includes("towards left")) {
        targetPos = { x: Math.max(230, startPos.x - 400), y: startPos.y };
      } else if (clean.includes("to bottom") || clean.includes("downwards")) {
        targetPos = { x: startPos.x, y: Math.min(500, startPos.y + 160) };
      } else if (clean.includes("to top") || clean.includes("upwards")) {
        targetPos = { x: startPos.x, y: Math.max(170, startPos.y - 160) };
      } else {
        targetPos = { ...startPos };
      }
    }

    return {
      hasMotion: true,
      rawDelayMs: delayMs,
      durationMs: durationMs,
      startMs: delayMs,
      endMs: delayMs + durationMs,
      from: { ...startPos },
      to: targetPos
    };
  }

  /**
   * Main Prompt Parser:
   * Converts raw text lines into structured presentation slides
   */
  /**
   * Balanced Parentheses Tokenizer:
   * Extracts top-level parenthesized chunks even when nested, e.g.:
   *   shape (calculation (multiple)) (+) (Full Value of Consideration) (10,00,000) (center)
   *   -> ["calculation (multiple)", "+", "Full Value of Consideration", "10,00,000", "center"]
   */
  function extractBalancedParentheses(str) {
    const tokens = [];
    let depth = 0;
    let startIdx = -1;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '(') {
        if (depth === 0) {
          startIdx = i + 1;
        }
        depth++;
      } else if (ch === ')') {
        depth--;
        if (depth === 0 && startIdx !== -1) {
          tokens.push(str.substring(startIdx, i).trim());
          startIdx = -1;
        }
      }
    }
    return tokens;
  }

  function parseAmountValue(raw) {
    if (raw === null || raw === undefined) return { num: null, raw: "", currency: "" };
    const str = String(raw).trim();
    let currency = "";
    if (str.includes("$")) currency = "$";
    else if (str.includes("€")) currency = "€";
    else if (str.includes("£")) currency = "£";
    else if (str.includes("₹") || /INR/i.test(str) || /Rs/i.test(str)) currency = "₹";

    // Clean out non-numeric characters except . and -
    const cleanNumStr = str.replace(/[₹$€£INRrs\s,]/gi, "").trim();
    const num = parseFloat(cleanNumStr);

    // If no currency specified and num is large (>= 1000) with no units, default to ₹ for financial figures
    if (!currency && num !== null && !isNaN(num) && num >= 1000 && !/\b(?:years?|months?|days?|times?|ratio|%)\b/i.test(str)) {
      currency = "₹";
    }

    return {
      num: isNaN(num) ? null : num,
      raw: str,
      currency: currency
    };
  }

  function resolveSignType(signStr) {
    const s = (signStr || "+").trim().toLowerCase();
    if (s === "+" || s === "plus" || s === "add") return { sign: "+", type: "add" };
    if (s === "−" || s === "-" || s === "minus" || s === "deduct" || s === "less") return { sign: "−", type: "deduct" };
    if (s === "=" || s === "total" || s === "subtotal" || s === "equal" || s === "net") return { sign: "=", type: "total" };
    if (s === "×" || s === "*" || s === "x" || s === "multiply") return { sign: "×", type: "multiply" };
    if (s === "÷" || s === "/" || s === "divide") return { sign: "÷", type: "divide" };
    return { sign: signStr, type: "add" };
  }

  function parseCalculationLine(line, tokens) {
    if (!tokens || tokens.length === 0) return null;

    // Extract dialogue if present
    let dialogueText = "";
    const cleanTokens = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i].trim();
      const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        dialogueText = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tok.toLowerCase()) && i + 1 < tokens.length) {
        dialogueText = tokens[i + 1].trim().replace(/^["']|["']$/g, "");
        i++;
        continue;
      }
      cleanTokens.push(tok);
    }

    if (cleanTokens.length === 0) return null;

    const t0 = (cleanTokens[0] || "").toLowerCase().trim();
    const t1 = (cleanTokens[1] || "").toLowerCase().trim();

    // Check if line starts with calculation shape keyword
    const isCalcToken = t0.includes("calculation") || t0.includes("calc_multiple") || t0 === "calc";

    if (isCalcToken) {
      let offset = 1;
      if (t0 === "calculation" && t1 === "multiple") {
        offset = 2;
      }

      const rem = cleanTokens.slice(offset);
      if (rem.length === 0) {
        return { isHeaderOnly: true, pos: "center", dialogue: dialogueText };
      }
      if (rem.length === 1 && (GRID_POSITIONS[rem[0].toLowerCase()] || rem[0].includes("%"))) {
        return { isHeaderOnly: true, pos: rem[0], dialogue: dialogueText };
      }
      // Single non-position, non-sign token = custom heading text
      if (rem.length === 1) {
        const maybeSign = rem[0].replace(/\s+/g, "").toLowerCase();
        const isSign = maybeSign === "+" || maybeSign === "-" || maybeSign === "−" || maybeSign === "=" || maybeSign === "plus" || maybeSign === "minus" || maybeSign === "total" || maybeSign === "less" || maybeSign === "add";
        if (!isSign) {
          return { isHeaderOnly: true, headingText: rem[0], pos: "center", dialogue: dialogueText };
        }
      }
      // Two tokens: heading text + position
      if (rem.length === 2 && (GRID_POSITIONS[rem[1].toLowerCase()] || rem[1].includes("%"))) {
        const maybeSign = rem[0].replace(/\s+/g, "").toLowerCase();
        const isSign = maybeSign === "+" || maybeSign === "-" || maybeSign === "−" || maybeSign === "=" || maybeSign === "plus" || maybeSign === "minus" || maybeSign === "total" || maybeSign === "less" || maybeSign === "add";
        if (!isSign) {
          return { isHeaderOnly: true, headingText: rem[0], pos: rem[1], dialogue: dialogueText };
        }
      }

      let pos = "center";
      let signIdx = 0;
      if (GRID_POSITIONS[rem[0].toLowerCase()] || rem[0].includes("%")) {
        pos = rem[0];
        signIdx = 1;
      }

      const sign = rem[signIdx] || "+";
      const text = rem[signIdx + 1] || "Item";
      const amt = rem[signIdx + 2] || "0";
      const trailingPos = rem[signIdx + 3];
      if (trailingPos && (GRID_POSITIONS[trailingPos.toLowerCase()] || trailingPos.includes("%"))) {
        pos = trailingPos;
      }

      return {
        isHeaderOnly: false,
        pos: pos,
        sign: sign,
        text: text,
        rawAmount: amt,
        dialogue: dialogueText
      };
    }

    // Check shorthand line starting with sign e.g. "(+) (Text) (Amount)"
    const cleanT0 = t0.replace(/\s+/g, "");
    if (cleanT0 === "+" || cleanT0 === "-" || cleanT0 === "−" || cleanT0 === "=" || cleanT0 === "plus" || cleanT0 === "minus" || cleanT0 === "total" || cleanT0 === "less" || cleanT0 === "add" || cleanT0 === "*" || cleanT0 === "/" || cleanT0 === "x") {
      if (cleanTokens.length >= 2) {
        return {
          isHeaderOnly: false,
          pos: "center",
          sign: cleanTokens[0],
          text: cleanTokens[1],
          rawAmount: cleanTokens[2] || "0",
          dialogue: dialogueText
        };
      }
    }

    return null;
  }

  /**
   * Helper to resolve checklist item status:
   * Condition item: { type: "check", isOk: true/false, label: "SATISFIED"/"NOT MET" }
   * Gate unlock item: { type: "gate", isUnlock: true/false, label: "UNLOCKED"/"NOT UNLOCKED" }
   */
  function resolveChecklistStatus(raw) {
    if (!raw) return { type: "check", isOk: true, val: "ok", label: "SATISFIED", raw: "" };
    const s = String(raw).trim().toLowerCase();

    // 1. Gate Unlock / Lock (At last of the list)
    if (s.includes("not unlock") || s.includes("not_unlock") || s.includes("no unlock") ||
        s === "lock" || s === "locked" || s.includes("ineligible") || s.includes("denied") || s.includes("gate locked")) {
      return { type: "gate", isUnlock: false, val: "locked", label: "NOT UNLOCKED", raw: raw };
    }
    if (s.includes("unlock") || s.includes("unlocked") || s === "open" || s.includes("eligible") || s.includes("granted") || s.includes("gate unlocked")) {
      return { type: "gate", isUnlock: true, val: "unlock", label: "UNLOCKED", raw: raw };
    }

    // 2. Condition Not OK / Fail
    if (s === "not" || s === "not ok" || s === "not_ok" || s === "check not" || s === "fail" ||
        s === "failed" || s === "false" || s === "no" || s === "-" || s === "✕" || s === "x" || s === "cross" || s.includes("unmet")) {
      return { type: "check", isOk: false, val: "not", label: "NOT MET", raw: raw };
    }

    // 3. Condition OK / Pass (Default)
    return { type: "check", isOk: true, val: "ok", label: "SATISFIED", raw: raw };
  }

  /**
   * Parses time delay expressions into milliseconds:
   * e.g. "1 second", "1.5 seconds", "0.5s", "after 1s", "500ms"
   */
  function parseItemDelay(str) {
    if (!str) return null;
    const s = String(str).trim().toLowerCase();

    // Match e.g. "500ms", "1000 ms"
    const msMatch = s.match(/^(?:after\s*)?(\d+)\s*ms$/);
    if (msMatch) {
      return parseInt(msMatch[1], 10);
    }

    // Match e.g. "1 second", "1.5 seconds", "1s", "after 2s", "0.5 sec"
    const secMatch = s.match(/^(?:after\s*)?(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)$/);
    if (secMatch) {
      return Math.round(parseFloat(secMatch[1]) * 1000);
    }

    return null;
  }

  /**
   * Helper to identify if a token is explicitly a checklist status keyword
   */
  function isChecklistStatusKeyword(raw) {
    if (!raw) return false;
    const s = String(raw).trim().toLowerCase();
    if (s === "ok" || s === "check ok" || s === "check_ok" || s === "pass" || s === "met" || s === "satisfied" || s === "true" || s === "yes" || s === "+" || s === "✓") return true;
    if (s === "not" || s === "not ok" || s === "not_ok" || s === "check not" || s === "fail" || s === "failed" || s === "false" || s === "no" || s === "-" || s === "✕" || s === "x" || s === "cross" || s === "unmet" || s === "not met") return true;
    if (s.includes("not unlock") || s.includes("not_unlock") || s.includes("no unlock") || s === "lock" || s === "locked" || s.includes("ineligible") || s.includes("denied") || s.includes("gate locked")) return true;
    if (s.includes("unlock") || s.includes("unlocked") || s === "open" || s.includes("eligible") || s.includes("granted") || s.includes("gate unlocked")) return true;
    return false;
  }

  /**
   * Flexibly extracts item fields from tokens:
   * Recognizes text, status, time delay, and grid position in ANY order.
   */
  function extractChecklistItemFromTokens(tokens, isExplicitShapeDecl) {
    let pos = null;
    let delayMs = null;
    let statusRaw = null;
    let dialogueText = "";
    const textCandidates = [];

    for (let idx = 0; idx < tokens.length; idx++) {
      if (isExplicitShapeDecl && idx === 0) continue; // skip shape keyword "check list" / "checklist"
      const tok = tokens[idx];
      const tClean = tok.trim();
      const tLow = tClean.toLowerCase();

      // 0. Dialogue / narration
      const dMatch = tClean.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        dialogueText = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tLow) && idx + 1 < tokens.length) {
        dialogueText = tokens[idx + 1].trim().replace(/^["']|["']$/g, "");
        idx++;
        continue;
      }

      // 1. Grid Position
      if (GRID_POSITIONS[tLow] || /^\s*\d+\s*%\s*,\s*\d+\s*%\s*$/.test(tLow)) {
        pos = tClean;
        continue;
      }

      // 2. Time delay (e.g. "1 second", "0.5s", "after 1s")
      const parsedDelay = parseItemDelay(tClean);
      if (parsedDelay !== null && delayMs === null) {
        delayMs = parsedDelay;
        continue;
      }

      // 3. Status keyword (e.g. "check ok", "unlock", "not ok", "not unlock")
      if (isChecklistStatusKeyword(tClean) && statusRaw === null) {
        statusRaw = tClean;
        continue;
      }

      // 4. Otherwise, text candidate
      textCandidates.push(tClean);
    }

    if (statusRaw === null && textCandidates.length >= 2) {
      statusRaw = textCandidates.pop();
    }

    const text = textCandidates.join(" ").trim();
    const status = resolveChecklistStatus(statusRaw || "ok");

    return {
      text: text,
      status: status,
      delayMs: delayMs,
      dialogue: dialogueText,
      pos: pos
    };
  }

  /**
   * Computes the cumulative timeline for checklist items and the statutory gate.
   * "each time is from the previous list item not from the beginning"
   * Next element only appears after previous item's dialogue is completed!
   */
  function computeChecklistTimeline(actor) {
    if (!actor || !actor.isChecklist) return;

    const items = actor.items || [];
    const gateItem = actor.gateItem || null;

    // Card intro completes at base offset
    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 350;
    let runningTimeMs = baseOffsetMs + (actor.startMs !== undefined ? 150 : 350);

    items.forEach((item, idx) => {
      item.startMs = runningTimeMs;
      const words = item.dialogue ? item.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const delay = (item.delayMs !== null && item.delayMs !== undefined) ? item.delayMs : (idx === 0 ? 500 : 600);
      const activeSpan = Math.max(speechMs, delay, 1200);
      item.endMs = item.startMs + activeSpan;
      runningTimeMs = item.endMs + 350; // next item enters after previous voice completes!
    });

    if (gateItem) {
      gateItem.startMs = runningTimeMs;
      const words = gateItem.dialogue ? gateItem.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const gateDelay = (gateItem.delayMs !== null && gateItem.delayMs !== undefined) ? gateItem.delayMs : 600;
      const activeSpan = Math.max(speechMs, gateDelay, 1400);
      gateItem.endMs = gateItem.startMs + activeSpan;
      runningTimeMs = gateItem.endMs + 400;
    }

    actor.totalTimelineMs = runningTimeMs;
  }

  /**
   * Computes cumulative timeline for List items:
   * Next item enters after previous item's active delay or dialogue voice completes.
   */
  function computeListTimeline(actor) {
    if (!actor || !actor.isList) return;
    const items = actor.items || [];
    if (items.length > 0 && items[0].startMs !== undefined && actor.totalTimelineMs) {
      return;
    }
    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 350;
    let runningTimeMs = baseOffsetMs + 400; // card intro

    items.forEach((item, idx) => {
      item.startMs = runningTimeMs;
      const words = item.dialogue ? item.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const delay = (item.delayMs !== null && item.delayMs !== undefined) ? item.delayMs : (idx === 0 ? 500 : 700);
      const activeSpan = Math.max(speechMs, delay, 1100);
      item.endMs = item.startMs + activeSpan;
      runningTimeMs = item.endMs + 300;
    });

    actor.totalTimelineMs = runningTimeMs;
  }

  /**
   * Computes sequential relative timeline for calculation (multiple) rows:
   * Next row and odometer roll only starts after previous row's dialogue voice completes!
   */
  function computeCalculationMultipleTimeline(actor) {
    if (!actor || !actor.isCalculation || !actor.items) return;
    const items = actor.items;
    if (items.length === 0) return;

    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 350;
    let runningTimeMs = baseOffsetMs + 400; // card header intro

    items.forEach((it, idx) => {
      it.startMs = runningTimeMs;
      const words = it.dialogue ? it.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const activeSpan = Math.max(speechMs, 1100);
      it.endMs = it.startMs + activeSpan;
      runningTimeMs = it.endMs + 350; // next row enters after previous row's dialogue finishes!
    });

    actor.totalTimelineMs = runningTimeMs;
  }

  /**
   * Detection & Extraction for Heading shape lines:
   * Supports:
   *   shape (Heading) (text) (subtitle (if any)) (Text)
   *   shape (Heading) (Title Text) (subtitle) (Subtitle Text)
   *   shape (Heading) (Title Text) (Subtitle Text)
   *   shape (Heading) (Title Text)
   *   shape (Heading) (Title Text) (center) (1 second)
   *   shape type (heading) (Title Text) (subtitle) (Subtitle Text)
   */
  function parseHeadingLine(line, tokens) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const hasShape = lower.startsWith("layout") || lower.startsWith("shape") || /^\s*\(?\s*(?:heading|title|headline|head)\b/i.test(lower);
    if (!hasShape) return null;

    tokens = tokens || extractBalancedParentheses(line);
    if (tokens.length === 0) return null;

    const firstTok = tokens[0].toLowerCase().trim();
    const isHeadingType = /^(?:heading|title|headline|head)$/i.test(firstTok);
    if (!isHeadingType) return null;

    let titleText = "";
    let subtitleText = "";
    let dialogueText = "";
    let pos = "center";
    let delayMs = 0;
    let subtitleDelayMs = 450;
    let slideDurationMs = null;
    let expectSubtitle = false;
    let hasIntroFade = true;
    let hasOutroFade = true;
    let introDurationMs = 600;
    let outroDurationMs = 450;

    for (let i = 1; i < tokens.length; i++) {
      const rawTok = tokens[i].trim();
      const tokLower = rawTok.toLowerCase();

      // 0. Dialogue / Narration check
      const dMatch = rawTok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        dialogueText = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tokLower) && i + 1 < tokens.length) {
        dialogueText = tokens[i + 1].trim().replace(/^["']|["']$/g, "");
        i++;
        continue;
      }

      // 1. Position check
      let isPos = false;
      for (let k of SORTED_GRID_KEYS) {
        if (tokLower === k) {
          pos = k;
          isPos = true;
          break;
        }
      }
      if (isPos) continue;

      // 2. Time / Delay check
      const delay = parseItemDelay(rawTok);
      if (delay !== null) {
        if (expectSubtitle || subtitleText) {
          subtitleDelayMs = delay;
        } else if (titleText) {
          slideDurationMs = delay;
        } else {
          delayMs = delay;
        }
        continue;
      }

      // 3. Subtitle marker keyword e.g. "subtitle", "subtitle (if any)", "sub_title"
      if (/^sub[-_ ]?title(?:\s*\(.*?\))?$/i.test(tokLower)) {
        expectSubtitle = true;
        continue;
      }

      // 4. Subtitle prefixed e.g. "subtitle: Section 45"
      const subMatch = rawTok.match(/^sub[-_ ]?title\s*:\s*(.+)$/i);
      if (subMatch) {
        subtitleText = subMatch[1].trim();
        continue;
      }

      // 5. Animation / Fade keywords
      if (/^no\s+fade$/i.test(tokLower)) {
        hasIntroFade = false;
        hasOutroFade = false;
        continue;
      }
      if (/^no\s+intro\s+fade$/i.test(tokLower)) {
        hasIntroFade = false;
        continue;
      }
      if (/^no\s+outro\s+fade$/i.test(tokLower)) {
        hasOutroFade = false;
        continue;
      }
      if (/^(?:intro\s+fade|outro\s+fade|fade\s*in|fade\s*out|fade|dissolve|into and outro aniatatoin fade|intro and outro animation fade|fade in and out)$/i.test(tokLower)) {
        hasIntroFade = true;
        hasOutroFade = true;
        continue;
      }

      // 6. Normal text token
      let cleanText = rawTok.replace(/^text\s*:\s*/i, "").trim();

      if (expectSubtitle) {
        subtitleText = cleanText;
        expectSubtitle = false;
      } else if (!titleText) {
        titleText = cleanText;
      } else if (!subtitleText) {
        subtitleText = cleanText;
      }
    }

    if (!titleText && tokens.length > 1) {
      titleText = tokens[1];
    }

    return {
      isHeading: true,
      titleText: titleText || "Statutory Lecture Topic",
      subtitleText: subtitleText || "",
      dialogueText: dialogueText || "",
      pos: pos,
      delayMs: delayMs,
      subtitleDelayMs: subtitleDelayMs,
      slideDurationMs: slideDurationMs || null,
      hasIntroFade: hasIntroFade,
      hasOutroFade: hasOutroFade,
      introDurationMs: introDurationMs,
      outroDurationMs: outroDurationMs
    };
  }

  /**
   * Detection & Extraction for Checklist shape lines:
   * Supports:
   *   shape (check list) (Holding Period > 24 Months) (check ok) (1 second) (center)
   *   shape (check list) (Purchase New Residential House in India) (1 second) (check ok)
   *   shape (check list) (Section 54 Statutory Exemption Gate) (1 second) (unlock)
   *   shape (check list) [ (Condition 1)(check ok)(1s) (Condition 2)(not ok)(1s) (Gate)(1s)(unlock) ] (center)
   */
  function parseChecklistLine(line, tokens, activeChecklistActor) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();

    const isChecklistDecl = lower.includes("check list") ||
                            lower.includes("checklist") ||
                            lower.includes("check_list") ||
                            lower.includes("conditions_list") ||
                            lower.startsWith("shape (gate)") ||
                            lower.startsWith("shape (checklist)");

    const isExplicitShape = lower.startsWith("shape") && isChecklistDecl;

    // Check bracket syntax e.g. shape (check list) [ (Item 1)(check ok)(1s) (Item 2)(1s)(unlock) ] (center)
    const bracketMatch = line.match(/\[([\s\S]+)\]/);
    if (isChecklistDecl && bracketMatch) {
      let pos = "center";
      const outside = line.replace(bracketMatch[0], "");
      for (let k of SORTED_GRID_KEYS) {
        if (outside.toLowerCase().includes(k)) {
          pos = k;
          break;
        }
      }

      const inner = bracketMatch[1];
      const innerTokens = extractBalancedParentheses(inner);
      const items = [];
      let gateItem = null;

      // Group into item chunks
      let currentGroup = [];
      const itemGroups = [];
      innerTokens.forEach(tok => {
        const isDelay = parseItemDelay(tok) !== null;
        const isStatus = isChecklistStatusKeyword(tok);
        if (!isDelay && !isStatus && currentGroup.length > 0 && 
            (currentGroup.some(t => isChecklistStatusKeyword(t)) || currentGroup.some(t => parseItemDelay(t) !== null))) {
          itemGroups.push(currentGroup);
          currentGroup = [tok];
        } else {
          currentGroup.push(tok);
        }
      });
      if (currentGroup.length > 0) itemGroups.push(currentGroup);

      itemGroups.forEach(grp => {
        const parsed = extractChecklistItemFromTokens(grp, false);
        if (parsed.status.type === "gate") {
          gateItem = parsed;
        } else {
          items.push(parsed);
        }
      });

      return {
        isDeclaration: true,
        isCompleteInline: true,
        pos: pos,
        title: "STATUTORY COMPLIANCE CHECKLIST",
        items: items,
        gateItem: gateItem
      };
    }

    if (isExplicitShape) {
      if (!tokens || tokens.length === 0) return null;
      const parsed = extractChecklistItemFromTokens(tokens, true);

      let title = "STATUTORY COMPLIANCE CHECKLIST";
      let item = null;

      if (parsed.text) {
        item = parsed;
      }

      return {
        isDeclaration: true,
        isCompleteInline: false,
        pos: parsed.pos || "center",
        title: title,
        item: item
      };
    }

    // 2. Shorthand item lines when activeChecklistActor exists in current scene
    if (activeChecklistActor && tokens && tokens.length > 0) {
      const parsed = extractChecklistItemFromTokens(tokens, false);
      if (parsed.text || parsed.status.type === "gate") {
        return {
          isDeclaration: false,
          item: parsed
        };
      }
    }

    return null;
  }

  /**
   * Helper to extract a list item from parenthesized tokens:
   * Recognizes title, description, time delay (e.g. "1s"), dialogue, and grid position.
   */
  function extractListItemFromTokens(tokens, isExplicitShapeDecl) {
    let pos = null;
    let delayMs = null;
    let dialogueText = "";
    const textCandidates = [];

    for (let idx = 0; idx < tokens.length; idx++) {
      if (isExplicitShapeDecl && idx === 0) continue; // skip shape keyword "list"
      const tok = tokens[idx];
      const tClean = tok.trim();
      const tLow = tClean.toLowerCase();

      // Dialogue / narration
      const dMatch = tClean.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        dialogueText = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tLow) && idx + 1 < tokens.length) {
        dialogueText = tokens[idx + 1].trim().replace(/^["']|["']$/g, "");
        idx++;
        continue;
      }

      // Grid position
      if (GRID_POSITIONS[tLow] || /^\s*\d+\s*%\s*,\s*\d+\s*%\s*$/.test(tLow)) {
        pos = tClean;
        continue;
      }

      // Time delay (e.g. "1 second", "0.5s", "after 1s")
      const parsedDelay = parseItemDelay(tClean);
      if (parsedDelay !== null && delayMs === null) {
        delayMs = parsedDelay;
        continue;
      }

      // Skip design tags if encountered inside item tokens
      if (/^(?:design|style)\s*[:=]?\s*\d+$/i.test(tClean) || /^(?:cards|timeline|clause|pills|obsidian|stepped|process|statutory)$/i.test(tLow)) {
        continue;
      }

      textCandidates.push(tClean);
    }

    let title = "";
    let desc = "";

    if (textCandidates.length === 1) {
      const fullText = textCandidates[0];
      if (fullText.includes(":") && !fullText.startsWith("http")) {
        const parts = fullText.split(":");
        title = parts[0].trim();
        desc = parts.slice(1).join(":").trim();
      } else {
        title = fullText;
      }
    } else if (textCandidates.length >= 2) {
      title = textCandidates[0];
      desc = textCandidates.slice(1).join(" ").trim();
    }

    return {
      title: title,
      desc: desc,
      text: desc ? `${title}: ${desc}` : title,
      delayMs: delayMs,
      dialogue: dialogueText,
      pos: pos
    };
  }

  /**
   * Helper to resolve the list design variant (1 to 5):
   * 1: "cards" / elevated floating glass cards (default)
   * 2: "timeline" / stepped process flow spine
   * 3: "clause" / formal statutory clauses & digest
   * 4: "pills" / two-tone rounded capsules
   * 5: "obsidian" / dark deck with neon horizon glow
   */
  function resolveListDesign(rawStr) {
    if (!rawStr) return 1;
    const s = String(rawStr).toLowerCase();
    if (s.includes("timeline") || s.includes("process") || s.includes("flow") || s.includes("step") || s.includes("design 2") || s.includes("style 2") || s.endsWith(" 2") || s.endsWith(", 2") || s.endsWith(": 2") || s.endsWith(":2")) return 2;
    if (s.includes("clause") || s.includes("statutory") || s.includes("digest") || s.includes("legal") || s.includes("parchment") || s.includes("section") || s.includes("design 3") || s.includes("style 3") || s.endsWith(" 3") || s.endsWith(", 3") || s.endsWith(": 3") || s.endsWith(":3")) return 3;
    if (s.includes("pill") || s.includes("capsule") || s.includes("chip") || s.includes("minimal") || s.includes("design 4") || s.includes("style 4") || s.endsWith(" 4") || s.endsWith(", 4") || s.endsWith(": 4") || s.endsWith(":4")) return 4;
    if (s.includes("obsidian") || s.includes("dark") || s.includes("neon") || s.includes("cyber") || s.includes("horizon") || s.includes("design 5") || s.includes("style 5") || s.endsWith(" 5") || s.endsWith(", 5") || s.endsWith(": 5") || s.endsWith(":5")) return 5;
    return 1; // Default: cards / elevated
  }

  /**
   * Detection & Extraction for List shape lines:
   *   shape (list) (Title) [ (Item 1) (Item 2) ] (center)
   *   shape (list, cards) [ (Item 1) (Item 2) ]
   *   shape (list, timeline) [ (Step 1) (Step 2) ]
   *   shape (list, clause) [ (Clause a) (Clause b) ]
   *   shape (list, pills) [ (Item 1) (Item 2) ]
   *   shape (list, obsidian) [ (Item 1) (Item 2) ]
   */
  function parseListLine(line, tokens, activeListActor) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();

    // Must NOT match "checklist" or "check list"
    if (lower.includes("checklist") || lower.includes("check list") || lower.includes("check_list")) {
      return null;
    }

    const isListDecl = lower.includes("shape (list") ||
                       lower.startsWith("shape (list") ||
                       /shape\s*\(\s*list[\s,\)]/i.test(line) ||
                       lower.startsWith("list (") ||
                       lower.startsWith("list [");

    const isExplicitShape = isListDecl;

    // 1. Bracket syntax e.g. shape (list, cards) (Title) [ (Item 1)(1s) (Item 2)(2s) ] (center)
    const bracketMatch = line.match(/\[([\s\S]+)\]/);
    if (isListDecl && bracketMatch) {
      let pos = "center";
      const outside = line.replace(bracketMatch[0], "");
      for (let k of SORTED_GRID_KEYS) {
        if (outside.toLowerCase().includes(k)) {
          pos = k;
          break;
        }
      }

      // Extract design
      let design = 1;
      const outsideTokens = extractBalancedParentheses(outside);
      let title = "STATUTORY PROVISIONS & EXPLANATION";

      for (let tok of outsideTokens) {
        const cleanTok = tok.trim();
        const lowTok = cleanTok.toLowerCase();
        if (lowTok.startsWith("shape") || lowTok === "list" || lowTok.includes("list") || GRID_POSITIONS[lowTok]) {
          if (lowTok.includes("list")) {
            const d = resolveListDesign(cleanTok);
            if (d !== 1) design = d;
          }
          continue;
        }
        if (/^(?:design|style)\s*[:=]?\s*(\w+)$/i.test(cleanTok)) {
          design = resolveListDesign(cleanTok);
          continue;
        }
        if (/^(?:cards|timeline|clause|pills|obsidian|stepped|process|statutory)$/i.test(lowTok)) {
          design = resolveListDesign(lowTok);
          continue;
        }
        // First substantive token outside brackets becomes title
        if (!title || title === "STATUTORY PROVISIONS & EXPLANATION") {
          title = cleanTok;
        }
      }

      const inner = bracketMatch[1];
      const innerTokens = extractBalancedParentheses(inner);
      const items = [];
      let currentItem = null;

      innerTokens.forEach(tok => {
        const cleanTok = tok.trim();
        const lowTok = cleanTok.toLowerCase();
        const delay = parseItemDelay(cleanTok);
        const dMatch = cleanTok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);

        if (delay !== null) {
          if (currentItem) currentItem.delayMs = delay;
        } else if (dMatch) {
          if (currentItem) currentItem.dialogue = dMatch[1].trim();
        } else if (/^(?:dialogue|narration|speech)$/i.test(lowTok)) {
          // next token will be dialogue
        } else {
          if (currentItem) items.push(currentItem);
          let itTitle = cleanTok;
          let itDesc = "";
          if (cleanTok.includes(":") && !cleanTok.startsWith("http")) {
            const parts = cleanTok.split(":");
            itTitle = parts[0].trim();
            itDesc = parts.slice(1).join(":").trim();
          }
          currentItem = {
            title: itTitle,
            desc: itDesc,
            text: itDesc ? `${itTitle}: ${itDesc}` : itTitle,
            delayMs: null,
            dialogue: "",
            pos: null
          };
        }
      });
      if (currentItem) items.push(currentItem);

      return {
        isDeclaration: true,
        isCompleteInline: true,
        pos: pos,
        title: title,
        design: design,
        items: items
      };
    }

    if (isExplicitShape) {
      if (!tokens || tokens.length === 0) return null;
      let design = 1;
      let pos = "center";
      let title = "STATUTORY PROVISIONS & EXPLANATION";

      for (let tok of tokens) {
        const low = tok.toLowerCase().trim();
        if (GRID_POSITIONS[low]) {
          pos = low;
        } else if (/^(?:design|style)\s*[:=]?\s*(\w+)$/i.test(tok) || /^(?:cards|timeline|clause|pills|obsidian|stepped|process|statutory)$/i.test(low)) {
          design = resolveListDesign(tok);
        } else if (low.includes("list")) {
          const d = resolveListDesign(low);
          if (d !== 1) design = d;
        } else if (!title || title === "STATUTORY PROVISIONS & EXPLANATION") {
          title = tok.trim();
        }
      }

      return {
        isDeclaration: true,
        isCompleteInline: false,
        pos: pos,
        title: title,
        design: design,
        item: null
      };
    }

    // Shorthand item lines when activeListActor exists in current scene
    if (activeListActor && tokens && tokens.length > 0) {
      const parsed = extractListItemFromTokens(tokens, false);
      if (parsed.text) {
        return {
          isDeclaration: false,
          item: parsed
        };
      }
    }

    return null;
  }

  /**
   * Helper to parse a mind map dot-notation hierarchical code:
   * e.g. "1", "1.1", "1.2", "1.2.1", "2.3.4"
   */
  function parseMindMapNodeCode(str) {
    if (!str) return null;
    const clean = str.trim().replace(/^[\(\[\{]/, "").replace(/[\)\]\}]$/, "").trim();
    if (!/^\d+(?:\.\d+)*$/.test(clean)) return null;
    const parts = clean.split(".").map(p => parseInt(p, 10));
    const level = parts.length;
    const parentCode = level > 1 ? parts.slice(0, -1).join(".") : null;
    const branchIndex = level >= 2 ? (parts[1] - 1) : 0;
    return {
      code: clean,
      parts: parts,
      level: level,
      parentCode: parentCode,
      branchIndex: Math.max(0, branchIndex)
    };
  }

  /**
   * Normalizes mind map line text by wrapping bare codes outside parens in (code)
   * e.g. "1.1 (Text) (time)" -> "(1.1) (Text) (time)"
   * e.g. "shape type (mind) (1) (Text) (time) 1.1 (Text) (time)" -> "(1) (Text) (time) (1.1) (Text) (time)"
   */
  function normalizeMindMapInput(line) {
    if (!line) return "";
    let s = line.trim();
    // Strip shape declaration prefix if present
    s = s.replace(/^shape\s+(?:type\s+)?(?:\(?mind(?:map|_map|\s+map)?\)?)\s*/i, "");

    let result = "";
    let inParen = 0;
    let inBracket = 0;
    let buffer = "";

    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(') inParen++;
      else if (ch === ')') inParen = Math.max(0, inParen - 1);
      else if (ch === '[') inBracket++;
      else if (ch === ']') inBracket = Math.max(0, inBracket - 1);

      if (inParen === 0 && inBracket === 0) {
        buffer += ch;
      } else {
        if (buffer.length > 0) {
          result += buffer.replace(/\b(\d+(?:\.\d+)*)\b/g, "($1)");
          buffer = "";
        }
        result += ch;
      }
    }
    if (buffer.length > 0) {
      result += buffer.replace(/\b(\d+(?:\.\d+)*)\b/g, "($1)");
    }
    return result;
  }

  /**
   * Extracts an array of node objects from tokens for a mind map
   */
  function parseMindMapNodesFromTokens(tokens) {
    const nodes = [];
    let currentNode = null;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i].trim();
      const nodeInfo = parseMindMapNodeCode(tok);
      if (nodeInfo) {
        if (currentNode) nodes.push(currentNode);
        currentNode = {
          code: nodeInfo.code,
          parts: nodeInfo.parts,
          level: nodeInfo.level,
          parentCode: nodeInfo.parentCode,
          branchIndex: nodeInfo.branchIndex,
          text: "",
          delayMs: null,
          dialogue: "",
          pos: null
        };
        continue;
      }

      if (!currentNode) continue;

      // Check dialogue / narration
      const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        currentNode.dialogue = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tok.toLowerCase()) && i + 1 < tokens.length) {
        currentNode.dialogue = tokens[i + 1].trim().replace(/^["']|["']$/g, "");
        i++;
        continue;
      }

      // Check position keyword
      const tLow = tok.toLowerCase();
      if (GRID_POSITIONS[tLow] || tLow.includes("%")) {
        currentNode.pos = tok;
        continue;
      }

      // Check delay keyword or literal "time"
      if (tLow === "time" && currentNode.delayMs === null) {
        currentNode.delayMs = 1000;
        continue;
      }
      const delay = parseItemDelay(tok);
      if (delay !== null && currentNode.delayMs === null) {
        currentNode.delayMs = delay;
        continue;
      }

      // Otherwise text label
      if (!currentNode.text) {
        currentNode.text = tok;
      } else {
        currentNode.text += " " + tok;
      }
    }
    if (currentNode) nodes.push(currentNode);
    return nodes;
  }

  /**
   * Main detection & parser for Mind Map lines:
   * Supports:
   *   shape (mind) (1) (Capital Asset) (1s) (center)
   *   shape (mind) (1.1) (Movable) (1s)
   *   shape type (mind) (1) (Text) (time) 1.1 (Text) (time) 1.2 (Text) (time)
   *   (1.1) (Movable) (1s)
   *   1.1 (Movable) (1s)
   *   shape (mind) [ (1)(Root)(center) (1.1)(Branch)(1s) ... ]
   */
  function parseMindMapLine(line, tokens, activeMindMapActor) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();

    const isExplicitDecl = lower.includes("shape (mind") ||
                           lower.includes("shape type (mind") ||
                           lower.includes("shape (mindmap") ||
                           lower.includes("shape (mind_map") ||
                           lower.startsWith("shape (mind map)") ||
                           lower.startsWith("mindmap") ||
                           lower.startsWith("mind map");

    // 1. Bracket syntax: shape (mind) [ ... ]
    const bracketMatch = line.match(/\[([\s\S]+)\]/);
    if ((isExplicitDecl || activeMindMapActor) && bracketMatch) {
      let pos = "center";
      const outside = line.replace(bracketMatch[0], "");
      for (let k of SORTED_GRID_KEYS) {
        if (outside.toLowerCase().includes(k)) {
          pos = k;
          break;
        }
      }
      const inner = bracketMatch[1];
      const normInner = normalizeMindMapInput(inner);
      const innerTokens = extractBalancedParentheses(normInner);
      const nodes = parseMindMapNodesFromTokens(innerTokens);
      return {
        isDeclaration: true,
        isCompleteInline: true,
        pos: pos,
        nodes: nodes
      };
    }

    // 2. Explicit shape declaration line
    if (isExplicitDecl) {
      const norm = normalizeMindMapInput(line);
      const normTokens = extractBalancedParentheses(norm);
      const nodes = parseMindMapNodesFromTokens(normTokens);

      let pos = "center";
      for (let k of SORTED_GRID_KEYS) {
        if (lower.includes(k)) {
          pos = k;
          break;
        }
      }

      return {
        isDeclaration: true,
        isCompleteInline: nodes.length > 1,
        pos: pos,
        nodes: nodes
      };
    }

    // 3. Shorthand or bare line if activeMindMapActor exists in scene
    if (activeMindMapActor) {
      const norm = normalizeMindMapInput(line);
      const normTokens = extractBalancedParentheses(norm);
      if (normTokens.length > 0) {
        const nodes = parseMindMapNodesFromTokens(normTokens);
        if (nodes.length > 0) {
          return {
            isDeclaration: false,
            nodes: nodes
          };
        }
      }
    }

    return null;
  }

  /**
   * Computes sequential relative timeline for mind map nodes:
   * "each time is from the previous list item not from the beginning"
   * Next node only appears after previous node's voice dialogue completes!
   */
  function computeMindMapTimeline(actor) {
    if (!actor || !actor.isMindMap) return;
    const nodes = actor.nodes || [];
    if (nodes.length === 0) {
      actor.totalTimelineMs = 2000;
      return;
    }

    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 350;
    let runningTimeMs = baseOffsetMs + (actor.startMs !== undefined ? 150 : 350);

    nodes.forEach((node, idx) => {
      node.startMs = runningTimeMs;
      const words = node.dialogue ? node.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const delay = (node.delayMs !== null && node.delayMs !== undefined) ? node.delayMs : (idx === 0 ? 500 : 600);
      const activeSpan = Math.max(speechMs, delay, 1200);
      node.endMs = node.startMs + activeSpan;
      runningTimeMs = node.endMs + 350; // next branch enters only after previous branch's voice completes!
    });

    actor.totalTimelineMs = runningTimeMs;
  }

  /**
   * Parses a Para layout declaration or paragraph item line:
   *   layout (para) (Heading Title) (dialogue: "...")
   *   layout (para) (Heading Title) [ (Para 1) (dialogue: "...") (Para 2) (dialogue: "...") ]
   *   (Paragraph text...) (dialogue: "...")   [when activeParaActor is present]
   *   (text) (Paragraph text...) (dialogue: "...")
   */
  function parseParaLine(line, tokens, activeParaActor) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();

    const isParaDecl = /^\s*layout\s*\(\s*para(?:graph)?\s*\)/i.test(line) ||
                       /^\s*shape\s*\(\s*para(?:graph)?\s*\)/i.test(line) ||
                       /^\s*para(?:graph)?\s*\(/i.test(line);

    if (isParaDecl) {
      let heading = "STATUTORY EXPLANATION";
      let headingDialogue = "";
      const paragraphs = [];

      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const outTokens = extractBalancedParentheses(outside);

      for (let i = 0; i < outTokens.length; i++) {
        const tok = outTokens[i].trim();
        const tLow = tok.toLowerCase();
        if (tLow === "para" || tLow === "paragraph" || tLow === "layout") continue;
        const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dMatch) {
          headingDialogue = dMatch[1].trim();
          continue;
        }
        if (/^(?:dialogue|narration|speech)$/i.test(tLow) && i + 1 < outTokens.length) {
          headingDialogue = outTokens[i + 1].trim().replace(/^["']|["']$/g, "");
          i++;
          continue;
        }
        if (heading === "STATUTORY EXPLANATION" && tok) {
          heading = tok;
        } else if (!bracketMatch && tok) {
          paragraphs.push({ text: tok, dialogue: "" });
        }
      }
      if (!bracketMatch && paragraphs.length > 0 && headingDialogue) {
        paragraphs.forEach(p => { if (!p.dialogue) p.dialogue = headingDialogue; });
      }

      if (bracketMatch) {
        const innerTokens = extractBalancedParentheses(bracketMatch[1]);
        let curPara = null;
        for (let i = 0; i < innerTokens.length; i++) {
          const tok = innerTokens[i].trim();
          const tLow = tok.toLowerCase();
          if (tLow === "text" || tLow === "para" || tLow === "paragraph") continue;
          const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
          if (dMatch) {
            if (curPara) curPara.dialogue = dMatch[1].trim();
            continue;
          }
          if (/^(?:dialogue|narration|speech)$/i.test(tLow) && i + 1 < innerTokens.length) {
            if (curPara) curPara.dialogue = innerTokens[i + 1].trim().replace(/^["']|["']$/g, "");
            i++;
            continue;
          }
          if (curPara) paragraphs.push(curPara);
          curPara = { text: tok, dialogue: "" };
        }
        if (curPara) paragraphs.push(curPara);
      }

      return {
        isDeclaration: true,
        heading: heading,
        headingDialogue: headingDialogue,
        paragraphs: paragraphs
      };
    }

    if (activeParaActor && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const lineTokens = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      let paraText = "";
      let paraDialogue = "";

      if (lineTokens.length > 0) {
        for (let i = 0; i < lineTokens.length; i++) {
          const tok = lineTokens[i].trim();
          const tLow = tok.toLowerCase();
          if (tLow === "text" || tLow === "para" || tLow === "paragraph") continue;
          const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
          if (dMatch) {
            paraDialogue = dMatch[1].trim();
            continue;
          }
          if (/^(?:dialogue|narration|speech)$/i.test(tLow) && i + 1 < lineTokens.length) {
            paraDialogue = lineTokens[i + 1].trim().replace(/^["']|["']$/g, "");
            i++;
            continue;
          }
          paraText = paraText ? (paraText + " " + tok) : tok;
        }
      } else if (line.trim()) {
        paraText = line.trim();
      }

      if (paraText) {
        return {
          isDeclaration: false,
          paragraph: { text: paraText, dialogue: paraDialogue }
        };
      }
    }

    return null;
  }

  /**
   * Computes sequential dialogue-synced timeline for Para layout
   */
  function computeParaTimeline(actor) {
    if (!actor || !actor.isPara) return;
    const paragraphs = actor.paragraphs || [];
    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 250;
    let runningTimeMs = baseOffsetMs;

    if (actor.headingDialogue) {
      actor.headingStartMs = runningTimeMs;
      const hWords = actor.headingDialogue.trim().split(/\s+/).filter(Boolean).length;
      const hSpeechMs = Math.max(2600, Math.ceil(hWords * 400) + 800);
      actor.headingEndMs = actor.headingStartMs + hSpeechMs;
      runningTimeMs = actor.headingEndMs + 350;
    } else {
      actor.headingStartMs = runningTimeMs;
      runningTimeMs += 400;
    }

    paragraphs.forEach((p) => {
      p.startMs = runningTimeMs;
      const words = p.dialogue ? p.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const activeSpan = Math.max(speechMs, 1800);
      p.endMs = p.startMs + activeSpan;
      runningTimeMs = p.endMs + 350;
    });

    actor.totalTimelineMs = runningTimeMs;
  }

  /**
   * Shared helper: separates (dialogue: "...") / (dialogue) ("...") from content tokens.
   */
  function extractDialogueAndCleanTokens(rawTokens) {
    let dialogue = "";
    const clean = [];
    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i].trim();
      const tLow = tok.toLowerCase();
      const dMatch = tok.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
      if (dMatch) {
        dialogue = dMatch[1].trim();
        continue;
      }
      if (/^(?:dialogue|narration|speech)$/i.test(tLow) && i + 1 < rawTokens.length) {
        dialogue = rawTokens[i + 1].trim().replace(/^["']|["']$/g, "");
        i++;
        continue;
      }
      if (tok) clean.push(tok);
    }
    return { dialogue, clean };
  }

  /**
   * Shared timeline builder for sequential layouts (compare, timeline, proviso, table, case).
   */
  function computeSequentialLayoutTimeline(actor, itemsProp = "items") {
    if (!actor) return;
    const list = actor[itemsProp] || [];
    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 250;
    let runningTimeMs = baseOffsetMs;

    if (actor.headingDialogue) {
      actor.headingStartMs = runningTimeMs;
      const hWords = actor.headingDialogue.trim().split(/\s+/).filter(Boolean).length;
      const hSpeechMs = Math.max(2600, Math.ceil(hWords * 400) + 800);
      actor.headingEndMs = actor.headingStartMs + hSpeechMs;
      runningTimeMs = actor.headingEndMs + 350;
    } else {
      actor.headingStartMs = runningTimeMs;
      runningTimeMs += 400;
    }

    list.forEach((it) => {
      it.startMs = runningTimeMs;
      const words = it.dialogue ? it.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const activeSpan = Math.max(speechMs, 1800);
      it.endMs = it.startMs + activeSpan;
      runningTimeMs = it.endMs + 350;
    });

    actor.totalTimelineMs = runningTimeMs;
  }

  function parseCompareLine(line, tokens, activeCompare) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*compare(?:ison)?\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|compare|comparison)$/i.test(t));
      let leftCol = filtered[1] || "Option A";
      let rightCol = filtered[2] || "Option B";
      if (filtered[1] && filtered[1].includes("|") && !filtered[2]) {
        const parts = filtered[1].split("|").map(s => s.trim());
        leftCol = parts[0] || leftCol;
        rightCol = parts[1] || rightCol;
      }
      const inlineItems = [];
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 3) inlineItems.push({ basis: parts[0], left: parts[1], right: parts.slice(2).join(" "), dialogue });
          else if (parts.length === 2) inlineItems.push({ basis: "", left: parts[0], right: parts[1], dialogue });
          else if (parts.length === 1) inlineItems.push({ basis: "", left: parts[0], right: "", dialogue });
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "COMPARISON",
        leftCol,
        rightCol,
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeCompare && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length >= 2) {
        if (clean.length >= 3) {
          return { isDeclaration: false, row: { basis: clean[0], left: clean[1], right: clean.slice(2).join(" "), dialogue } };
        }
        return { isDeclaration: false, row: { basis: "", left: clean[0], right: clean[1], dialogue } };
      }
    }
    return null;
  }

  function parseTimelineLayoutLine(line, tokens, activeTimeline) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*timeline\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|timeline)$/i.test(t));
      const inlineItems = [];
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 2) inlineItems.push({ dateLabel: parts[0], text: parts.slice(1).join(" "), dialogue });
          else if (parts.length === 1) inlineItems.push({ dateLabel: "STEP", text: parts[0], dialogue });
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "STATUTORY TIMELINE",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeTimeline && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length >= 2) {
        return { isDeclaration: false, milestone: { dateLabel: clean[0], text: clean.slice(1).join(" "), dialogue } };
      } else if (clean.length === 1) {
        return { isDeclaration: false, milestone: { dateLabel: "STEP", text: clean[0], dialogue } };
      }
    }
    return null;
  }

  function parseProvisoLine(line, tokens, activeProviso) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*proviso\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|proviso)$/i.test(t));
      const inlineItems = [];
      filtered.slice(1).forEach((t, idx) => {
        const tl = t.toLowerCase();
        const kind = (idx === 0 && !/^(?:provided|proviso|exception|explanation)/i.test(tl))
          ? "rule"
          : (/^(?:exception|exclusion|notwithstanding)/i.test(tl) ? "exception" : (/^(?:explanation|note)/i.test(tl) ? "explanation" : "proviso"));
        inlineItems.push({ kind, text: t, dialogue });
      });
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          const kindRaw = (parts[0] || "").toLowerCase();
          if (parts.length >= 2 && /^(?:rule|proviso|exception|explanation)$/i.test(kindRaw)) {
            inlineItems.push({ kind: kindRaw, text: parts.slice(1).join(" "), dialogue });
          } else {
            inlineItems.push({ kind: inlineItems.length === 0 ? "rule" : "proviso", text: tok.trim(), dialogue });
          }
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "PROVISION, PROVISO & EXCEPTIONS",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeProviso && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length === 0) return null;

      let kind = "rule";
      let text = clean.join(" ");
      const firstLow = clean[0].toLowerCase();
      if (/^(?:rule|main|provision|general|section)$/i.test(firstLow) && clean.length >= 2) {
        kind = "rule";
        text = clean.slice(1).join(" ");
      } else if (/^(?:proviso|provided|condition)$/i.test(firstLow) && clean.length >= 2) {
        kind = "proviso";
        text = clean.slice(1).join(" ");
      } else if (/^(?:exception|exclusion|override|non-obstante|notwithstanding)$/i.test(firstLow) && clean.length >= 2) {
        kind = "exception";
        text = clean.slice(1).join(" ");
      } else if (/^(?:explanation|clarification|note|deeming)$/i.test(firstLow) && clean.length >= 2) {
        kind = "explanation";
        text = clean.slice(1).join(" ");
      }
      return { isDeclaration: false, item: { kind, text, dialogue } };
    }
    return null;
  }

  function parseTableLine(line, tokens, activeTable) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*table\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|table)$/i.test(t));
      let columns = [];
      const inlineItems = [];
      if (filtered[1] && filtered[1].includes("|")) {
        columns = filtered[1].split("|").map(c => c.trim()).filter(Boolean);
        if (bracketMatch) {
          extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
            const cells = tok.split("|").map(c => c.trim()).filter(Boolean);
            if (cells.length >= 1) inlineItems.push({ cells, dialogue });
          });
        }
      } else {
        columns = bracketMatch
          ? extractBalancedParentheses(bracketMatch[1]).map(c => c.trim()).filter(Boolean)
          : filtered.slice(1);
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "STATUTORY RATE & THRESHOLD TABLE",
        columns: columns.length >= 2 ? columns : ["Particulars", "Rate / Rule"],
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeTable && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      let cells = (rawClean.length === 1 && rawClean[0].includes("|"))
        ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean)
        : rawClean;
      const colCount = (activeTable.columns && activeTable.columns.length) || 2;
      if (cells.length > colCount && colCount === 2) {
        cells = [cells[0] + " — " + cells[1], cells.slice(2).join(" — ")];
      }
      if (cells.length >= 1) {
        return { isDeclaration: false, row: { cells, dialogue } };
      }
    }
    return null;
  }

  function parseCaseLine(line, tokens, activeCase) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*case(?:\s*law)?\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|case|case\s*law)$/i.test(t));
      const inlineItems = [];
      filtered.slice(1).forEach((t, idx) => {
        const tl = t.toLowerCase();
        let stage = idx === 0 ? "facts" : (idx === filtered.length - 2 ? "held" : "provision");
        if (/^(?:held|ruling|decision)/i.test(tl)) stage = "held";
        else if (/^(?:issue|question)/i.test(tl)) stage = "issue";
        else if (/^(?:facts?|scenario)/i.test(tl)) stage = "facts";
        inlineItems.push({ stage, text: t, dialogue });
      });
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          const stage = (parts[0] || "").toLowerCase();
          if (parts.length >= 2 && /^(?:facts|issue|provision|held)$/i.test(stage)) {
            inlineItems.push({ stage, text: parts.slice(1).join(" "), dialogue });
          } else {
            inlineItems.push({ stage: "facts", text: tok.trim(), dialogue });
          }
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "CASE STUDY & JUDICIAL RULING",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeCase && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length === 0) return null;

      let stage = "facts";
      let text = clean.join(" ");
      const firstLow = clean[0].toLowerCase();
      if (/^(?:facts?|scenario|background)$/i.test(firstLow) && clean.length >= 2) {
        stage = "facts";
        text = clean.slice(1).join(" ");
      } else if (/^(?:issue|question|dispute)$/i.test(firstLow) && clean.length >= 2) {
        stage = "issue";
        text = clean.slice(1).join(" ");
      } else if (/^(?:provision|law|section|statute|application)$/i.test(firstLow) && clean.length >= 2) {
        stage = "provision";
        text = clean.slice(1).join(" ");
      } else if (/^(?:held|ruling|decision|conclusion|ratio|judgment)$/i.test(firstLow) && clean.length >= 2) {
        stage = "held";
        text = clean.slice(1).join(" ");
      }
      return { isDeclaration: false, item: { stage, text, dialogue } };
    }
    return null;
  }

  /**
   * 6) Flow Layout Parser (Decision / Process Flowchart)
   *    layout (flow) (Heading) (dialogue: "...")
   *    (step|yes|no|end) (Text...) (dialogue: "...")
   */
  function parseFlowLine(line, tokens, activeFlow) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*flow(?:chart)?\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|flow|flowchart)$/i.test(t));
      const inlineItems = [];
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          const kind = (parts[0] || "").toLowerCase();
          if (parts.length >= 2 && /^(?:step|yes|no|end)$/i.test(kind)) {
            inlineItems.push({ kind, text: parts.slice(1).join(" "), dialogue });
          } else {
            inlineItems.push({ kind: "step", text: tok.trim(), dialogue });
          }
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "PROCESS & DECISION FLOW",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeFlow && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length === 0) return null;

      let kind = "step";
      let text = clean.join(" ");
      const firstLow = clean[0].toLowerCase();
      if (/^(?:step|decision|check|start|next)$/i.test(firstLow) && clean.length >= 2) {
        kind = "step";
        text = clean.slice(1).join(" ");
      } else if (/^(?:yes|if\s*yes|true|satisfied)$/i.test(firstLow) && clean.length >= 2) {
        kind = "yes";
        text = clean.slice(1).join(" ");
      } else if (/^(?:no|if\s*no|false|not\s*met|else)$/i.test(firstLow) && clean.length >= 2) {
        kind = "no";
        text = clean.slice(1).join(" ");
      } else if (/^(?:end|result|outcome|final)$/i.test(firstLow) && clean.length >= 2) {
        kind = "end";
        text = clean.slice(1).join(" ");
      }
      return { isDeclaration: false, item: { kind, text, dialogue } };
    }
    return null;
  }

  /**
   * 7) Formula Layout Parser (Statutory Formula / Least-of-3 Card)
   *    layout (formula) (Heading) (Formula Expression) (dialogue: "...")
   *    (Variable / Option) (Rule / Explanation) (dialogue: "...")
   */
  function parseFormulaLayoutLine(line, tokens, activeFormula) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*formula\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|formula)$/i.test(t));
      const inlineItems = [];
      filtered.slice(2).forEach(t => inlineItems.push({ label: "NOTE", text: t, dialogue }));
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 2) inlineItems.push({ label: parts[0], text: parts.slice(1).join(" "), dialogue });
          else if (parts.length === 1) inlineItems.push({ label: "COMPONENT", text: parts[0], dialogue });
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "STATUTORY FORMULA",
        formulaText: filtered[1] || filtered[0] || "Formula",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeFormula && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length >= 2) {
        return { isDeclaration: false, item: { label: clean[0], text: clean.slice(1).join(" "), dialogue } };
      } else if (clean.length === 1) {
        return { isDeclaration: false, item: { label: "COMPONENT", text: clean[0], dialogue } };
      }
    }
    return null;
  }

  /**
   * 8) Trap / Amendment Layout Parser
   *    layout (trap) (Heading) (dialogue: "...")
   *    (trap|amendment|tip) (Text...) (dialogue: "...")
   */
  function parseTrapLine(line, tokens, activeTrap) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*(?:trap|alert|amendment)\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|trap|alert|amendment)$/i.test(t));
      const inlineItems = [];
      filtered.slice(1).forEach((t, idx) => {
        const kind = idx === 0 ? "trap" : "tip";
        inlineItems.push({ kind, text: t, dialogue });
      });
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          const kind = (parts[0] || "").toLowerCase();
          if (parts.length >= 2 && /^(?:trap|amendment|tip)$/i.test(kind)) {
            inlineItems.push({ kind, text: parts.slice(1).join(" "), dialogue });
          } else {
            inlineItems.push({ kind: inlineItems.length === 0 ? "trap" : "tip", text: tok.trim(), dialogue });
          }
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "EXAM TRAPS & AMENDMENTS",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeTrap && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean: rawClean } = extractDialogueAndCleanTokens(raw);
      const clean = (rawClean.length === 1 && rawClean[0].includes("|")) ? rawClean[0].split("|").map(s => s.trim()).filter(Boolean) : rawClean;
      if (clean.length === 0) return null;

      let kind = "trap";
      let text = clean.join(" ");
      const firstLow = clean[0].toLowerCase();
      if (/^(?:trap|warning|mistake|pitfall|alert)$/i.test(firstLow) && clean.length >= 2) {
        kind = "trap";
        text = clean.slice(1).join(" ");
      } else if (/^(?:amendment|new|update|finance\s*act)$/i.test(firstLow) && clean.length >= 2) {
        kind = "amendment";
        text = clean.slice(1).join(" ");
      } else if (/^(?:tip|correct|rule|solution|note)$/i.test(firstLow) && clean.length >= 2) {
        kind = "tip";
        text = clean.slice(1).join(" ");
      }
      return { isDeclaration: false, item: { kind, text, dialogue } };
    }
    return null;
  }

  /**
   * 9) Bento Revision Grid Layout Parser
   *    layout (bento) (Heading) (dialogue: "...")
   *    (Tile Title) (Tile Content...) (dialogue: "...")
   */
  function parseBentoLine(line, tokens, activeBento) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*(?:layout|shape)\s*\(\s*(?:bento|summary|grid)\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|shape|bento|summary|grid)$/i.test(t));
      const inlineItems = [];
      if (bracketMatch) {
        extractBalancedParentheses(bracketMatch[1]).forEach(tok => {
          const parts = tok.split("|").map(s => s.trim()).filter(Boolean);
          if (parts.length >= 2) inlineItems.push({ label: parts[0], text: parts.slice(1).join(" "), dialogue });
          else if (parts.length === 1) inlineItems.push({ label: "KEY POINT", text: parts[0], dialogue });
        });
      }
      return {
        isDeclaration: true,
        heading: filtered[0] || "AT-A-GLANCE REVISION GRID",
        headingDialogue: dialogue,
        inlineItems
      };
    }

    if (activeBento && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean } = extractDialogueAndCleanTokens(raw);
      if (clean.length >= 2) {
        return { isDeclaration: false, item: { label: clean[0], text: clean.slice(1).join(" "), dialogue } };
      } else if (clean.length === 1) {
        if (clean[0].includes("|")) {
          const parts = clean[0].split("|").map(s => s.trim()).filter(Boolean);
          return { isDeclaration: false, item: { label: parts[0] || "KEY POINT", text: parts.slice(1).join(" "), dialogue } };
        }
        return { isDeclaration: false, item: { label: "KEY POINT", text: clean[0], dialogue } };
      }
    }
    return null;
  }

  /**
   * 10) Proforma Computation Layout Parser (Symbolic XXX Statement)
   *     layout (computation) (Heading) (dialogue: "...")
   *     (+|-|x|÷|=) (Particulars) (XXX or placeholder) (dialogue: "...")
   */
  function parseComputationLayoutLine(line, tokens, activeComp) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();
    const isDecl = /^\s*layout\s*\(\s*computation\s*\)/i.test(line);

    if (isDecl) {
      const bracketMatch = line.match(/\[([\s\S]+)\]/);
      const outside = bracketMatch ? line.replace(bracketMatch[0], "") : line;
      const { dialogue, clean } = extractDialogueAndCleanTokens(extractBalancedParentheses(outside));
      const filtered = clean.filter(t => !/^(?:layout|computation)$/i.test(t));
      const cols = bracketMatch
        ? extractBalancedParentheses(bracketMatch[1]).map(c => c.trim()).filter(Boolean)
        : [];
      return {
        isDeclaration: true,
        heading: filtered[0] || "PROFORMA COMPUTATION",
        leftCol: cols[0] || "PARTICULARS",
        rightCol: cols[1] || "AMOUNT (₹)",
        headingDialogue: dialogue
      };
    }

    if (activeComp && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      const raw = (tokens && tokens.length > 0) ? tokens : extractBalancedParentheses(line);
      const { dialogue, clean } = extractDialogueAndCleanTokens(raw);
      if (clean.length === 0) return null;

      let op = "+";
      let label = "";
      let amount = "XXX";
      const firstLow = clean[0].toLowerCase().trim();
      if (/^(?:\+|\-|−|×|x|\*|÷|\/|=|add|less|total|subtotal)$/i.test(firstLow)) {
        if (firstLow === "add") op = "+";
        else if (firstLow === "less" || firstLow === "−") op = "-";
        else if (firstLow === "x" || firstLow === "*") op = "×";
        else if (firstLow === "/") op = "÷";
        else if (firstLow === "total" || firstLow === "subtotal") op = "=";
        else op = firstLow;
        label = clean[1] || "";
        amount = clean[2] || "XXX";
      } else {
        label = clean[0];
        amount = clean[1] || "XXX";
      }
      if (!label) return null;
      return { isDeclaration: false, item: { op, label, amount, dialogue } };
    }
    return null;
  }


  // ============================================================================
  // NEW CA-SPECIFIC LAYOUT PARSERS (threshold, least_of, journey, matrix, amendment, waterfall)
  // ============================================================================
  function parseThresholdLine(line, tokens, activeThreshold) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*threshold\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "STATUTORY THRESHOLD & SAFE HARBOR";
      return { isDeclaration: true, heading, headingDialogue };
    }
    if (activeThreshold && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      let kind = "safe", limitLabel = "", text = "";
      const k0 = parts[0].toLowerCase();
      if (["safe", "limit", "warn", "trigger", "breach", "info"].includes(k0) && parts.length >= 2) {
        kind = k0 === "warn" ? "limit" : (k0 === "breach" ? "trigger" : k0);
        limitLabel = parts.length >= 3 ? parts[1] : parts[0].toUpperCase();
        text = parts.length >= 3 ? parts.slice(2).join(" — ") : parts[1];
      } else if (parts.length >= 2) {
        const idx = activeThreshold.items.length;
        kind = idx === 0 ? "safe" : (idx === 1 ? "limit" : "trigger");
        limitLabel = parts[0];
        text = parts.slice(1).join(" — ");
      } else {
        limitLabel = `ZONE ${activeThreshold.items.length + 1}`;
        text = parts[0];
      }
      return { isDeclaration: false, item: { kind, limitLabel, text, dialogue } };
    }
    return null;
  }

  function parseLeastOfLine(line, tokens, activeLeast) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*(?:least_of|leastof|picker)\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "STATUTORY COMPARISON RULE";
      const ruleMode = (cleanTokens[1] || "WHICHEVER IS LOWER").toUpperCase();
      return { isDeclaration: true, heading, ruleMode, headingDialogue };
    }
    if (activeLeast && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      const label = parts.length >= 2 ? parts[0] : `Option ${activeLeast.items.length + 1}`;
      const text = parts.length >= 2 ? parts.slice(1).join(" — ") : parts[0];
      return { isDeclaration: false, item: { label, text, dialogue } };
    }
    return null;
  }

  function parseJourneyLine(line, tokens, activeJourney) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*journey\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "TRANSACTION & PARTY FLOW";
      return { isDeclaration: true, heading, headingDialogue };
    }
    if (activeJourney && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      let party = parts[0], icon = "building", roleText = "", arrowLabel = "";
      if (parts.length >= 4) {
        party = parts[0]; icon = parts[1].toLowerCase(); roleText = parts[2]; arrowLabel = parts[3];
      } else if (parts.length === 3) {
        party = parts[0]; roleText = parts[1]; arrowLabel = parts[2];
      } else if (parts.length === 2) {
        party = parts[0]; roleText = parts[1];
      } else {
        party = `Party ${activeJourney.items.length + 1}`; roleText = parts[0];
      }
      if (arrowLabel.toUpperCase() === "END" || arrowLabel === "-") arrowLabel = "";
      return { isDeclaration: false, item: { party, icon, text: roleText, arrowLabel, dialogue } };
    }
    return null;
  }

  function parseMatrixLine(line, tokens, activeMatrix) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*matrix\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "2x2 STATUTORY CLASSIFICATION";
      const colSpec = (cleanTokens[1] || "Category A | Category B").split("|").map(s => s.trim());
      const rowSpec = (cleanTokens[2] || "Condition 1 | Condition 2").split("|").map(s => s.trim());
      return {
        isDeclaration: true,
        heading,
        colHeaders: [colSpec[0] || "Category A", colSpec[1] || "Category B"],
        rowHeaders: [rowSpec[0] || "Condition 1", rowSpec[1] || "Condition 2"],
        headingDialogue
      };
    }
    if (activeMatrix && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      const badge = parts.length >= 2 ? parts[0].toUpperCase() : `QUADRANT ${activeMatrix.items.length + 1}`;
      const text = parts.length >= 2 ? parts.slice(1).join(" — ") : parts[0];
      return { isDeclaration: false, item: { badge, text, dialogue } };
    }
    return null;
  }

  function parseAmendmentLine(line, tokens, activeAmend) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*amendment\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "FINANCE ACT AMENDMENT DIFF";
      const oldTitle = cleanTokens[1] || "PRE-AMENDMENT (OLD LAW)";
      const newTitle = cleanTokens[2] || "AMENDED LAW (APPLICABLE)";
      return { isDeclaration: true, heading, oldTitle, newTitle, headingDialogue };
    }
    if (activeAmend && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      let basis = "", oldLaw = "", newLaw = "";
      if (parts.length >= 3) {
        basis = parts[0]; oldLaw = parts[1]; newLaw = parts[2];
      } else if (parts.length === 2) {
        oldLaw = parts[0]; newLaw = parts[1];
      } else {
        newLaw = parts[0];
      }
      return { isDeclaration: false, item: { basis, oldLaw, newLaw, dialogue } };
    }
    return null;
  }

  function parseWaterfallLine(line, tokens, activeWf) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    const declMatch = trimmed.match(/^layout\s*\(\s*waterfall\s*\)/i);
    if (declMatch) {
      let headingDialogue = "";
      const cleanTokens = [];
      for (const tk of tokens.slice(1)) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { headingDialogue = dm[1].trim(); continue; }
        cleanTokens.push(tk.trim());
      }
      const heading = cleanTokens[0] || "PRIORITY & SET-OFF CASCADE";
      return { isDeclaration: true, heading, headingDialogue };
    }
    if (activeWf && !lower.startsWith("shape ") && !lower.startsWith("shape(") && !lower.startsWith("layout ") && !lower.startsWith("layout(")) {
      let dialogue = "";
      const parts = [];
      for (const tk of tokens) {
        const dm = tk.match(/^dialogue\s*:\s*["']?([\s\S]+?)["']?$/i);
        if (dm) { dialogue = dm[1].trim(); continue; }
        parts.push(tk.trim());
      }
      if (parts.length === 0) return null;
      let kind = "step", label = "", text = "";
      const k0 = parts[0].toLowerCase();
      if (["start", "step", "add", "deduct", "block", "net", "end"].includes(k0) && parts.length >= 2) {
        kind = k0 === "end" ? "net" : k0;
        label = parts.length >= 3 ? parts[1] : parts[0].toUpperCase();
        text = parts.length >= 3 ? parts.slice(2).join(" — ") : parts[1];
      } else if (parts.length >= 2) {
        kind = activeWf.items.length === 0 ? "start" : "step";
        label = parts[0];
        text = parts.slice(1).join(" — ");
      } else {
        label = `Step ${activeWf.items.length + 1}`;
        text = parts[0];
      }
      return { isDeclaration: false, item: { kind, label, text, dialogue } };
    }
    return null;
  }

  /**
   * Pixel-accurate word wrapping for text lines within mind map cards
   */
  function wrapMindMapText(ctx, text, maxW, font) {
    if (!text) return [""];
    if (ctx && font) {
      ctx.save();
      ctx.font = font;
    }
    const words = String(text).trim().split(/\s+/);
    const lines = [];
    let curLine = "";

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const test = curLine ? (curLine + " " + w) : w;
      const testW = (ctx && ctx.measureText) ? ctx.measureText(test).width : (test.length * 7.5);
      if (testW <= maxW) {
        curLine = test;
      } else {
        if (curLine) {
          lines.push(curLine);
          curLine = w;
        } else {
          lines.push(w);
          curLine = "";
        }
      }
    }
    if (curLine) lines.push(curLine);
    if (ctx && font) ctx.restore();
    return lines.length > 0 ? lines : [text];
  }

  /**
   * Collision-free hierarchical tree layout algorithm:
   * Computes (x, y) coordinates for all nodes using recursive subtree bounding heights.
   * Root cards and branch cards are dynamically auto-sized to fit long multi-line statutory text.
   */
  function layoutMindMapNodes(actor, canvasW, canvasH, ctx) {
    canvasW = canvasW || 1280;
    canvasH = canvasH || 720;
    const nodes = actor.nodes || [];
    if (nodes.length === 0) return;

    const nodeMap = {};
    nodes.forEach(n => {
      nodeMap[n.code] = n;
      n.children = [];
    });

    const roots = [];
    nodes.forEach(n => {
      if (n.parentCode && nodeMap[n.parentCode]) {
        nodeMap[n.parentCode].children.push(n);
      } else {
        roots.push(n);
      }
    });

    let maxLevel = 1;
    nodes.forEach(n => {
      if (n.level > maxLevel) maxLevel = n.level;
    });

    const colSpacing = maxLevel <= 1 ? 0 : Math.min(380, Math.floor((canvasW - 280) / (maxLevel - 1)));
    const totalTreeW = (maxLevel - 1) * colSpacing;
    const startX = Math.round((canvasW - totalTreeW) / 2);

    // Compute node dimensions with multi-line text wrapping & boosted font sizes
    const baseW = maxLevel <= 2 ? 300 : (maxLevel === 3 ? 275 : 242);

    nodes.forEach(n => {
      n.w = n.level === 1 ? (baseW + 20) : (n.level === 2 ? baseW : (baseW - 10));
      const font = n.level === 1 ? "700 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" :
                   (n.level === 2 ? "600 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" :
                                    "600 13.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif");
      const maxTextW = n.w - 26;

      // Wrap text into multiple lines
      n.lines = wrapMindMapText(ctx, n.text, maxTextW, font);
      const lineCount = Math.max(1, n.lines.length);
      const lineHeight = n.level === 1 ? 22 : (n.level === 2 ? 19.5 : 17.5);
      const baseH = n.level === 1 ? 54 : (n.level === 2 ? 48 : 42);

      // Expand card height dynamically to fit all text lines without truncation
      n.h = baseH + (lineCount - 1) * lineHeight;
    });

    const rowGap = 14;
    function computeSubtreeHeight(node) {
      if (!node.children || node.children.length === 0) {
        node.subtreeH = node.h + rowGap;
        return node.subtreeH;
      }
      let total = 0;
      node.children.forEach(c => {
        total += computeSubtreeHeight(c);
      });
      node.subtreeH = Math.max(node.h + rowGap, total);
      return node.subtreeH;
    }

    let totalForestH = 0;
    roots.forEach(r => {
      totalForestH += computeSubtreeHeight(r);
    });

    // Vertical scaling if forest exceeds canvas bounds
    const maxUsableH = canvasH - 120;
    const scaleY = totalForestH > maxUsableH ? (maxUsableH / totalForestH) : 1.0;

    const startY = (canvasH - (totalForestH * scaleY)) / 2;
    let curForestY = startY;

    function positionSubtree(node, bandTop, bandH) {
      node.x = startX + (node.level - 1) * colSpacing;
      if (!node.children || node.children.length === 0) {
        node.y = bandTop + bandH / 2;
        return;
      }
      let cCursor = bandTop;
      node.children.forEach(c => {
        const scaledH = c.subtreeH * scaleY;
        positionSubtree(c, cCursor, scaledH);
        cCursor += scaledH;
      });
      const firstC = node.children[0];
      const lastC = node.children[node.children.length - 1];
      node.y = (firstC.y + lastC.y) / 2;
    }

    roots.forEach(r => {
      const scaledRootH = r.subtreeH * scaleY;
      positionSubtree(r, curForestY, scaledRootH);
      curForestY += scaledRootH;
    });
  }

  /**
   * Detection & Extraction for Calculation (single) / Formula lines:
   * e.g. shape (calculation (single)) [ ( (Asset)(10,00,000) / (Liability)(5,00,000) ) ^ (Time)(2) = (Solvency Ratio)(4) ] (center)
   * e.g. calculation (single) [ ( (Asset) / (Liability) ) ^ (Time) ]
   */
  function parseCalculationSingleLine(line) {
    if (!line) return null;
    const lower = line.toLowerCase().trim();

    const isSingleCalc = lower.includes("calculation (single)") ||
                         lower.includes("calculation_single") ||
                         lower.includes("calc_single") ||
                         lower.includes("calc (single)") ||
                         lower.includes("shape (formula)") ||
                         lower.includes("shape (equation)") ||
                         lower.startsWith("formula") ||
                         lower.startsWith("equation");

    if (!isSingleCalc) return null;

    let formulaExpr = "";
    let pos = "center";

    // 1. Match bracket expression [ ... ]
    const bracketMatch = line.match(/\[([\s\S]+)\]/);
    if (bracketMatch) {
      formulaExpr = bracketMatch[1].trim();
      const outside = line.replace(bracketMatch[0], "");
      for (let k of SORTED_GRID_KEYS) {
        if (outside.toLowerCase().includes(k)) {
          pos = k;
          break;
        }
      }
    } else {
      // 2. Match parenthesis expression following keyword
      const idx = lower.indexOf("single");
      const startSearch = idx !== -1 ? (idx + 6) : 0;
      const rest = line.substring(startSearch);
      const openParen = rest.indexOf("(");
      if (openParen !== -1) {
        let depth = 0;
        let start = -1;
        let end = -1;
        for (let j = openParen; j < rest.length; j++) {
          if (rest[j] === '(') {
            if (depth === 0) start = j + 1;
            depth++;
          } else if (rest[j] === ')') {
            depth--;
            if (depth === 0) {
              end = j;
              break;
            }
          }
        }
        if (start !== -1 && end !== -1) {
          formulaExpr = rest.substring(start, end).trim();
          const outside = rest.substring(end + 1);
          for (let k of SORTED_GRID_KEYS) {
            if (outside.toLowerCase().includes(k)) {
              pos = k;
              break;
            }
          }
        }
      }
    }

    if (!formulaExpr) return null;
    return { formulaExpr, pos };
  }

  /**
   * Tokenizer for Formula Expressions:
   * Extracts terms (text)(amount)(time) and math operators /, ^, *, +, -, =, (, )
   */
  function tokenizeFormula(expr) {
    let s = expr.trim();
    if (s.startsWith("[") && s.endsWith("]")) {
      s = s.slice(1, -1).trim();
    }

    const tokens = [];
    let i = 0;
    const n = s.length;

    while (i < n) {
      const ch = s[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (ch === '/' || ch === '^' || ch === '*' || ch === '×' || ch === '+' || ch === '-' || ch === '−' || ch === '=') {
        tokens.push({ type: 'op', value: ch === '×' ? '*' : (ch === '−' ? '-' : ch) });
        i++;
        continue;
      }

      if (ch === '[' || ch === ']' || ch === '{' || ch === '}') {
        tokens.push({ type: 'paren', value: (ch === '[' || ch === '{') ? '(' : ')' });
        i++;
        continue;
      }

      if (ch === '(') {
        let depth = 1;
        let j = i + 1;
        while (j < n && depth > 0) {
          if (s[j] === '(') depth++;
          else if (s[j] === ')') depth--;
          j++;
        }
        const inside = s.substring(i + 1, j - 1).trim();

        // If inside contains nested parentheses, it is a subexpression grouping! e.g. ( (A) / (B) )
        if (inside.includes('(')) {
          tokens.push({ type: 'paren', value: '(' });
          i++;
          continue;
        }

        // Otherwise it is an atomic term: (text) optional (amount) optional (dialogue) optional (time)
        let termText = inside;
        let termAmount = null;
        let introTimeMs = null;
        let termDialogue = "";

        const timeInlineMatch = inside.match(/(?:,\s*after\s*|\s+after\s+|\s*,\s*)(\d+(?:\.\d+)?)\s*(?:s|sec|seconds)\b/i);
        if (timeInlineMatch) {
          introTimeMs = Math.round(parseFloat(timeInlineMatch[1]) * 1000);
          termText = inside.replace(timeInlineMatch[0], "").trim();
        }

        i = j;

        // Loop over any adjacent parenthesized chunks for this term: (amount), (dialogue: "..."), (time)
        while (i < n && /\s/.test(s[i])) i++;
        while (i < n && s[i] === '(') {
          let j2 = i + 1;
          let depth2 = 1;
          while (j2 < n && depth2 > 0) {
            if (s[j2] === '(') depth2++;
            else if (s[j2] === ')') depth2--;
            j2++;
          }
          const inside2 = s.substring(i + 1, j2 - 1).trim();
          if (inside2.includes('(')) break; // Nested paren grouping (subexpression), stop

          // Check if dialogue
          const dMatch = inside2.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
          if (dMatch) {
            termDialogue = dMatch[1].trim();
            i = j2;
            while (i < n && /\s/.test(s[i])) i++;
            continue;
          }
          if (/^(?:dialogue|narration|speech)$/i.test(inside2)) {
            let k = j2;
            while (k < n && /\s/.test(s[k])) k++;
            if (k < n && s[k] === '(') {
              let k2 = k + 1, kd = 1;
              while (k2 < n && kd > 0) {
                if (s[k2] === '(') kd++;
                else if (s[k2] === ')') kd--;
                k2++;
              }
              termDialogue = s.substring(k + 1, k2 - 1).trim().replace(/^["']|["']$/g, "");
              i = k2;
              while (i < n && /\s/.test(s[i])) i++;
              continue;
            }
          }

          // Check if time delay e.g. "after 1.5s", "1s", "1000ms"
          const parsedDelay = parseItemDelay(inside2);
          if (parsedDelay !== null) {
            introTimeMs = parsedDelay;
            i = j2;
            while (i < n && /\s/.test(s[i])) i++;
            continue;
          }

          // Otherwise check if amount chunk e.g. "10,00,000" or "1000000, after 1.5s"
          if (!termAmount) {
            const timeInAmtMatch = inside2.match(/(?:,\s*after\s*|\s+after\s+|\s*,\s*)(\d+(?:\.\d+)?)\s*(?:s|sec|seconds)\b/i);
            if (timeInAmtMatch) {
              introTimeMs = Math.round(parseFloat(timeInAmtMatch[1]) * 1000);
              termAmount = inside2.replace(timeInAmtMatch[0], "").trim();
            } else {
              termAmount = inside2;
            }
            i = j2;
            while (i < n && /\s/.test(s[i])) i++;
            continue;
          }

          // If not recognized, stop loop so we don't swallow other terms
          break;
        }

        const amtData = parseAmountValue(termAmount);
        tokens.push({
          type: 'term',
          text: termText,
          amount: amtData.raw,
          num: amtData.num,
          currency: amtData.currency,
          dialogue: termDialogue,
          introTimeMs: introTimeMs
        });
        continue;
      }

      if (ch === ')') {
        tokens.push({ type: 'paren', value: ')' });
        i++;
        continue;
      }

      // Bare word
      let j = i;
      while (j < n && !/[\s\(\)\[\]\/\^\*\+\=\-]/.test(s[j])) {
        j++;
      }
      const bare = s.substring(i, j).trim();
      if (bare) {
        tokens.push({
          type: 'term',
          text: bare,
          amount: "",
          num: null,
          currency: "₹",
          introTimeMs: null
        });
      }
      i = j;
    }

    return tokens;
  }

  /**
   * AST Parser for Mathematical Formulas using recursive descent
   * Assigns 0.5s sequential pop-up stagger when custom times are omitted.
   */
  function parseFormulaExpression(rawExpr) {
    if (!rawExpr || !rawExpr.trim()) return null;
    const tokens = tokenizeFormula(rawExpr);
    if (!tokens || tokens.length === 0) return null;

    let pos = 0;
    let termCounter = 0;
    let maxIntroMs = 0;

    function peek() {
      return tokens[pos] || null;
    }

    function consume(expectedValue) {
      const tok = tokens[pos];
      if (!tok) return null;
      if (expectedValue && tok.value !== expectedValue) return null;
      pos++;
      return tok;
    }

    function parseEquality() {
      let left = parseAdditive();
      while (peek() && peek().type === 'op' && peek().value === '=') {
        const op = consume().value;
        const right = parseAdditive();
        left = { type: 'binary', op: '=', left, right };
      }
      return left;
    }

    function parseAdditive() {
      let left = parseMultiplicative();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMultiplicative();
        left = { type: 'binary', op: op === '-' ? '−' : op, left, right };
      }
      return left;
    }

    function parseMultiplicative() {
      let left = parsePower();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePower();
        if (op === '/') {
          left = { type: 'fraction', numerator: left, denominator: right };
        } else {
          left = { type: 'binary', op: '×', left, right };
        }
      }
      return left;
    }

    function parsePower() {
      let base = parsePrimary();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exponent = parsePower();
        return { type: 'power', base, exponent };
      }
      return base;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) return null;

      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const inner = parseEquality();
        if (peek() && peek().type === 'paren' && peek().value === ')') {
          consume();
        }
        return { type: 'bracket', inner };
      }

      if (tok.type === 'term') {
        consume();
        const termId = termCounter++;
        const termNode = {
          type: 'term',
          id: termId,
          text: tok.text,
          amount: tok.amount,
          num: tok.num,
          currency: tok.currency,
          dialogue: tok.dialogue || "",
          introTimeMs: tok.introTimeMs
        };
        terms.push(termNode);
        return termNode;
      }

      consume();
      return null;
    }

    const terms = [];
    const root = parseEquality();

    // Compute sequential timeline for formula terms based on speech length
    let runningTermMs = 400;
    terms.forEach((term, idx) => {
      const words = term.dialogue ? term.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const introMs = (term.introTimeMs !== null && term.introTimeMs !== undefined) ? term.introTimeMs : runningTermMs;
      term.introTimeMs = introMs;
      const activeSpan = Math.max(speechMs, 800);
      term.endMs = term.introTimeMs + activeSpan;
      runningTermMs = term.endMs + 350; // next term enters after previous term's voice finishes!
      if (term.endMs > maxIntroMs) maxIntroMs = term.endMs;
    });

    return {
      ast: root,
      terms: terms,
      totalTerms: termCounter,
      maxIntroMs: maxIntroMs
    };
  }

  /**
   * Computes sequential relative timeline for calculation (single) formula terms:
   * Next term and math roll only starts after previous term's dialogue voice completes!
   */
  function computeCalculationSingleTimeline(actor) {
    if (!actor || !actor.isCalculationSingle || !actor.formulaData || !actor.formulaData.terms) return;
    const baseOffsetMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 350;
    let runningTermMs = baseOffsetMs + 400;
    let maxMs = runningTermMs;

    actor.formulaData.terms.forEach((term, idx) => {
      term.introTimeMs = runningTermMs;
      const words = term.dialogue ? term.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
      const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : 0;
      const activeSpan = Math.max(speechMs, 800);
      term.endMs = term.introTimeMs + activeSpan;
      runningTermMs = term.endMs + 350;
      if (term.endMs > maxMs) maxMs = term.endMs;
    });

    actor.formulaData.maxIntroMs = maxMs;
    actor.totalTimelineMs = runningTermMs;
  }

  /**
   * Main Prompt Parser:
   * Converts raw text lines into structured presentation slides
   */
  function parseScriptPrompt(rawText) {
    if (!rawText || !rawText.trim()) return null;

    const lines = rawText.split(/\r?\n/);
    const scenes = [];
    let currentScene = {
      id: 1,
      tab_title: "1. Kinetic Animation Scene",
      dialogue: "",
      shapeDialogues: [],
      actors: [],
      hasHeading: false
    };

    const shapeRegex = /shape\s*\(([^)]+)\)\s*\(([^)]+)\)\s*\(([^)]+)\)\s*\(([^)]+)\)\s*(?:\(([^)]+)\))?/i;

    for (let rawLine of lines) {
      let line = rawLine.trim();
      if (!line || line.startsWith("//") || line.startsWith("#")) continue;

      // Slide or Scene boundary
      const slideMatch = line.match(/^(?:SLIDE|SCENE)\s*(\d+)?\s*:?\s*(.*)$/i);
      if (slideMatch) {
        const slideNum = slideMatch[1] ? parseInt(slideMatch[1], 10) : (scenes.length + 1);
        const slideTitle = slideMatch[2] ? slideMatch[2].trim() : `Scene ${slideNum}`;
        if (!currentScene.dialogue && currentScene.shapeDialogues && currentScene.shapeDialogues.length > 0) {
          currentScene.dialogue = currentScene.shapeDialogues.join(" ");
        }
        if (currentScene.actors.length > 0 || currentScene.dialogue) {
          scenes.push(currentScene);
          currentScene = {
            id: scenes.length + 1,
            tab_title: `${scenes.length + 1}. ${slideTitle}`,
            dialogue: "",
            shapeDialogues: [],
            actors: [],
            hasHeading: false
          };
        } else {
          currentScene.tab_title = `${slideNum}. ${slideTitle}`;
          currentScene.hasHeading = false;
        }
        continue;
      }

      // Title line
      const titleMatch = line.match(/^TITLE\s*:\s*["']?(.*?)["']?$/i);
      if (titleMatch) {
        currentScene.tab_title = titleMatch[1];
        continue;
      }

      // Narration / Speech line
      const narrMatch = line.match(/^(?:NARRATION|SPEECH|DIALOGUE|TEACHER)\s*:\s*["']?(.*?)["']?$/i);
      if (narrMatch) {
        currentScene.dialogue = narrMatch[1];
        continue;
      }

      // Pop Up Choreography Directive:
      // Supported syntaxes:
      // - (pop up, id: 1, right)
      // - (popup, id: 1, right)
      // - (pop up, id: 1, left)
      // - (pop up, id: 1, top)
      // - (pop up, id: 1, bottom)
      let linePopupData = null;
      const popupMatch = line.match(/\(\s*(?:pop\s*up|popup|emerge)\s*[,:]?\s*(?:from\s*)?(?:id\s*:\s*)?(\w+)(?:\s*[,:]?\s*(\w+))?\s*\)/i);
      if (popupMatch) {
        const rawAnchorId = popupMatch[1].trim();
        const anchorId = isNaN(rawAnchorId) ? rawAnchorId : parseInt(rawAnchorId, 10);
        const direction = (popupMatch[2] || "right").toLowerCase().trim();
        linePopupData = { anchorId, direction };
        line = line.replace(popupMatch[0], "").replace(/\s{2,}/g, " ").trim();
      }

      // Shape Identification Number Detection (e.g. 1, 2, 3):
      // Supported syntaxes:
      // - Line prefix: "1. shape ...", "1) shape ...", "(1) shape ...", "#1 shape ..."
      // - Shape number: "shape 1 (...) ...", "shape #1 (...) ..."
      // - Parenthesized ID token: "shape (1) (...) ...", "shape (id: 1) (...) ...", "shape (#1) (...) ..."
      // The identification number is purely internal metadata for sequence choreography.
      // It is strictly NEVER displayed on screen (0% canvas clutter).
      let lineShapeId = null;

      // 1. Line prefix e.g. "1. shape", "(1) shape", "1) shape", "#1 shape"
      const leadIdMatch = line.match(/^(\(?\d+\)?|\d+[\.\)]|#\d+)\s+(shape|check\s*list|mind\s*map|calculation|heading)/i);
      if (leadIdMatch) {
        lineShapeId = parseInt(leadIdMatch[1].replace(/[^\d]/g, ""), 10);
        line = line.replace(/^(\(?\d+\)?|\d+[\.\)]|#\d+)\s+/i, "");
      }

      // 2. Shape with space number e.g. "shape 1 (", "shape #1 ("
      const shapeNumMatch = line.match(/^shape\s+(?:#)?(\d+)\s*\(/i);
      if (shapeNumMatch) {
        if (lineShapeId === null) lineShapeId = parseInt(shapeNumMatch[1], 10);
        line = line.replace(/^shape\s+(?:#)?\d+\s*\(/i, "shape (");
      }

      // 3. Option C explicit ID attribute e.g. "(id: 1)", "(id: 2)", "(id: shape1)" anywhere in the line
      const anyIdMatch = line.match(/\(\s*id\s*:\s*(\w+)\s*\)/i);
      if (anyIdMatch) {
        if (lineShapeId === null) {
          lineShapeId = isNaN(anyIdMatch[1]) ? anyIdMatch[1] : parseInt(anyIdMatch[1], 10);
        }
        line = line.replace(/\(\s*id\s*:\s*\w+\s*\)/i, "").replace(/\s{2,}/g, " ");
      }

      // 4. Shape with immediate parenthesized numeric ID e.g. "shape (1) (", "shape (#1) ("
      const shapeParenIdMatch = line.match(/^shape\s*\(\s*(?:#)?(\d+)\s*\)\s*\(/i);
      if (shapeParenIdMatch) {
        if (lineShapeId === null) lineShapeId = parseInt(shapeParenIdMatch[1], 10);
        line = line.replace(/^shape\s*\(\s*(?:#)?\d+\s*\)\s*\(/i, "shape (");
      }

      // 0. Check for Heading shape: shape (Heading) (text) (subtitle (if any)) (Text)
      // EXCLUSIVITY RULE: If a heading shape is in this slide, it MUST be the only shape.
      const tokens = extractBalancedParentheses(line);
      const parsedHeading = parseHeadingLine(line, tokens);
      if (parsedHeading) {
        const startPos = resolvePosition(parsedHeading.pos || "center");
        const headingActor = {
          shapeId: lineShapeId,
          shapeType: "heading",
          shapeCategory: "corporate",
          isHeading: true,
          textLabel: parsedHeading.titleText,
          titleText: parsedHeading.titleText,
          subtitleText: parsedHeading.subtitleText,
          icon: "bookmark",
          accent: "indigo",
          startPos: startPos,
          intro: "fade",
          outro: "fade",
          hasIntroFade: parsedHeading.hasIntroFade !== false,
          hasOutroFade: parsedHeading.hasOutroFade !== false,
          introDurationMs: parsedHeading.introDurationMs || 600,
          outroDurationMs: parsedHeading.outroDurationMs || 450,
          slideDurationMs: parsedHeading.slideDurationMs || null,
          motion: { hasMotion: false },
          startMs: parsedHeading.delayMs || 0,
          subtitleDelayMs: parsedHeading.subtitleDelayMs || 450
        };

        // Add heading actor to this slide (does NOT wipe other actors)
        currentScene.actors.unshift(headingActor);
        currentScene.hasHeading = true;
        if (parsedHeading.dialogueText && !currentScene.dialogue) {
          currentScene.dialogue = parsedHeading.dialogueText;
        }

        if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) {
          const slidePrefix = currentScene.id || scenes.length + 1;
          currentScene.tab_title = `${slidePrefix}. ${parsedHeading.titleText}`;
        }
        continue;
      }

      // Heading and other shapes can coexist on the same slide — no exclusivity enforced

      // 1A. Check for single calculation / formula: shape (calculation (single)) [ ... ]
      const parsedSingle = parseCalculationSingleLine(line);
      if (parsedSingle) {
        const formulaData = parseFormulaExpression(parsedSingle.formulaExpr);
        if (formulaData && formulaData.ast) {
          const startPos = resolvePosition(parsedSingle.pos || "center");
          currentScene.actors.push({
            shapeId: lineShapeId,
            shapeType: "calculation_single",
            shapeCategory: "calculation",
            isCalculationSingle: true,
            textLabel: "Statutory Formula",
            icon: "calculator",
            accent: "indigo",
            startPos: startPos,
            intro: "fade",
            motion: { hasMotion: false },
            formulaData: formulaData
          });
          continue;
        }
      }

      // 1B. Check for multi-line calculation shape: shape (calculation (multiple)) (sign) (text) (amount)
      const activeCompForCalc = currentScene.actors.length > 0 && currentScene.actors[currentScene.actors.length - 1].isComputationLayout;
      const parsedCalc = (activeCompForCalc && !line.toLowerCase().trim().startsWith("shape")) ? null : parseCalculationLine(line, tokens);
      if (parsedCalc) {
        let calcActor = null;
        if (currentScene.actors.length > 0) {
          const last = currentScene.actors[currentScene.actors.length - 1];
          if (last && last.isCalculation) {
            calcActor = last;
          }
        }

        if (!calcActor) {
          const startPos = resolvePosition(parsedCalc.pos || "center");
          calcActor = {
            shapeId: lineShapeId,
            shapeType: "calculation_multiple",
            shapeCategory: "calculation",
            isCalculation: true,
            textLabel: "Statutory Computation",
            icon: "calculator",
            accent: "indigo",
            startPos: startPos,
            intro: "fade",
            motion: { hasMotion: false },
            items: []
          };
          currentScene.actors.push(calcActor);
        } else if (parsedCalc.pos && parsedCalc.pos !== "center") {
          calcActor.startPos = resolvePosition(parsedCalc.pos);
        }

        if (!parsedCalc.isHeaderOnly) {
          const amtData = parseAmountValue(parsedCalc.rawAmount);
          const signData = resolveSignType(parsedCalc.sign);
          calcActor.items.push({
            sign: signData.sign,
            signType: signData.type,
            text: parsedCalc.text,
            num: amtData.num,
            rawAmount: amtData.raw,
            currency: amtData.currency,
            dialogue: parsedCalc.dialogue || ""
          });
        } else if (parsedCalc.headingText) {
          calcActor.textLabel = parsedCalc.headingText;
        }
        continue;
      }

      // 1C. Check for checklist shape: shape (check list) (text) (check ok / not) ... (unlock / not unlock)
      let activeChecklist = null;
      if (currentScene.actors.length > 0) {
        const last = currentScene.actors[currentScene.actors.length - 1];
        if (last && last.isChecklist) {
          activeChecklist = last;
        }
      }

      const parsedChecklist = parseChecklistLine(line, tokens, activeChecklist);
      if (parsedChecklist) {
        if (!activeChecklist || parsedChecklist.isCompleteInline) {
          const startPos = resolvePosition(parsedChecklist.pos || "center");
          const checklistActor = {
            shapeId: lineShapeId,
            shapeType: "checklist",
            shapeCategory: "checklist",
            isChecklist: true,
            textLabel: "Compliance Checklist",
            icon: "checkCircle",
            accent: "emerald",
            startPos: startPos,
            intro: "fade",
            motion: { hasMotion: false },
            title: parsedChecklist.title || "STATUTORY COMPLIANCE CHECKLIST",
            items: parsedChecklist.items || [],
            gateItem: parsedChecklist.gateItem || null
          };

          if (parsedChecklist.item) {
            if (parsedChecklist.item.status.type === "gate") {
              checklistActor.gateItem = parsedChecklist.item;
            } else {
              checklistActor.items.push(parsedChecklist.item);
            }
          }

          currentScene.actors.push(checklistActor);
          continue;
        } else {
          // Append to existing activeChecklist
          if (parsedChecklist.pos && parsedChecklist.pos !== "center") {
            activeChecklist.startPos = resolvePosition(parsedChecklist.pos);
          }
          if (parsedChecklist.item) {
            if (parsedChecklist.item.status.type === "gate") {
              activeChecklist.gateItem = parsedChecklist.item;
            } else {
              activeChecklist.items.push(parsedChecklist.item);
            }
          }
          continue;
        }
      }

      // 1D. Check for list shape: shape (list) (Title) [ (Item 1) (Item 2) ] (center)
      let activeList = null;
      if (currentScene.actors.length > 0) {
        const last = currentScene.actors[currentScene.actors.length - 1];
        if (last && last.isList) {
          activeList = last;
        }
      }

      const parsedList = parseListLine(line, tokens, activeList);
      if (parsedList) {
        if (!activeList || parsedList.isCompleteInline) {
          const startPos = resolvePosition(parsedList.pos || "center");
          const listActor = {
            shapeId: lineShapeId,
            shapeType: "list",
            shapeCategory: "list",
            isList: true,
            textLabel: "Explanatory List",
            icon: "list",
            accent: parsedList.design === 3 ? "amber" : (parsedList.design === 5 ? "emerald" : (parsedList.design === 2 ? "sky" : "indigo")),
            design: parsedList.design || 1,
            startPos: startPos,
            intro: "fade",
            motion: { hasMotion: false },
            title: parsedList.title || "STATUTORY PROVISIONS & EXPLANATION",
            items: parsedList.items || []
          };

          if (parsedList.item) {
            listActor.items.push(parsedList.item);
          }

          currentScene.actors.push(listActor);
          continue;
        } else {
          // Append to existing activeList
          if (parsedList.pos && parsedList.pos !== "center") {
            activeList.startPos = resolvePosition(parsedList.pos);
          }
          if (parsedList.item) {
            activeList.items.push(parsedList.item);
          }
          continue;
        }
      }

      // 1D-bis. Check for Para layout: layout (para) (Heading) (dialogue: "...") followed by (Text) (dialogue: "...")
      let activePara = null;
      if (currentScene.actors.length > 0) {
        const last = currentScene.actors[currentScene.actors.length - 1];
        if (last && last.isPara) {
          activePara = last;
        }
      }

      const parsedPara = parseParaLine(line, tokens, activePara);
      if (parsedPara) {
        if (parsedPara.isDeclaration || !activePara) {
          const paraActor = {
            shapeId: lineShapeId,
            shapeType: "para",
            shapeCategory: "layout",
            isPara: true,
            textLabel: parsedPara.heading || "STATUTORY EXPLANATION",
            heading: parsedPara.heading || "STATUTORY EXPLANATION",
            headingDialogue: parsedPara.headingDialogue || "",
            icon: "fileText",
            accent: "indigo",
            startPos: { x: 640, y: 360 },
            intro: "fade",
            motion: { hasMotion: false },
            paragraphs: parsedPara.paragraphs ? [...parsedPara.paragraphs] : []
          };
          currentScene.actors.push(paraActor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) {
            currentScene.tab_title = paraActor.heading;
          }
          continue;
        } else if (parsedPara.paragraph) {
          activePara.paragraphs.push(parsedPara.paragraph);
          continue;
        }
      }

      // 1D-ter. Check for Compare, Timeline, Proviso, Table, Case layouts
      const lastLayoutActor = currentScene.actors.length > 0 ? currentScene.actors[currentScene.actors.length - 1] : null;

      const parsedCompare = parseCompareLine(line, tokens, (lastLayoutActor && lastLayoutActor.isCompare) ? lastLayoutActor : null);
      if (parsedCompare) {
        if (parsedCompare.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "compare", shapeCategory: "layout", isCompare: true,
            textLabel: parsedCompare.heading, heading: parsedCompare.heading,
            leftCol: parsedCompare.leftCol, rightCol: parsedCompare.rightCol,
            headingDialogue: parsedCompare.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedCompare.inlineItems ? [...parsedCompare.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedCompare.row && lastLayoutActor && lastLayoutActor.isCompare) {
          lastLayoutActor.items.push(parsedCompare.row);
          continue;
        }
      }

      const parsedTimelineL = parseTimelineLayoutLine(line, tokens, (lastLayoutActor && lastLayoutActor.isTimelineLayout) ? lastLayoutActor : null);
      if (parsedTimelineL) {
        if (parsedTimelineL.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "timeline_layout", shapeCategory: "layout", isTimelineLayout: true,
            textLabel: parsedTimelineL.heading, heading: parsedTimelineL.heading,
            headingDialogue: parsedTimelineL.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedTimelineL.inlineItems ? [...parsedTimelineL.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedTimelineL.milestone && lastLayoutActor && lastLayoutActor.isTimelineLayout) {
          lastLayoutActor.items.push(parsedTimelineL.milestone);
          continue;
        }
      }

      const parsedProviso = parseProvisoLine(line, tokens, (lastLayoutActor && lastLayoutActor.isProviso) ? lastLayoutActor : null);
      if (parsedProviso) {
        if (parsedProviso.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "proviso", shapeCategory: "layout", isProviso: true,
            textLabel: parsedProviso.heading, heading: parsedProviso.heading,
            headingDialogue: parsedProviso.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedProviso.inlineItems ? [...parsedProviso.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedProviso.item && lastLayoutActor && lastLayoutActor.isProviso) {
          lastLayoutActor.items.push(parsedProviso.item);
          continue;
        }
      }

      const parsedTable = parseTableLine(line, tokens, (lastLayoutActor && lastLayoutActor.isTable) ? lastLayoutActor : null);
      if (parsedTable) {
        if (parsedTable.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "table", shapeCategory: "layout", isTable: true,
            textLabel: parsedTable.heading, heading: parsedTable.heading,
            columns: parsedTable.columns || ["Particulars", "Rate / Rule"],
            headingDialogue: parsedTable.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedTable.inlineItems ? [...parsedTable.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedTable.row && lastLayoutActor && lastLayoutActor.isTable) {
          lastLayoutActor.items.push(parsedTable.row);
          continue;
        }
      }

      const parsedCase = parseCaseLine(line, tokens, (lastLayoutActor && lastLayoutActor.isCase) ? lastLayoutActor : null);
      if (parsedCase) {
        if (parsedCase.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "case", shapeCategory: "layout", isCase: true,
            textLabel: parsedCase.heading, heading: parsedCase.heading,
            headingDialogue: parsedCase.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedCase.inlineItems ? [...parsedCase.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedCase.item && lastLayoutActor && lastLayoutActor.isCase) {
          lastLayoutActor.items.push(parsedCase.item);
          continue;
        }
      }

      const parsedFlow = parseFlowLine(line, tokens, (lastLayoutActor && lastLayoutActor.isFlow) ? lastLayoutActor : null);
      if (parsedFlow) {
        if (parsedFlow.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "flow", shapeCategory: "layout", isFlow: true,
            textLabel: parsedFlow.heading, heading: parsedFlow.heading,
            headingDialogue: parsedFlow.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedFlow.inlineItems ? [...parsedFlow.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedFlow.item && lastLayoutActor && lastLayoutActor.isFlow) {
          lastLayoutActor.items.push(parsedFlow.item);
          continue;
        }
      }

      const parsedFormulaL = parseFormulaLayoutLine(line, tokens, (lastLayoutActor && lastLayoutActor.isFormulaLayout) ? lastLayoutActor : null);
      if (parsedFormulaL) {
        if (parsedFormulaL.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "formula", shapeCategory: "layout", isFormulaLayout: true,
            textLabel: parsedFormulaL.heading, heading: parsedFormulaL.heading,
            formulaText: parsedFormulaL.formulaText || "",
            headingDialogue: parsedFormulaL.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedFormulaL.inlineItems ? [...parsedFormulaL.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedFormulaL.item && lastLayoutActor && lastLayoutActor.isFormulaLayout) {
          lastLayoutActor.items.push(parsedFormulaL.item);
          continue;
        }
      }

      const parsedTrap = parseTrapLine(line, tokens, (lastLayoutActor && lastLayoutActor.isTrap) ? lastLayoutActor : null);
      if (parsedTrap) {
        if (parsedTrap.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "trap", shapeCategory: "layout", isTrap: true,
            textLabel: parsedTrap.heading, heading: parsedTrap.heading,
            headingDialogue: parsedTrap.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedTrap.inlineItems ? [...parsedTrap.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedTrap.item && lastLayoutActor && lastLayoutActor.isTrap) {
          lastLayoutActor.items.push(parsedTrap.item);
          continue;
        }
      }

      const parsedBento = parseBentoLine(line, tokens, (lastLayoutActor && lastLayoutActor.isBento) ? lastLayoutActor : null);
      if (parsedBento) {
        if (parsedBento.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "bento", shapeCategory: "layout", isBento: true,
            textLabel: parsedBento.heading, heading: parsedBento.heading,
            headingDialogue: parsedBento.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: parsedBento.inlineItems ? [...parsedBento.inlineItems] : []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedBento.item && lastLayoutActor && lastLayoutActor.isBento) {
          lastLayoutActor.items.push(parsedBento.item);
          continue;
        }
      }

      const parsedCompL = parseComputationLayoutLine(line, tokens, (lastLayoutActor && lastLayoutActor.isComputationLayout) ? lastLayoutActor : null);
      if (parsedCompL) {
        if (parsedCompL.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "computation_layout", shapeCategory: "layout", isComputationLayout: true,
            textLabel: parsedCompL.heading, heading: parsedCompL.heading,
            leftCol: parsedCompL.leftCol || "PARTICULARS",
            rightCol: parsedCompL.rightCol || "AMOUNT (₹)",
            headingDialogue: parsedCompL.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedCompL.item && lastLayoutActor && lastLayoutActor.isComputationLayout) {
          lastLayoutActor.items.push(parsedCompL.item);
          continue;
        }
      }


      const parsedThresh = parseThresholdLine(line, tokens, (lastLayoutActor && lastLayoutActor.isThreshold) ? lastLayoutActor : null);
      if (parsedThresh) {
        if (parsedThresh.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "threshold", shapeCategory: "layout", isThreshold: true,
            textLabel: parsedThresh.heading, heading: parsedThresh.heading,
            headingDialogue: parsedThresh.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedThresh.item && lastLayoutActor && lastLayoutActor.isThreshold) {
          lastLayoutActor.items.push(parsedThresh.item);
          continue;
        }
      }

      const parsedLeast = parseLeastOfLine(line, tokens, (lastLayoutActor && lastLayoutActor.isLeastOf) ? lastLayoutActor : null);
      if (parsedLeast) {
        if (parsedLeast.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "least_of", shapeCategory: "layout", isLeastOf: true,
            textLabel: parsedLeast.heading, heading: parsedLeast.heading,
            ruleMode: parsedLeast.ruleMode || "WHICHEVER IS LOWER",
            headingDialogue: parsedLeast.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedLeast.item && lastLayoutActor && lastLayoutActor.isLeastOf) {
          lastLayoutActor.items.push(parsedLeast.item);
          continue;
        }
      }

      const parsedJourney = parseJourneyLine(line, tokens, (lastLayoutActor && lastLayoutActor.isJourney) ? lastLayoutActor : null);
      if (parsedJourney) {
        if (parsedJourney.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "journey", shapeCategory: "layout", isJourney: true,
            textLabel: parsedJourney.heading, heading: parsedJourney.heading,
            headingDialogue: parsedJourney.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedJourney.item && lastLayoutActor && lastLayoutActor.isJourney) {
          lastLayoutActor.items.push(parsedJourney.item);
          continue;
        }
      }

      const parsedMatrix = parseMatrixLine(line, tokens, (lastLayoutActor && lastLayoutActor.isMatrix) ? lastLayoutActor : null);
      if (parsedMatrix) {
        if (parsedMatrix.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "matrix", shapeCategory: "layout", isMatrix: true,
            textLabel: parsedMatrix.heading, heading: parsedMatrix.heading,
            colHeaders: parsedMatrix.colHeaders, rowHeaders: parsedMatrix.rowHeaders,
            headingDialogue: parsedMatrix.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedMatrix.item && lastLayoutActor && lastLayoutActor.isMatrix) {
          lastLayoutActor.items.push(parsedMatrix.item);
          continue;
        }
      }

      const parsedAmend = parseAmendmentLine(line, tokens, (lastLayoutActor && lastLayoutActor.isAmendment) ? lastLayoutActor : null);
      if (parsedAmend) {
        if (parsedAmend.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "amendment", shapeCategory: "layout", isAmendment: true,
            textLabel: parsedAmend.heading, heading: parsedAmend.heading,
            oldTitle: parsedAmend.oldTitle, newTitle: parsedAmend.newTitle,
            headingDialogue: parsedAmend.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedAmend.item && lastLayoutActor && lastLayoutActor.isAmendment) {
          lastLayoutActor.items.push(parsedAmend.item);
          continue;
        }
      }

      const parsedWf = parseWaterfallLine(line, tokens, (lastLayoutActor && lastLayoutActor.isWaterfall) ? lastLayoutActor : null);
      if (parsedWf) {
        if (parsedWf.isDeclaration) {
          const actor = {
            shapeId: lineShapeId, shapeType: "waterfall", shapeCategory: "layout", isWaterfall: true,
            textLabel: parsedWf.heading, heading: parsedWf.heading,
            headingDialogue: parsedWf.headingDialogue || "",
            startPos: { x: 640, y: 360 }, intro: "fade", motion: { hasMotion: false }, items: []
          };
          currentScene.actors.push(actor);
          if (!currentScene.tab_title || currentScene.tab_title.includes("Scene ")) currentScene.tab_title = actor.heading;
          continue;
        } else if (parsedWf.item && lastLayoutActor && lastLayoutActor.isWaterfall) {
          lastLayoutActor.items.push(parsedWf.item);
          continue;
        }
      }

      // 1E. Check for mind map shape: shape (mind) (1) (Text) (time) 1.1 (Text) (time) ...
      let activeMindMap = null;
      if (currentScene.actors.length > 0) {
        const last = currentScene.actors[currentScene.actors.length - 1];
        if (last && last.isMindMap) {
          activeMindMap = last;
        }
      }

      const parsedMindMap = parseMindMapLine(line, tokens, activeMindMap);
      if (parsedMindMap) {
        if (!activeMindMap) {
          const startPos = resolvePosition(parsedMindMap.pos || "center");
          const mindMapActor = {
            shapeId: lineShapeId,
            shapeType: "mind",
            shapeCategory: "corporate",
            isMindMap: true,
            textLabel: "Mind Map",
            icon: "network",
            accent: "indigo",
            startPos: startPos,
            intro: "fade",
            motion: { hasMotion: false },
            title: "STATUTORY MIND MAP",
            nodes: parsedMindMap.nodes ? [...parsedMindMap.nodes] : []
          };
          currentScene.actors.push(mindMapActor);
          continue;
        } else {
          // Append nodes to activeMindMap
          if (parsedMindMap.nodes && parsedMindMap.nodes.length > 0) {
            activeMindMap.nodes.push(...parsedMindMap.nodes);
          }
          continue;
        }
      }

      // 2. Standard Shape instruction line using balanced tokens
      if (tokens.length >= 2 && line.toLowerCase().startsWith("shape")) {
        let shapeDialogue = "";
        const cleanTokens = [];

        for (let ti = 0; ti < tokens.length; ti++) {
          const tRaw = tokens[ti].trim();
          const tLow = tRaw.toLowerCase();
          const dMatch = tRaw.match(/^(?:dialogue|narration|speech)\s*:\s*["']?([\s\S]+?)["']?$/i);
          if (dMatch) {
            shapeDialogue = dMatch[1].trim();
            continue;
          }
          if (/^(?:dialogue|narration|speech)$/i.test(tLow) && ti + 1 < tokens.length) {
            shapeDialogue = tokens[ti + 1].trim().replace(/^["']|["']$/g, "");
            ti++;
            continue;
          }
          const idMatch = tRaw.match(/^id\s*:\s*(\w+)$/i);
          if (idMatch) {
            if (lineShapeId === null) lineShapeId = isNaN(idMatch[1]) ? idMatch[1] : parseInt(idMatch[1], 10);
            continue;
          }
          const hashMatch = tRaw.match(/^#(\d+)$/);
          if (hashMatch) {
            if (lineShapeId === null) lineShapeId = parseInt(hashMatch[1], 10);
            continue;
          }
          cleanTokens.push(tRaw);
        }

        // Check if second token is an identification number e.g. shape (man) (1) (Transferor: Rajesh)
        if (lineShapeId === null && cleanTokens.length >= 3 && /^\d+$/.test(cleanTokens[1].trim())) {
          lineShapeId = parseInt(cleanTokens[1].trim(), 10);
          cleanTokens.splice(1, 1);
        }

        const shapeType = (cleanTokens[0] || "").trim();
        const textLabel = (cleanTokens[1] || "").trim();
        const posStr = (cleanTokens[2] || "center").trim();
        let introStr = (cleanTokens[3] || "fade").trim();
        let motionStr = (cleanTokens[4] || "stay").trim();
        if (cleanTokens.length === 4 && (introStr.toLowerCase().startsWith("movement") || introStr.toLowerCase().startsWith("move") || introStr.toLowerCase().includes("after") || introStr.toLowerCase().includes("to "))) {
          motionStr = introStr;
          introStr = "fade";
        }

        const startPos = resolvePosition(posStr);
        const motionData = parseMotion(motionStr, startPos);
        const meta = resolveShapeMeta(shapeType);

        const actor = {
          shapeId: lineShapeId,
          popup: linePopupData,
          shapeType,
          shapeCategory: meta.category,
          textLabel,
          icon: meta.icon,
          accent: meta.accent,
          category: meta.label,
          overlay: meta.overlay,
          customRenderer: meta.custom,
          startPos,
          intro: introStr.toLowerCase(),
          motion: motionData,
          dialogue: shapeDialogue
        };

        currentScene.actors.push(actor);
        if (shapeDialogue) {
          if (!currentScene.shapeDialogues) currentScene.shapeDialogues = [];
          currentScene.shapeDialogues.push(shapeDialogue);
        }
        continue;
      }

      // 3. Fallback Regex for single-line shapes
      const m = line.match(shapeRegex);
      if (m) {
        const shapeType = m[1].trim();
        const textLabel = m[2].trim();
        const posStr = m[3].trim();
        const introStr = m[4].trim();
        const motionStr = (m[5] || "stay").trim();

        const startPos = resolvePosition(posStr);
        const motionData = parseMotion(motionStr, startPos);
        const meta = resolveShapeMeta(shapeType);

        currentScene.actors.push({
          shapeId: lineShapeId,
          popup: linePopupData,
          shapeType,
          shapeCategory: meta.category,
          textLabel,
          icon: meta.icon,
          accent: meta.accent,
          category: meta.label,
          overlay: meta.overlay,
          customRenderer: meta.custom,
          startPos,
          intro: introStr.toLowerCase(),
          motion: motionData
        });
      }
    }

    if (!currentScene.dialogue && currentScene.shapeDialogues && currentScene.shapeDialogues.length > 0) {
      currentScene.dialogue = currentScene.shapeDialogues.join(" ");
    }
    if (currentScene.actors.length > 0 || currentScene.dialogue) {
      scenes.push(currentScene);
    }

    if (scenes.length === 0) return null;

    // Convert scenes into player presentation payload
    return {
      act_name: "Custom Prompt-to-Animation Script Studio",
      section_code: "Script Studio",
      core_doctrine: "Dynamic Shape & Motion Choreography",
      story_summary: "Live choreographed animation generated from custom natural text prompts.",
      hide_chrome: true,
      scenes: scenes.map((sc, sIdx) => {
        // Sort actors by shapeId if any are numbered (applies to all slides, including heading slides)
        if (sc.actors.some(a => a.shapeId !== undefined && a.shapeId !== null)) {
          sc.actors.sort((a, b) => {
            if (a.isHeading && !b.isHeading) return -1;
            if (!a.isHeading && b.isHeading) return 1;
            const idA = (a.shapeId !== undefined && a.shapeId !== null && !isNaN(a.shapeId)) ? Number(a.shapeId) : 9999;
            const idB = (b.shapeId !== undefined && b.shapeId !== null && !isNaN(b.shapeId)) ? Number(b.shapeId) : 9999;
            return idA - idB;
          });
        }

        // Resolve Pop-Up Origin coordinates based on anchor shape
        sc.actors.forEach(actor => {
          if (actor.popup && actor.popup.anchorId !== undefined && actor.popup.anchorId !== null) {
            const anchorActor = sc.actors.find(a => String(a.shapeId) === String(actor.popup.anchorId) && a !== actor);
            if (anchorActor && anchorActor.startPos) {
              const anchorX = anchorActor.startPos.x;
              const anchorY = anchorActor.startPos.y;
              const dir = (actor.popup.direction || "right").toLowerCase();
              let fromX = anchorX + 90;
              let fromY = anchorY;

              if (dir === "left") {
                fromX = anchorX - 90;
                fromY = anchorY;
              } else if (dir === "top" || dir === "above" || dir === "up") {
                fromX = anchorX;
                fromY = anchorY - 80;
              } else if (dir === "bottom" || dir === "below" || dir === "down") {
                fromX = anchorX;
                fromY = anchorY + 80;
              } else {
                // "right"
                fromX = anchorX + 90;
                fromY = anchorY;
              }

              actor.popup.from = { x: fromX, y: fromY };
              actor.popup.to = { ...(actor.startPos || { x: 640, y: 360 }) };
              actor.popup.durationMs = 950;
              actor.popup.active = true;
            }
          }
        });

        let durationMs;
        let voiceCues = [];
        // ALL slides (including those with a heading) now use the full actor timeline.
        // The heading actor is drawn as a banner and does not consume the whole slide's time budget.
        {
          // Compute sequential actor timeline:
          // heading actor gets startMs=0, then other actors stagger in sequence.
          let runningMs = 250;
          sc.actors.forEach((actor, aIdx) => {
            // Heading actor appears immediately and stays for the whole slide — no time budget consumed
            if (actor.isHeading) {
              actor.startMs = 0;
              actor.endMs = 0;
              return;
            }

            actor.startMs = runningMs;

            if (actor.isChecklist) {
              computeChecklistTimeline(actor);
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isList) {
              computeListTimeline(actor);
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isMindMap) {
              computeMindMapTimeline(actor);
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isPara) {
              computeParaTimeline(actor);
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isCompare || actor.isTimelineLayout || actor.isProviso || actor.isTable || actor.isCase || actor.isFlow || actor.isFormulaLayout || actor.isTrap || actor.isBento || actor.isComputationLayout || actor.isThreshold || actor.isLeastOf || actor.isJourney || actor.isMatrix || actor.isAmendment || actor.isWaterfall) {
              computeSequentialLayoutTimeline(actor, "items");
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isCalculation) {
              computeCalculationMultipleTimeline(actor);
              actor.endMs = actor.totalTimelineMs || (actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            if (actor.isCalculationSingle) {
              computeCalculationSingleTimeline(actor);
              actor.endMs = (actor.formulaData && actor.formulaData.maxIntroMs ? actor.formulaData.maxIntroMs + 1200 : actor.startMs + 3500);
              runningMs = actor.endMs + 350;
              return;
            }

            // Regular shape / actor
            const words = actor.dialogue ? actor.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
            const speechMs = words > 0 ? Math.max(2600, Math.ceil(words * 400) + 800) : (sc.dialogue ? 2400 : 1800);

            // Motion span relative to this actor's startMs
            let motionSpanMs = 0;
            if (actor.motion && actor.motion.hasMotion) {
              const motionDelay = (actor.motion.rawDelayMs !== undefined) ? actor.motion.rawDelayMs : 1000;
              const motionDur = (actor.motion.durationMs !== undefined) ? actor.motion.durationMs : 1500;
              actor.motion.startMs = actor.startMs + motionDelay;
              actor.motion.endMs = actor.motion.startMs + motionDur;
              motionSpanMs = motionDelay + motionDur + 400;
            }

            const activeSpan = Math.max(speechMs, motionSpanMs, 2200);
            actor.endMs = actor.startMs + activeSpan;
            runningMs = actor.endMs + 350; // brief breathing gap before next shape appears
          });

          // Build unified chronological voice cues list for this scene
          sc.actors.forEach((actor, aIdx) => {
            if (actor.isList) {
              if (actor.items) {
                actor.items.forEach((it, iIdx) => {
                  if (it.dialogue) {
                    voiceCues.push({
                      id: `s${sIdx}_a${aIdx}_list_item_${iIdx}`,
                      startMs: it.startMs,
                      dialogue: it.dialogue,
                      label: it.text
                    });
                  }
                });
              }
            } else if (actor.isChecklist) {
              if (actor.items) {
                actor.items.forEach((it, iIdx) => {
                  if (it.dialogue) {
                    voiceCues.push({
                      id: `s${sIdx}_a${aIdx}_item_${iIdx}`,
                      startMs: it.startMs,
                      dialogue: it.dialogue,
                      label: it.text
                    });
                  }
                });
              }
              if (actor.gateItem && actor.gateItem.dialogue) {
                voiceCues.push({
                  id: `s${sIdx}_a${aIdx}_gate`,
                  startMs: actor.gateItem.startMs,
                  dialogue: actor.gateItem.dialogue,
                  label: actor.gateItem.text
                });
              }
            } else if (actor.isMindMap) {
              if (actor.nodes) {
                actor.nodes.forEach((node, nIdx) => {
                  if (node.dialogue) {
                    voiceCues.push({
                      id: `s${sIdx}_a${aIdx}_node_${node.code || nIdx}`,
                      startMs: node.startMs,
                      dialogue: node.dialogue,
                      label: node.text
                    });
                  }
                });
              }
            } else if (actor.isPara || actor.isCompare || actor.isTimelineLayout || actor.isProviso || actor.isTable || actor.isCase || actor.isFlow || actor.isFormulaLayout || actor.isTrap || actor.isBento || actor.isComputationLayout || actor.isThreshold || actor.isLeastOf || actor.isJourney || actor.isMatrix || actor.isAmendment || actor.isWaterfall) {
              if (actor.headingDialogue) {
                voiceCues.push({
                  id: `s${sIdx}_a${aIdx}_layout_heading`,
                  startMs: actor.headingStartMs || actor.startMs || 0,
                  dialogue: actor.headingDialogue,
                  label: actor.heading || "Heading"
                });
              }
              const seqList = actor.paragraphs || actor.items || [];
              seqList.forEach((it, idx) => {
                if (it.dialogue) {
                  voiceCues.push({
                    id: `s${sIdx}_a${aIdx}_item_${idx}`,
                    startMs: it.startMs,
                    dialogue: it.dialogue,
                    label: it.basis || it.dateLabel || it.kind || it.stage || `Item ${idx + 1}`
                  });
                }
              });
            } else if (actor.isCalculation) {
              if (actor.items) {
                actor.items.forEach((it, iIdx) => {
                  if (it.dialogue) {
                    voiceCues.push({
                      id: `s${sIdx}_a${aIdx}_row_${iIdx}`,
                      startMs: it.startMs,
                      dialogue: it.dialogue,
                      label: it.text
                    });
                  }
                });
              }
            } else if (actor.isCalculationSingle) {
              if (actor.formulaData && actor.formulaData.terms) {
                actor.formulaData.terms.forEach((term, tIdx) => {
                  if (term.dialogue) {
                    voiceCues.push({
                      id: `s${sIdx}_a${aIdx}_term_${term.id !== undefined ? term.id : tIdx}`,
                      startMs: term.introTimeMs,
                      dialogue: term.dialogue,
                      label: term.text
                    });
                  }
                });
              }
            } else {
              if (actor.dialogue) {
                voiceCues.push({
                  id: `s${sIdx}_a${aIdx}`,
                  startMs: actor.startMs || 0,
                  dialogue: actor.dialogue,
                  label: actor.textLabel || actor.titleText || `Actor ${aIdx}`
                });
              }
            }
          });

          // Sort voice cues chronologically
          voiceCues.sort((a, b) => a.startMs - b.startMs);

          const maxActorEndMs = sc.actors.reduce((acc, a) => {
            const end = a.endMs || (a.motion && a.motion.hasMotion ? a.motion.endMs : 3000);
            return Math.max(acc, end);
          }, 3000);

          const words = sc.dialogue ? sc.dialogue.trim().split(/\s+/).filter(Boolean).length : 0;
          const speechNeededMs = words > 0 ? (Math.ceil((words * 360) / 0.65) + 1200) : 0;

          // Accommodate calculation staggered timing, actor motion, speech needed, and settle hold
          const requiredActiveMs = Math.max(maxActorEndMs + 800, runningMs, 3200);
          durationMs = Math.max(5000, Math.ceil(requiredActiveMs / 0.65), speechNeededMs);
        }
        return {
          id: sIdx + 1,
          tab_title: sc.tab_title || `Scene ${sIdx + 1}`,
          hide_chrome: true,
          layout_archetype: "layout_full_canvas",
          layout_payload: {},
          dialogue: sc.dialogue || "",
          duration_ms: durationMs,
          lines: [
            {
              line_num: 1,
              sentence: sc.dialogue || "",
              line_title: "",
              duration_ms: durationMs,
              action_type: "custom_script_engine",
              action_payload: {
                actors: sc.actors,
                voiceCues: voiceCues,
                duration_ms: durationMs
              }
            }
          ]
        };
      })
    };
  }

  /* ==========================================================================
     PICTORIAL VECTOR SILHOUETTE & CHARACTER AVATAR RENDERERS
     Pure Canvas 2D Vector Silhouettes (Man, Woman, Car, Clothes, Buildings, etc.)
     ========================================================================== */

  /**
   * Floating label chip underneath the pictorial silhouette
   */
  function drawFloatingLabelChip(ctx, text, category, accentTheme, themeColors) {
    if (!text) return;
    ctx.save();
    ctx.translate(0, 36);

    ctx.font = "700 13.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif";
    const rawW = ctx.measureText(text).width;

    // Check if it fits on a single line comfortably (up to 240px wide)
    const maxSingleLineW = 230;
    let lines = [];

    if (rawW <= maxSingleLineW) {
      lines = [text];
    } else {
      // Split into 2 lines cleanly using word wrap
      const words = text.trim().split(/\s+/);
      let cur = "";
      for (let i = 0; i < words.length; i++) {
        const test = cur ? `${cur} ${words[i]}` : words[i];
        if (ctx.measureText(test).width <= maxSingleLineW) {
          cur = test;
        } else {
          if (cur) lines.push(cur);
          cur = words[i];
          if (lines.length === 1) {
            const remaining = words.slice(i).join(" ");
            lines.push(remaining);
            cur = "";
            break;
          }
        }
      }
      if (cur && lines.length < 2) {
        lines.push(cur);
      }
    }

    // Determine actual measured width of the lines
    let maxLineWidth = 0;
    lines.forEach(l => {
      const w = ctx.measureText(l).width;
      if (w > maxLineWidth) maxLineWidth = w;
    });

    const isMultiLine = lines.length > 1;
    const padH = 24;
    const chipW = Math.max(110, Math.min(300, maxLineWidth + padH));
    const lineHeight = 15;
    const chipH = isMultiLine ? 44 : 30;
    const chipX = -chipW / 2;
    const chipY = 0;

    // Drop shadow
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    // Container
    ctx.fillStyle = themeColors.bgCard || "#FFFFFF";
    ctx.strokeStyle = accentTheme.border || "#CBD5E1";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, chipW, chipH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = "transparent";

    // Category / Role Tag on top of chip
    if (category) {
      const catText = category.toUpperCase();
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      const catW = ctx.measureText(catText).width + 12;
      const catH = 14;
      const catX = -catW / 2;
      const catY = -7;

      ctx.fillStyle = accentTheme.light || "#EEF2FF";
      ctx.strokeStyle = accentTheme.border || "#C7D2FE";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(catX, catY, catW, catH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accentTheme.main || "#4F46E5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(catText, 0, 0);
    }

    // Main Text Label - Vertically and Horizontally Centered
    ctx.font = "700 13.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif";
    ctx.fillStyle = themeColors.textPrimary || "#0F172A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (isMultiLine) {
      const startY = chipY + (chipH / 2) - (lineHeight / 2) + 1;
      ctx.fillText(lines[0], 0, startY);
      ctx.fillText(lines[1], 0, startY + lineHeight);
    } else {
      ctx.fillText(lines[0], 0, chipY + chipH / 2 + 1);
    }

    ctx.restore();
  }

  /**
   * Character Silhouette: Man / Professional Male Avatar
   */
  function drawManShape(ctx, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    const r = 30;
    // Glow / shadow
    ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const bgGrad = ctx.createLinearGradient(0, -r, 0, r);
    bgGrad.addColorStop(0, accentTheme.light || "#EEF2FF");
    bgGrad.addColorStop(1, "#FFFFFF");
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = accentTheme.main || "#4F46E5";
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = "transparent";

    // Clip to circle boundary
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.clip();

    // 1. Torso / Shoulders (Dark Navy Suit)
    ctx.fillStyle = accentTheme.dark || "#1E293B";
    ctx.beginPath();
    ctx.moveTo(-24, 30);
    ctx.quadraticCurveTo(-22, 10, -9, 8);
    ctx.lineTo(9, 8);
    ctx.quadraticCurveTo(22, 10, 24, 30);
    ctx.closePath();
    ctx.fill();

    // 2. Collar & Tie
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(-7, 8);
    ctx.lineTo(0, 18);
    ctx.lineTo(7, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentTheme.main || "#4F46E5";
    ctx.beginPath();
    ctx.moveTo(-3, 11);
    ctx.lineTo(3, 11);
    ctx.lineTo(4, 23);
    ctx.lineTo(0, 27);
    ctx.lineTo(-4, 23);
    ctx.closePath();
    ctx.fill();

    // Suit Lapel outlines
    ctx.strokeStyle = accentTheme.border || "#94A3B8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, 8); ctx.lineTo(-3, 21);
    ctx.moveTo(9, 8); ctx.lineTo(3, 21);
    ctx.stroke();

    // 3. Neck
    ctx.fillStyle = "#FBD5BD";
    ctx.fillRect(-4, 1, 8, 8);

    // 4. Head Oval
    ctx.beginPath();
    ctx.ellipse(0, -5, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Stylized Male Hair Profile
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.quadraticCurveTo(-10, -17, 0, -17);
    ctx.quadraticCurveTo(10, -17, 10, -4);
    ctx.quadraticCurveTo(8, -12, 3, -13);
    ctx.quadraticCurveTo(-5, -14, -10, -5);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // restore clip
    ctx.restore();
  }

  /**
   * Character Silhouette: Woman / Professional Female Avatar
   */
  function drawWomanShape(ctx, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    const r = 30;
    ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const bgGrad = ctx.createLinearGradient(0, -r, 0, r);
    bgGrad.addColorStop(0, accentTheme.light || "#F5F3FF");
    bgGrad.addColorStop(1, "#FFFFFF");
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = accentTheme.main || "#7C3AED";
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = "transparent";

    // Clip to circle boundary
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.clip();

    // 1. Hair Background Silhouette
    ctx.fillStyle = "#451A03";
    ctx.beginPath();
    ctx.arc(0, -6, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-12, -6, 24, 22);

    // 2. Torso / Professional Blazer
    ctx.fillStyle = accentTheme.dark || "#581C87";
    ctx.beginPath();
    ctx.moveTo(-22, 30);
    ctx.quadraticCurveTo(-20, 11, -8, 9);
    ctx.lineTo(8, 9);
    ctx.quadraticCurveTo(20, 11, 22, 30);
    ctx.closePath();
    ctx.fill();

    // Blouse Neckline
    ctx.fillStyle = accentTheme.light || "#EDE9FE";
    ctx.beginPath();
    ctx.moveTo(-6, 9);
    ctx.quadraticCurveTo(0, 19, 6, 9);
    ctx.closePath();
    ctx.fill();

    // Gold Pendant Necklace
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 9, 5, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(0, 14, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 3. Neck
    ctx.fillStyle = "#FDE2D2";
    ctx.fillRect(-3.5, 2, 7, 8);

    // 4. Head Oval
    ctx.beginPath();
    ctx.ellipse(0, -5, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Stylized Front Hair with side locks
    ctx.fillStyle = "#451A03";
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.quadraticCurveTo(-9, -16, 0, -16);
    ctx.quadraticCurveTo(9, -16, 9, -5);
    ctx.quadraticCurveTo(6, -12, 2, -13);
    ctx.quadraticCurveTo(-4, -14, -9, -5);
    ctx.closePath();
    ctx.fill();

    // Side hair curls falling down
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.quadraticCurveTo(-11, 4, -7, 10);
    ctx.lineTo(-6, 10);
    ctx.quadraticCurveTo(-9, 3, -7, -5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(9, -5);
    ctx.quadraticCurveTo(11, 4, 7, 10);
    ctx.lineTo(6, 10);
    ctx.quadraticCurveTo(9, 3, 7, -5);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // restore clip
    ctx.restore();
  }

  /**
   * Vehicle Silhouette: Sleek Passenger Car
   */
  function drawCarShape(ctx, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -10);

    // Ground Contact Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
    ctx.beginPath();
    ctx.ellipse(0, 18, 42, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const carColor = accentTheme.main || "#0284C7";
    const carDark = accentTheme.dark || "#0369A1";

    // 1. Car Body Contour
    ctx.beginPath();
    ctx.moveTo(-38, 10);
    ctx.lineTo(-39, 4);
    ctx.quadraticCurveTo(-37, -1, -26, -2);
    ctx.quadraticCurveTo(-14, -4, -8, -17);
    ctx.lineTo(14, -17);
    ctx.quadraticCurveTo(24, -16, 32, -2);
    ctx.lineTo(39, 0);
    ctx.quadraticCurveTo(42, 3, 41, 10);
    ctx.lineTo(31, 10);
    ctx.arc(22, 10, 9, 0, Math.PI, true);
    ctx.lineTo(-13, 10);
    ctx.arc(-22, 10, 9, 0, Math.PI, true);
    ctx.lineTo(-38, 10);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(0, -17, 0, 10);
    bodyGrad.addColorStop(0, carColor);
    bodyGrad.addColorStop(1, carDark);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = carDark;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 2. Windows with light reflection
    ctx.fillStyle = "#E0F2FE";
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1;

    // Front Window
    ctx.beginPath();
    ctx.moveTo(-6, -15);
    ctx.lineTo(-16, -4);
    ctx.lineTo(-2, -4);
    ctx.lineTo(-2, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rear Window
    ctx.beginPath();
    ctx.moveTo(1, -15);
    ctx.lineTo(1, -4);
    ctx.lineTo(26, -4);
    ctx.lineTo(13, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // B-Pillar
    ctx.fillStyle = carDark;
    ctx.fillRect(-2, -15, 3, 11);

    // 3. Headlight & Taillight
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(-38, 3, 4, 3);

    ctx.fillStyle = "#EF4444";
    ctx.fillRect(38, 2, 3, 4);

    // Door crease line & handles
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(26, 2);
    ctx.stroke();

    ctx.fillStyle = "#CBD5E1";
    ctx.fillRect(-6, 0, 4, 1.5);
    ctx.fillRect(10, 0, 4, 1.5);

    // 4. Wheels
    function drawCarWheel(wx, wy) {
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.arc(wx, wy, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#E2E8F0";
      ctx.strokeStyle = "#64748B";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(wx, wy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCarWheel(-22, 10);
    drawCarWheel(22, 10);

    ctx.restore();
  }

  /**
   * Heavy Freight Truck Silhouette
   */
  function drawTruckShape(ctx, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -10);

    // Ground Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
    ctx.beginPath();
    ctx.ellipse(0, 18, 48, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cargo Container Body
    const cargoGrad = ctx.createLinearGradient(0, -18, 0, 10);
    cargoGrad.addColorStop(0, accentTheme.light || "#EEF2FF");
    cargoGrad.addColorStop(1, accentTheme.border || "#C7D2FE");
    ctx.fillStyle = cargoGrad;
    ctx.strokeStyle = accentTheme.main || "#4F46E5";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-44, -18, 54, 28, [4, 4, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Vertical ribbed container lines
    ctx.strokeStyle = "rgba(79, 70, 229, 0.25)";
    ctx.lineWidth = 1.2;
    for (let x = -36; x < 6; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, -16);
      ctx.lineTo(x, 8);
      ctx.stroke();
    }

    // Cab (Cabin)
    ctx.fillStyle = accentTheme.main || "#4F46E5";
    ctx.strokeStyle = accentTheme.dark || "#3730A3";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(10, -10);
    ctx.lineTo(26, -10);
    ctx.lineTo(38, -2);
    ctx.lineTo(42, 3);
    ctx.lineTo(42, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cab Windshield
    ctx.fillStyle = "#E0F2FE";
    ctx.beginPath();
    ctx.moveTo(25, -8);
    ctx.lineTo(35, -2);
    ctx.lineTo(25, -2);
    ctx.closePath();
    ctx.fill();

    // Headlight
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(40, 4, 3, 4);

    // Wheels
    function drawTruckWheel(wx, wy) {
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.arc(wx, wy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#CBD5E1";
      ctx.beginPath();
      ctx.arc(wx, wy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawTruckWheel(-32, 11);
    drawTruckWheel(-18, 11);
    drawTruckWheel(28, 11);

    ctx.restore();
  }

  /**
   * Clothes & Textiles Silhouette: Tailored Suit Blazer or Folded Fabric Drape
   */
  function drawClothesShape(ctx, subType, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    const isFabric = subType.includes("cloth") || subType.includes("fabric") || subType.includes("textile");

    if (isFabric) {
      // Folded Textile Bolt Roll with hanging cloth drape
      const mainCol = accentTheme.main || "#D97706";
      const lightCol = accentTheme.light || "#FEF3C7";
      const darkCol = accentTheme.dark || "#92400E";

      // 1. Spool / Roll of Cloth at top
      ctx.fillStyle = lightCol;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -16, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = darkCol;
      ctx.beginPath();
      ctx.ellipse(-14, -16, 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Cascading Fabric Drape
      const drapeGrad = ctx.createLinearGradient(0, -16, 0, 20);
      drapeGrad.addColorStop(0, mainCol);
      drapeGrad.addColorStop(1, darkCol);
      ctx.fillStyle = drapeGrad;
      ctx.strokeStyle = darkCol;
      ctx.beginPath();
      ctx.moveTo(-26, -16);
      ctx.quadraticCurveTo(-28, 6, -22, 20);
      ctx.quadraticCurveTo(-10, 24, 0, 18);
      ctx.quadraticCurveTo(10, 22, 22, 20);
      ctx.quadraticCurveTo(28, 4, 26, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Woven Texture Lines
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let y = -8; y <= 12; y += 6) {
        ctx.beginPath();
        ctx.moveTo(-22, y);
        ctx.lineTo(22, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Selvedge golden border
      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, 20);
      ctx.quadraticCurveTo(-10, 24, 0, 18);
      ctx.quadraticCurveTo(10, 22, 22, 20);
      ctx.stroke();

    } else {
      // Tailored Suit Coat / Garment
      const mainCol = accentTheme.main || "#059669";
      const darkCol = accentTheme.dark || "#065F46";

      // Hanger hook
      ctx.strokeStyle = "#94A3B8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -22, 4, Math.PI * 0.8, Math.PI * 2.2);
      ctx.lineTo(0, -16);
      ctx.stroke();

      // Coat Silhouette
      ctx.fillStyle = mainCol;
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.lineTo(-28, 12);
      ctx.lineTo(-20, 12);
      ctx.lineTo(-16, 2);
      ctx.lineTo(-18, 20);
      ctx.lineTo(18, 20);
      ctx.lineTo(16, 2);
      ctx.lineTo(20, 12);
      ctx.lineTo(28, 12);
      ctx.lineTo(24, -14);
      ctx.lineTo(10, -16);
      ctx.lineTo(0, -10);
      ctx.lineTo(-10, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lapels
      ctx.fillStyle = darkCol;
      ctx.beginPath();
      ctx.moveTo(-10, -16); ctx.lineTo(-2, 4); ctx.lineTo(0, 4); ctx.lineTo(0, -10); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, -16); ctx.lineTo(2, 4); ctx.lineTo(0, 4); ctx.lineTo(0, -10); ctx.closePath(); ctx.fill();

      // Shirt / Tie peek
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();

      // Gold Buttons
      ctx.fillStyle = "#F59E0B";
      ctx.beginPath();
      ctx.arc(0, 8, 1.8, 0, Math.PI * 2);
      ctx.arc(0, 14, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Pocket welt
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(7, 6); ctx.lineTo(13, 6); ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Building Silhouette: Factory, Court, Store, or Office Tower
   */
  function drawBuildingShape(ctx, subType, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    const isFactory = subType.includes("factory") || subType.includes("repair") || subType.includes("auto");
    const isCourt = subType.includes("court");
    const isStore = subType.includes("store") || subType.includes("shop");

    if (isFactory) {
      // Sawtooth Industrial Factory with Chimney
      const mainCol = accentTheme.main || "#4F46E5";
      const lightCol = accentTheme.light || "#EEF2FF";

      // Chimney with Smoke
      ctx.fillStyle = "#64748B";
      ctx.fillRect(16, -26, 8, 16);
      ctx.fillStyle = "rgba(203, 213, 225, 0.7)";
      ctx.beginPath();
      ctx.arc(18, -30, 4, 0, Math.PI * 2);
      ctx.arc(23, -33, 5, 0, Math.PI * 2);
      ctx.arc(28, -36, 6, 0, Math.PI * 2);
      ctx.fill();

      // Factory Body with Sawtooth Roof
      ctx.fillStyle = lightCol;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-28, 18);
      ctx.lineTo(-28, -4);
      ctx.lineTo(-14, -16);
      ctx.lineTo(-14, -4);
      ctx.lineTo(0, -16);
      ctx.lineTo(0, -4);
      ctx.lineTo(14, -16);
      ctx.lineTo(14, -4);
      ctx.lineTo(28, -4);
      ctx.lineTo(28, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shutter Door
      ctx.fillStyle = mainCol;
      ctx.fillRect(-10, 2, 20, 16);
      ctx.strokeStyle = lightCol;
      ctx.lineWidth = 1;
      for (let y = 6; y < 18; y += 4) {
        ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(10, y); ctx.stroke();
      }

      // Windows
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(-22, 2, 8, 8);
      ctx.fillRect(14, 2, 8, 8);

    } else if (isCourt) {
      // Classical Courthouse Pediment & Pillars
      const colColor = accentTheme.main || "#D97706";
      ctx.fillStyle = accentTheme.light || "#FEF3C7";
      ctx.strokeStyle = colColor;
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(-28, -8); ctx.lineTo(0, -22); ctx.lineTo(28, -8); ctx.closePath();
      ctx.fill(); ctx.stroke();

      if (window.ICONS) {
        window.ICONS.draw(ctx, "scale", 0, -13, 10, colColor, 1);
      }

      ctx.fillStyle = colColor;
      ctx.fillRect(-22, -6, 5, 18);
      ctx.fillRect(-9, -6, 5, 18);
      ctx.fillRect(4, -6, 5, 18);
      ctx.fillRect(17, -6, 5, 18);

      ctx.fillStyle = accentTheme.border || "#FDE68A";
      ctx.strokeStyle = colColor;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-26, 12, 52, 4); ctx.strokeRect(-26, 12, 52, 4);
      ctx.fillRect(-30, 16, 60, 4); ctx.strokeRect(-30, 16, 60, 4);

    } else if (isStore) {
      // Commercial Store with Striped Awning
      const storeCol = accentTheme.main || "#059669";
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = storeCol;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-24, -6, 48, 24);
      ctx.fillRect(-24, -6, 48, 24);

      // Striped Awning
      const stripeW = 9;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? storeCol : "#FFFFFF";
        ctx.fillRect(-27 + i * stripeW, -18, stripeW, 12);
        ctx.strokeStyle = storeCol;
        ctx.lineWidth = 1;
        ctx.strokeRect(-27 + i * stripeW, -18, stripeW, 12);
      }

      ctx.fillStyle = "#E0F2FE";
      ctx.fillRect(-20, 0, 16, 14);
      ctx.strokeStyle = "#94A3B8";
      ctx.strokeRect(-20, 0, 16, 14);

      ctx.fillStyle = storeCol;
      ctx.fillRect(4, 0, 14, 18);

    } else {
      // Modern Corporate Office Tower
      const mainCol = accentTheme.main || "#4F46E5";
      ctx.fillStyle = accentTheme.light || "#EEF2FF";
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-20, -22, 40, 40);
      ctx.strokeRect(-20, -22, 40, 40);

      // Antenna
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -30); ctx.stroke();

      // Window Matrix
      ctx.fillStyle = mainCol;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillRect(-15 + c * 11, -16 + r * 7, 7, 4);
        }
      }

      ctx.fillStyle = "#0F172A";
      ctx.fillRect(-6, 10, 12, 8);
    }

    ctx.restore();
  }

  /**
   * Goods / Cargo Box Silhouette
   */
  function drawGoodsBoxShape(ctx, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -12);

    const topCol = "#FDE68A";
    const frontCol = "#F59E0B";
    const sideCol = "#D97706";

    // 1. Top Face
    ctx.fillStyle = topCol;
    ctx.strokeStyle = sideCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(24, -8); ctx.lineTo(0, 2); ctx.lineTo(-24, -8); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 2. Left Front Face
    ctx.fillStyle = frontCol;
    ctx.beginPath();
    ctx.moveTo(-24, -8); ctx.lineTo(0, 2); ctx.lineTo(0, 24); ctx.lineTo(-24, 14); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 3. Right Front Face
    ctx.fillStyle = sideCol;
    ctx.beginPath();
    ctx.moveTo(0, 2); ctx.lineTo(24, -8); ctx.lineTo(24, 14); ctx.lineTo(0, 24); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Shipping Tape
    ctx.fillStyle = "rgba(180, 83, 9, 0.45)";
    ctx.beginPath();
    ctx.moveTo(0, -18); ctx.lineTo(0, 2); ctx.lineTo(0, 24); ctx.stroke();

    // Fragile Stamp
    ctx.fillStyle = "#78350F";
    ctx.fillRect(-16, 2, 8, 5);

    ctx.restore();
  }

  /**
   * Legal & Financial Symbol Silhouette: Scale, Gavel, Deed, Money
   */
  function drawLegalSymbolShape(ctx, subType, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    if (subType.includes("gavel")) {
      const woodCol = accentTheme.main || "#B45309";
      const brassCol = "#FDE047";

      // Sound Block Base
      ctx.fillStyle = "#78350F";
      ctx.beginPath();
      ctx.ellipse(0, 16, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 16, 32, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(-0.35);

      ctx.fillStyle = woodCol;
      ctx.beginPath();
      ctx.roundRect(-16, -8, 32, 16, 3);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = brassCol;
      ctx.fillRect(-14, -8, 3, 16);
      ctx.fillRect(11, -8, 3, 16);

      ctx.fillStyle = woodCol;
      ctx.beginPath();
      ctx.roundRect(-3, 8, 6, 26, 3);
      ctx.fill(); ctx.stroke();

      ctx.restore();

    } else if (subType.includes("document") || subType.includes("contract") || subType.includes("deed")) {
      const bgCol = "#FFFFFF";
      const borderCol = accentTheme.border || "#CBD5E1";

      ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      ctx.fillStyle = bgCol;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-20, -22); ctx.lineTo(12, -22); ctx.lineTo(20, -14); ctx.lineTo(20, 20); ctx.lineTo(-20, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.shadowColor = "transparent";

      ctx.fillStyle = "#E2E8F0";
      ctx.beginPath();
      ctx.moveTo(12, -22); ctx.lineTo(12, -14); ctx.lineTo(20, -14); ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = "#94A3B8";
      ctx.lineWidth = 1.5;
      for (let y = -10; y <= 8; y += 5) {
        ctx.beginPath(); ctx.moveTo(-14, y); ctx.lineTo(14, y); ctx.stroke();
      }

      ctx.fillStyle = "#DC2626";
      ctx.beginPath();
      ctx.arc(8, 14, 5, 0, Math.PI * 2);
      ctx.fill();

    } else if (subType.includes("money") || subType.includes("cash") || subType.includes("currency")) {
      const coinGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      coinGrad.addColorStop(0, "#FEF08A");
      coinGrad.addColorStop(1, "#EAB308");

      ctx.shadowColor = "rgba(234, 179, 8, 0.3)";
      ctx.shadowBlur = 10;

      ctx.fillStyle = coinGrad;
      ctx.strokeStyle = "#CA8A04";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.shadowColor = "transparent";

      ctx.strokeStyle = "#FEF9C3";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#713F12";
      ctx.font = "800 20px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("₹", 0, 1);

    } else {
      const brassCol = accentTheme.main || "#4F46E5";
      ctx.strokeStyle = brassCol;
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(-16, 20); ctx.lineTo(16, 20);
      ctx.moveTo(0, 20); ctx.lineTo(0, -18);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-22, -14); ctx.lineTo(22, -14);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-22, -14); ctx.lineTo(-26, -2);
      ctx.moveTo(-22, -14); ctx.lineTo(-18, -2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(-22, -2, 6, 0, Math.PI); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(22, -14); ctx.lineTo(18, -2);
      ctx.moveTo(22, -14); ctx.lineTo(26, -2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(22, -2, 6, 0, Math.PI); ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Generic Styled Badge with Icon
   */
  function drawGenericBadgeShape(ctx, iconName, accentTheme, themeColors) {
    ctx.save();
    ctx.translate(0, -14);

    const r = 28;
    ctx.shadowColor = "rgba(15, 23, 42, 0.1)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = accentTheme.light || "#EEF2FF";
    ctx.strokeStyle = accentTheme.main || "#4F46E5";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = "transparent";

    if (window.ICONS) {
      window.ICONS.draw(ctx, iconName || "package", 0, 0, 26, accentTheme.main, 1.8);
    }

    ctx.restore();
  }

  /**
   * Vector Sign Badge Renderer (+, -, =, ×, ÷) with vivid 3D gradient theme colors and drop shadow
   */
  function drawSignBadge(ctx, signStr, signType, cx, cy, r, scale = 1.0) {
    ctx.save();
    ctx.translate(cx, cy);
    if (scale !== 1.0) {
      ctx.scale(scale, scale);
    }

    let gradTop = "#6366F1";
    let gradBot = "#4338CA";
    let shadowCol = "rgba(79, 70, 229, 0.4)";
    let signChar = signStr || "+";

    if (signChar === "+" || signType === "add") {
      gradTop = "#34D399";
      gradBot = "#059669";
      shadowCol = "rgba(16, 185, 129, 0.45)";
      signChar = "+";
    } else if (signChar === "−" || signChar === "-" || signType === "deduct") {
      gradTop = "#F87171";
      gradBot = "#DC2626";
      shadowCol = "rgba(239, 68, 68, 0.45)";
      signChar = "−";
    } else if (signChar === "=" || signType === "total") {
      gradTop = "#818CF8";
      gradBot = "#4F46E5";
      shadowCol = "rgba(99, 102, 241, 0.5)";
      signChar = "=";
    } else if (signChar === "×" || signChar === "*" || signChar === "x" || signType === "multiply") {
      gradTop = "#FBBF24";
      gradBot = "#D97706";
      shadowCol = "rgba(245, 158, 11, 0.45)";
      signChar = "×";
    } else if (signChar === "÷" || signChar === "/" || signType === "divide") {
      gradTop = "#A78BFA";
      gradBot = "#7C3AED";
      shadowCol = "rgba(139, 92, 246, 0.45)";
      signChar = "÷";
    }

    // Outer subtle shadow for 3D depth
    ctx.shadowColor = shadowCol;
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;

    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, gradTop);
    grad.addColorStop(1, gradBot);

    // Outer circle
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle inner highlight ring
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.75, 0, Math.PI * 2);
    ctx.stroke();

    // White glyph with crisp clarity
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 14px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textOffsetY = (signChar === "−" || signChar === "=") ? -0.5 : 0.5;
    ctx.fillText(signChar, 0, textOffsetY);

    ctx.restore();
  }

  /**
   * Renders the Calculation Multiple Shape:
   * Executive multi-layer fintech card with vibrant top gradient ribbon,
   * color-coded row containers (+ emerald, - crimson, = executive midnight indigo),
   * live counting odometer roll, and pixel-perfect statutory double underline.
   */
  function drawCalculationMultipleShape(ctx, actor, timeMs, durationMs, themeColors, isSettle, isSolo = false) {
    if (!actor.totalTimelineMs) {
      computeCalculationMultipleTimeline(actor);
    }
    const items = actor.items || [];
    const n = items.length;
    if (n === 0) return;

    const STAGE_W = 1280;
    const STAGE_H = 720;
    const hasHeading = actor.textLabel && actor.textLabel !== "Statutory Computation";
    const hasAnyTotal = items.some(it => it.sign === "=" || it.signType === "total" || it.sign === "total");

    let rowH = 48;
    let rowGap = 4;
    let headH = hasHeading ? 54 : 16;
    let padTop = 10;
    let padB = 18;
    let totalExtraGap = hasAnyTotal ? 8 : 0;
    let cardW, cardH, uiScale = 1.0;

    if (isSolo) {
      // Solo calculation shape on slide: cover 80% of the 1280x720 presentation screen (1024 x 576)
      cardW = Math.round(STAGE_W * 0.80);
      cardH = Math.round(STAGE_H * 0.80);
      headH = hasHeading ? 74 : 24;
      padTop = 16;
      padB = 24;
      rowGap = 8;
      totalExtraGap = hasAnyTotal ? 14 : 0;
      const availRowH = cardH - headH - padTop - padB - ((n - 1) * rowGap) - totalExtraGap;
      rowH = Math.max(34, Math.floor(availRowH / n));
      uiScale = Math.min(1.42, Math.max(0.95, rowH / 52));
    } else {
      cardH = headH + padTop + (n * rowH) + ((n - 1) * rowGap) + totalExtraGap + padB;
      // Measure maximum text width for dynamic card sizing
      ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
      let maxTextW = 200;
      items.forEach(it => {
        const w = ctx.measureText(it.text || "").width;
        if (w > maxTextW) maxTextW = w;
      });
      cardW = Math.max(540, Math.min(680, maxTextW + 270));
    }

    // Clamp coordinates to stay completely within the 1280x720 canvas with 36px margin
    const margin = 36;

    let cx = isSolo ? (STAGE_W / 2) : actor.startPos.x;
    let cy = isSolo ? (STAGE_H / 2) : actor.startPos.y;

    if (cx - cardW / 2 < margin) {
      cx = margin + cardW / 2;
    } else if (cx + cardW / 2 > STAGE_W - margin) {
      cx = STAGE_W - margin - cardW / 2;
    }

    if (cy - cardH / 2 < margin) {
      cy = margin + cardH / 2;
    } else if (cy + cardH / 2 > STAGE_H - margin) {
      cy = STAGE_H - margin - cardH / 2;
    }

    ctx.save();
    ctx.translate(cx, cy);

    const cardX = -cardW / 2;
    const cardY = -cardH / 2;
    const cardRadius = 20;

    // 1. Outer Card Container (with refined multi-layered editorial shadow)
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
    ctx.fill();
    ctx.restore();

    // Delicate Crisp Card Border
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
    ctx.stroke();

    // 2. Subtle Executive Top Accent Bar (Slate -> Indigo)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, 3.5, [cardRadius, cardRadius, 0, 0]);
    ctx.clip();
    const topRibbon = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topRibbon.addColorStop(0, "#0F172A");
    topRibbon.addColorStop(0.5, "#334155");
    topRibbon.addColorStop(1, "#4F46E5");
    ctx.fillStyle = topRibbon;
    ctx.fillRect(cardX, cardY, cardW, 3.5);
    ctx.restore();

    // 3. Custom Heading (if provided via prompt)
    if (hasHeading) {
      const headFontSize = Math.round(13.5 * uiScale);
      ctx.font = `700 ${headFontSize}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(actor.textLabel.toUpperCase(), cardX + cardW / 2, cardY + Math.round(headH * 0.45));

      // Short centered accent rule under title
      const ruleW = Math.round(36 * uiScale);
      ctx.fillStyle = "#4F46E5";
      ctx.beginPath();
      ctx.roundRect(cardX + cardW / 2 - ruleW / 2, cardY + Math.round(headH * 0.72), ruleW, 2.5, 1.25);
      ctx.fill();

      // Delicate full-width hairline divider
      ctx.strokeStyle = "#F1F5F9";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + (isSolo ? 32 : 20), cardY + headH);
      ctx.lineTo(cardX + cardW - (isSolo ? 32 : 20), cardY + headH);
      ctx.stroke();
    }

    // 4. Render Each Calculation Row Container
    const staggerStepMs = 1100;
    const itemDurMs = 900;

    items.forEach((it, i) => {
      const itemStartMs = (it.startMs !== undefined && it.startMs !== null) ? it.startMs : (400 + (i * staggerStepMs));
      
      let tRow = 1.0;
      if (!isSettle) {
        if (timeMs < itemStartMs) {
          // Has not entered yet
          return;
        }
        tRow = Math.min(1.0, Math.max(0.0, (timeMs - itemStartMs) / itemDurMs));
      }

      // Entrance animation: Smooth Fade + Subtle Lift
      const popT = isSettle ? 1.0 : Math.min(1.0, tRow / 0.55);
      const rowAlpha = isSettle ? 1.0 : popT;
      const rowScale = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(popT);
      const rowOffsetY = isSettle ? 0 : (1.0 - popT) * 6;

      // Counting animation for Amount
      const countT = isSettle ? 1.0 : window.TWEEN.ease.easeOutCubic(tRow);

      const isTotal = it.sign === "=" || it.signType === "total" || it.sign === "total";
      const isAdd = it.sign === "+" || it.signType === "add";
      const isDeduct = it.sign === "−" || it.sign === "-" || it.signType === "deduct";
      const isMultiply = it.sign === "×" || it.sign === "*" || it.sign === "x" || it.signType === "multiply";

      const rowPadX = isSolo ? 32 : 20;
      const rowX = cardX + rowPadX;
      const rowW = cardW - (rowPadX * 2);
      const extraY = isTotal ? totalExtraGap : 0;
      const ry = cardY + headH + padTop + (i * (rowH + rowGap)) + extraY;
      const rowMidY = ry + rowH / 2;

      ctx.save();
      ctx.globalAlpha = rowAlpha;

      // 4A. Row Styling: Clean Editorial Ledger vs Executive Total Bar
      if (isTotal) {
        // Deep Midnight Obsidian Bar for Total Result
        ctx.save();
        ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;

        const totalGrad = ctx.createLinearGradient(rowX, ry, rowX + rowW, ry + rowH);
        totalGrad.addColorStop(0, "#0F172A");
        totalGrad.addColorStop(1, "#1E293B");
        ctx.fillStyle = totalGrad;
        ctx.beginPath();
        ctx.roundRect(rowX, ry, rowW, rowH, 12);
        ctx.fill();
        ctx.restore();

        // Subtle inner rim highlight
        ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(rowX, ry, rowW, rowH, 12);
        ctx.stroke();
      } else {
        // Subtle hairline divider between regular ledger items (skip after last non-total before total)
        const nextIt = items[i + 1];
        const nextIsTotal = nextIt && (nextIt.sign === "=" || nextIt.signType === "total" || nextIt.sign === "total");
        if (i < n - 1 && !nextIsTotal) {
          ctx.strokeStyle = "#F1F5F9";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rowX + 8, ry + rowH + rowGap / 2);
          ctx.lineTo(rowX + rowW - 8, ry + rowH + rowGap / 2);
          ctx.stroke();
        }
      }

      // 4B. Row Content Container with smooth offset
      ctx.save();
      ctx.translate(0, rowOffsetY);

      // Refined Flat Tinted Sign Pill (No harsh neon glow)
      const glyphRadius = 11.5 * uiScale;
      const glyphX = rowX + Math.round(20 * uiScale);
      ctx.save();
      ctx.translate(glyphX, rowMidY);
      if (rowScale !== 1.0) ctx.scale(rowScale, rowScale);

      let pillFill = "#F1F5F9";
      let pillStroke = "#CBD5E1";
      let glyphColor = "#475569";
      let signChar = it.sign || "+";

      if (isTotal) {
        pillFill = "rgba(255, 255, 255, 0.12)";
        pillStroke = "rgba(255, 255, 255, 0.24)";
        glyphColor = "#F8FAFC";
        signChar = "=";
      } else if (isAdd) {
        pillFill = "#ECFDF5";
        pillStroke = "#A7F3D0";
        glyphColor = "#059669";
        signChar = "+";
      } else if (isDeduct) {
        pillFill = "#FFF1F2";
        pillStroke = "#FECDD3";
        glyphColor = "#E11D48";
        signChar = "−";
      } else if (isMultiply) {
        pillFill = "#FFFBEB";
        pillStroke = "#FDE68A";
        glyphColor = "#D97706";
        signChar = "×";
      }

      ctx.fillStyle = pillFill;
      ctx.strokeStyle = pillStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, glyphRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 ${Math.round(13.5 * uiScale)}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = glyphColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(signChar, 0, 0.5);
      ctx.restore();

      // Middle Text Label
      const labelFontSize = Math.round((isTotal ? 14.5 : 14) * uiScale);
      ctx.font = `${isTotal ? 700 : 600} ${labelFontSize}px 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = isTotal ? "#F8FAFC" : "#1E293B";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(it.text || "", rowX + Math.round(44 * uiScale), rowMidY);

      // 4C. Right Amount Display with Counting Animation (Clean Tabular Alignment)
      let displayedAmtStr = "";
      if (it.num !== null && !isNaN(it.num)) {
        const currentCount = Math.round(it.num * countT);
        displayedAmtStr = `${it.currency || "₹"} ${currentCount.toLocaleString("en-IN")}`;
      } else {
        displayedAmtStr = it.rawAmount || "";
      }

      const amtFontSize = Math.round((isTotal ? 16 : 14.5) * uiScale);
      ctx.font = `${isTotal ? 800 : 700} ${amtFontSize}px 'JetBrains Mono', monospace`;
      const amtTextW = ctx.measureText(displayedAmtStr).width;
      const amtRightX = rowX + rowW - Math.round(14 * uiScale);

      // Amount Text Color
      if (!isSettle && tRow < 1.0) {
        ctx.fillStyle = isTotal ? "#38BDF8" : "#2563EB";
      } else {
        if (isTotal) {
          ctx.fillStyle = "#6EE7B7";
        } else if (isAdd) {
          ctx.fillStyle = "#0F172A";
        } else if (isDeduct) {
          ctx.fillStyle = "#BE123C";
        } else if (isMultiply) {
          ctx.fillStyle = "#B45309";
        } else {
          ctx.fillStyle = "#334155";
        }
      }

      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(displayedAmtStr, amtRightX, isTotal ? rowMidY - Math.round(2 * uiScale) : rowMidY);

      // 4D. Crisp Double Accounting Underline for Total Row (=)
      if (isTotal) {
        ctx.strokeStyle = "rgba(110, 231, 183, 0.7)";
        ctx.lineWidth = 1.25 * uiScale;
        const lineY1 = rowMidY + Math.round(11 * uiScale);
        const lineY2 = rowMidY + Math.round(14.5 * uiScale);
        const ruleLeft = amtRightX - amtTextW;
        const ruleRight = amtRightX;
        ctx.beginPath();
        ctx.moveTo(ruleLeft, lineY1);
        ctx.lineTo(ruleRight, lineY1);
        ctx.moveTo(ruleLeft, lineY2);
        ctx.lineTo(ruleRight, lineY2);
        ctx.stroke();
      }

      ctx.restore(); // end rowOffsetY
      ctx.restore(); // end rowAlpha
    });

    ctx.restore(); // end main card
  }

  /**
   * Measurement pass for Mathematical AST
   */
  function measureFormulaNode(node, ctx, scale = 1.0) {
    if (!node) return { w: 0, h: 0, ascent: 0, descent: 0 };

    if (node.type === "term") {
      ctx.save();
      ctx.font = "700 " + Math.round(13 * scale) + "px 'Plus Jakarta Sans', sans-serif";
      const textW = ctx.measureText(node.text || "").width;
      let amtW = 0;
      if (node.amount) {
        ctx.font = "800 " + Math.round(13.5 * scale) + "px 'JetBrains Mono', monospace";
        const currPrefix = node.currency ? (node.currency + " ") : "";
        const estAmtStr = (node.num !== null && !isNaN(node.num)) ? `${currPrefix}${node.num.toLocaleString("en-IN")}` : node.amount;
        amtW = ctx.measureText(estAmtStr).width + (14 * scale);
      }
      ctx.restore();

      const hasAmt = Boolean(node.amount);
      const contentW = Math.max(textW, amtW);
      const w = Math.max(76 * scale, contentW + (26 * scale));
      const h = hasAmt ? (54 * scale) : (38 * scale);
      const ascent = h / 2;
      const descent = h / 2;

      node.layout = { w, h, ascent, descent, textW, amtW, hasAmt, scale };
      return node.layout;
    }

    if (node.type === "fraction") {
      const numL = measureFormulaNode(node.numerator, ctx, scale);
      const denL = measureFormulaNode(node.denominator, ctx, scale);
      const gap = 8 * scale;
      const barThickness = Math.max(2, 2.2 * scale);
      const w = Math.max(numL.w, denL.w) + (24 * scale);
      const ascent = numL.h + gap;
      const descent = denL.h + gap + barThickness;
      const h = ascent + descent;

      node.layout = { w, h, ascent, descent, numL, denL, gap, barThickness, scale };
      return node.layout;
    }

    if (node.type === "bracket") {
      const innerL = measureFormulaNode(node.inner, ctx, scale);
      const bracketW = 12 * scale;
      const w = innerL.w + (bracketW * 2) + (8 * scale);
      const padV = 6 * scale;
      const ascent = innerL.ascent + padV;
      const descent = innerL.descent + padV;
      const h = ascent + descent;

      node.layout = { w, h, ascent, descent, innerL, bracketW, scale };
      return node.layout;
    }

    if (node.type === "power") {
      const baseL = measureFormulaNode(node.base, ctx, scale);
      const expScale = scale * 0.78;
      const expL = measureFormulaNode(node.exponent, ctx, expScale);
      const w = baseL.w + (4 * scale) + expL.w;
      const expShiftY = baseL.ascent * 0.7;
      const ascent = Math.max(baseL.ascent, expShiftY + expL.ascent);
      const descent = baseL.descent;
      const h = ascent + descent;

      node.layout = { w, h, ascent, descent, baseL, expL, expShiftY, expScale, scale };
      return node.layout;
    }

    if (node.type === "binary") {
      const leftL = measureFormulaNode(node.left, ctx, scale);
      const rightL = measureFormulaNode(node.right, ctx, scale);
      const isEquals = node.op === "=";
      const opW = isEquals ? (40 * scale) : (32 * scale);
      const w = leftL.w + opW + rightL.w;
      const ascent = Math.max(leftL.ascent, rightL.ascent, 16 * scale);
      const descent = Math.max(leftL.descent, rightL.descent, 16 * scale);
      const h = ascent + descent;

      node.layout = { w, h, ascent, descent, leftL, rightL, opW, isEquals, scale };
      return node.layout;
    }

    return { w: 0, h: 0, ascent: 0, descent: 0 };
  }

  function getSubtreeStartMs(node) {
    if (!node) return 0;
    if (node.type === "term") return node.introTimeMs || 0;
    if (node.type === "fraction") return Math.min(getSubtreeStartMs(node.numerator), getSubtreeStartMs(node.denominator));
    if (node.type === "bracket") return getSubtreeStartMs(node.inner);
    if (node.type === "power") return Math.min(getSubtreeStartMs(node.base), getSubtreeStartMs(node.exponent));
    if (node.type === "binary") return Math.min(getSubtreeStartMs(node.left), getSubtreeStartMs(node.right));
    return 0;
  }

  /**
   * Recursive renderer for Mathematical AST
   */
  function renderFormulaNode(ctx, node, x, baselineY, timeMs, isSettle, isRhs = false) {
    if (!node || !node.layout) return;

    if (node.type === "term") {
      const itemStartMs = node.introTimeMs || 400;
      const itemDurMs = 750;

      if (!isSettle && timeMs < itemStartMs) {
        return; // Has not popped in yet
      }

      const t = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - itemStartMs) / itemDurMs));
      const popT = isSettle ? 1.0 : Math.min(1.0, t / 0.55);
      const alpha = isSettle ? 1.0 : popT;
      const scaleFactor = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(popT);
      const countT = isSettle ? 1.0 : window.TWEEN.ease.easeOutCubic(t);

      const sc = node.layout.scale || 1.0;
      const w = node.layout.w;
      const h = node.layout.h;
      const cx = x + w / 2;
      const cy = baselineY;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      if (scaleFactor !== 1.0) {
        ctx.scale(scaleFactor, scaleFactor);
      }

      const rx = -w / 2;
      const ry = -h / 2;
      const hasAmt = node.layout.hasAmt;
      const isResult = isRhs;
      const cornerR = Math.max(6, 10 * sc);

      if (isResult) {
        // Executive Midnight Indigo Card for Result Term
        ctx.save();
        ctx.shadowColor = "rgba(49, 46, 129, 0.3)";
        ctx.shadowBlur = 10 * sc;
        ctx.shadowOffsetY = 3 * sc;

        const resGrad = ctx.createLinearGradient(rx, ry, rx + w, ry + h);
        resGrad.addColorStop(0, "#1E1B4B");
        resGrad.addColorStop(1, "#312E81");
        ctx.fillStyle = resGrad;
        ctx.beginPath();
        ctx.roundRect(rx, ry, w, h, cornerR);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "rgba(129, 140, 248, 0.5)";
        ctx.lineWidth = Math.max(1, 1.5 * sc);
        ctx.beginPath();
        ctx.roundRect(rx, ry, w, h, cornerR);
        ctx.stroke();

        // Left glowing accent
        ctx.fillStyle = "#818CF8";
        ctx.beginPath();
        ctx.roundRect(rx + 2.5 * sc, ry + 5 * sc, 3.5 * sc, h - 10 * sc, 2 * sc);
        ctx.fill();
      } else {
        // Input variable card (Crisp white with soft indigo/emerald tint)
        ctx.save();
        ctx.shadowColor = "rgba(15, 23, 42, 0.07)";
        ctx.shadowBlur = 8 * sc;
        ctx.shadowOffsetY = 2 * sc;

        const bgGrad = ctx.createLinearGradient(rx, ry, rx + w, ry + h);
        bgGrad.addColorStop(0, "#FFFFFF");
        bgGrad.addColorStop(1, "#F8FAFC");
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.roundRect(rx, ry, w, h, cornerR);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = Math.max(1, 1.25 * sc);
        ctx.beginPath();
        ctx.roundRect(rx, ry, w, h, cornerR);
        ctx.stroke();

        // Left indicator
        ctx.fillStyle = "#4F46E5";
        ctx.beginPath();
        ctx.roundRect(rx + 2.5 * sc, ry + 5 * sc, 3.5 * sc, h - 10 * sc, 2 * sc);
        ctx.fill();
      }

      // Variable Label
      const labelY = hasAmt ? (ry + (15 * sc)) : 0;
      ctx.font = "700 " + Math.round(12.5 * sc) + "px 'Plus Jakarta Sans', sans-serif";
      ctx.fillStyle = isResult ? "#F8FAFC" : "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.text || "", 0, labelY);

      // Amount with Counting Odometer
      if (hasAmt) {
        let displayedAmtStr = "";
        if (node.num !== null && !isNaN(node.num)) {
          const currentCount = Math.round(node.num * countT);
          const currPrefix = node.currency ? (node.currency + " ") : "";
          displayedAmtStr = `${currPrefix}${currentCount.toLocaleString("en-IN")}`;
        } else {
          displayedAmtStr = node.amount || "";
        }

        const amtY = ry + h - (15 * sc);
        ctx.font = "800 " + Math.round(13.5 * sc) + "px 'JetBrains Mono', monospace";
        const amtW = ctx.measureText(displayedAmtStr).width;

        // Amount Chip Pill
        const chipW = amtW + (16 * sc);
        const chipH = Math.round(22 * sc);
        const chipX = -chipW / 2;
        const chipY = amtY - chipH / 2;

        if (isResult) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
          ctx.strokeStyle = "rgba(129, 140, 248, 0.4)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(chipX, chipY, chipW, chipH, Math.max(4, 6 * sc));
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = "#F1F5F9";
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(chipX, chipY, chipW, chipH, Math.max(4, 6 * sc));
          ctx.fill();
          ctx.stroke();
        }

        // Amount Color
        if (!isSettle && t < 1.0) {
          ctx.fillStyle = isResult ? "#38BDF8" : "#2563EB"; // Glowing blue while counting
        } else {
          ctx.fillStyle = isResult ? "#34D399" : "#047857"; // Mint or Emerald when settled
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(displayedAmtStr, 0, amtY);

        // Classical Double Underline for Result Term
        if (isResult) {
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1.35 * sc;
          const lineY1 = chipY + chipH + (1.5 * sc);
          const lineY2 = chipY + chipH + (4.5 * sc);
          ctx.beginPath();
          ctx.moveTo(chipX + 2 * sc, lineY1);
          ctx.lineTo(chipX + chipW - 2 * sc, lineY1);
          ctx.moveTo(chipX + 2 * sc, lineY2);
          ctx.lineTo(chipX + chipW - 2 * sc, lineY2);
          ctx.stroke();
        }
      }

      ctx.restore();
      return;
    }

    if (node.type === "fraction") {
      const hasStarted = isSettle || timeMs >= getSubtreeStartMs(node);
      if (!hasStarted) return;

      const vinculumY = baselineY - (2 * node.layout.scale);

      // 1. Draw Vinculum Horizontal Fraction Bar
      ctx.save();
      ctx.strokeStyle = "#4338CA";
      ctx.lineWidth = node.layout.barThickness;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 2, vinculumY);
      ctx.lineTo(x + node.layout.w - 2, vinculumY);
      ctx.stroke();
      ctx.restore();

      // 2. Render Numerator above
      const numX = x + (node.layout.w - node.layout.numL.w) / 2;
      const numBaselineY = vinculumY - node.layout.gap - node.layout.numL.descent;
      renderFormulaNode(ctx, node.numerator, numX, numBaselineY, timeMs, isSettle, isRhs);

      // 3. Render Denominator below
      const denX = x + (node.layout.w - node.layout.denL.w) / 2;
      const denBaselineY = vinculumY + node.layout.barThickness + node.layout.gap + node.layout.denL.ascent;
      renderFormulaNode(ctx, node.denominator, denX, denBaselineY, timeMs, isSettle, isRhs);
      return;
    }

    if (node.type === "bracket") {
      const hasStarted = isSettle || timeMs >= getSubtreeStartMs(node);
      if (!hasStarted) return;

      const innerX = x + node.layout.bracketW + (4 * node.layout.scale);
      renderFormulaNode(ctx, node.inner, innerX, baselineY, timeMs, isSettle, isRhs);

      // Draw smooth expanding parentheses
      const topY = baselineY - node.layout.ascent;
      const botY = baselineY + node.layout.descent;
      const midY = (topY + botY) / 2;

      ctx.save();
      ctx.strokeStyle = "#4F46E5";
      ctx.lineWidth = Math.max(2, 2.2 * node.layout.scale);
      ctx.lineCap = "round";

      // Left bracket '('
      const leftX = x + 8;
      ctx.beginPath();
      ctx.moveTo(leftX + 4, topY);
      ctx.quadraticCurveTo(leftX - 4, midY, leftX + 4, botY);
      ctx.stroke();

      // Right bracket ')'
      const rightX = x + node.layout.w - 8;
      ctx.beginPath();
      ctx.moveTo(rightX - 4, topY);
      ctx.quadraticCurveTo(rightX + 4, midY, rightX - 4, botY);
      ctx.stroke();

      ctx.restore();
      return;
    }

    if (node.type === "power") {
      renderFormulaNode(ctx, node.base, x, baselineY, timeMs, isSettle, isRhs);

      const expX = x + node.layout.baseL.w + (4 * node.layout.scale);
      const expBaselineY = baselineY - node.layout.expShiftY;
      renderFormulaNode(ctx, node.exponent, expX, expBaselineY, timeMs, isSettle, isRhs);
      return;
    }

    if (node.type === "binary") {
      const hasStarted = isSettle || timeMs >= getSubtreeStartMs(node.left) || timeMs >= getSubtreeStartMs(node.right);
      if (!hasStarted) return;

      renderFormulaNode(ctx, node.left, x, baselineY, timeMs, isSettle, isRhs);

      const opCenterX = x + node.layout.leftL.w + (node.layout.opW / 2);
      const opCenterY = baselineY;

      // Draw mathematical operator
      ctx.save();
      if (node.op === "=") {
        ctx.strokeStyle = "#4F46E5";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        const barW = 16;
        ctx.beginPath();
        ctx.moveTo(opCenterX - barW / 2, opCenterY - 4);
        ctx.lineTo(opCenterX + barW / 2, opCenterY - 4);
        ctx.moveTo(opCenterX - barW / 2, opCenterY + 4);
        ctx.lineTo(opCenterX + barW / 2, opCenterY + 4);
        ctx.stroke();
      } else if (node.op === "×") {
        ctx.strokeStyle = "#D97706";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        const r = 6;
        ctx.beginPath();
        ctx.moveTo(opCenterX - r, opCenterY - r);
        ctx.lineTo(opCenterX + r, opCenterY + r);
        ctx.moveTo(opCenterX + r, opCenterY - r);
        ctx.lineTo(opCenterX - r, opCenterY + r);
        ctx.stroke();
      } else if (node.op === "+") {
        ctx.strokeStyle = "#059669";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        const r = 7;
        ctx.beginPath();
        ctx.moveTo(opCenterX - r, opCenterY);
        ctx.lineTo(opCenterX + r, opCenterY);
        ctx.moveTo(opCenterX, opCenterY - r);
        ctx.lineTo(opCenterX, opCenterY + r);
        ctx.stroke();
      } else if (node.op === "−" || node.op === "-") {
        ctx.strokeStyle = "#DC2626";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        const r = 7;
        ctx.beginPath();
        ctx.moveTo(opCenterX - r, opCenterY);
        ctx.lineTo(opCenterX + r, opCenterY);
        ctx.stroke();
      }
      ctx.restore();

      const nextRhs = isRhs || (node.op === "=");
      const rightX = x + node.layout.leftL.w + node.layout.opW;
      renderFormulaNode(ctx, node.right, rightX, baselineY, timeMs, isSettle, nextRhs);
    }
  }

  /**
   * Renders the Calculation Single (Complex Formula) Shape:
   * Executive card, mathematical fractions, brackets, superscripts,
   * 0.5s sequential pop-up per element, and live counting amounts.
   */
  function drawCalculationSingleShape(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    if (!actor || !actor.formulaData || !actor.formulaData.ast) return;
    if (!actor.totalTimelineMs) {
      computeCalculationSingleTimeline(actor);
    }

    // 1. Measure Mathematical AST
    const layout = measureFormulaNode(actor.formulaData.ast, ctx, 1.0);
    const formulaW = layout.w;
    const formulaH = layout.h;

    const headH = 50;
    const padTop = 28;
    const padB = 28;
    const cardW = Math.max(540, Math.min(1100, formulaW + 90));
    const cardH = headH + padTop + formulaH + padB;

    // Clamp coordinates to stage canvas with 36px margin
    const STAGE_W = 1280;
    const STAGE_H = 720;
    const margin = 36;

    let cx = actor.startPos.x;
    let cy = actor.startPos.y;

    if (cx - cardW / 2 < margin) cx = margin + cardW / 2;
    else if (cx + cardW / 2 > STAGE_W - margin) cx = STAGE_W - margin - cardW / 2;

    if (cy - cardH / 2 < margin) cy = margin + cardH / 2;
    else if (cy + cardH / 2 > STAGE_H - margin) cy = STAGE_H - margin - cardH / 2;

    ctx.save();
    ctx.translate(cx, cy);

    const cardX = -cardW / 2;
    const cardY = -cardH / 2;
    const cardRadius = 18;

    // Outer Card Container (with soft luxury shadow)
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.09)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
    ctx.fill();
    ctx.restore();

    // Crisp Card Border
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
    ctx.stroke();

    // Top Vibrant Gradient Accent Ribbon
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, 5, [cardRadius, cardRadius, 0, 0]);
    ctx.clip();
    const topRibbon = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topRibbon.addColorStop(0, "#4F46E5");
    topRibbon.addColorStop(0.35, "#06B6D4");
    topRibbon.addColorStop(0.70, "#10B981");
    topRibbon.addColorStop(1.00, "#F59E0B");
    ctx.fillStyle = topRibbon;
    ctx.fillRect(cardX, cardY, cardW, 5);
    ctx.restore();

    // Card Header Banner
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY + 5, cardW, headH - 5, [0, 0, 0, 0]);
    ctx.clip();
    const headGrad = ctx.createLinearGradient(cardX, cardY + 5, cardX, cardY + headH);
    headGrad.addColorStop(0, "#FAFBFD");
    headGrad.addColorStop(1, "#F1F5F9");
    ctx.fillStyle = headGrad;
    ctx.fillRect(cardX, cardY + 5, cardW, headH - 5);
    ctx.restore();

    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX, cardY + headH);
    ctx.lineTo(cardX + cardW, cardY + headH);
    ctx.stroke();

    // Header Icon (Calculator in squircle badge)
    const iconBadgeX = cardX + 16;
    const iconBadgeY = cardY + 11;
    const iconBadgeW = 28;
    const iconBadgeH = 28;
    const iconGrad = ctx.createLinearGradient(iconBadgeX, iconBadgeY, iconBadgeX + iconBadgeW, iconBadgeY + iconBadgeH);
    iconGrad.addColorStop(0, "#6366F1");
    iconGrad.addColorStop(1, "#4338CA");
    ctx.fillStyle = iconGrad;
    ctx.beginPath();
    ctx.roundRect(iconBadgeX, iconBadgeY, iconBadgeW, iconBadgeH, 8);
    ctx.fill();

    if (window.ICONS) {
      window.ICONS.draw(ctx, "calculator", iconBadgeX + iconBadgeW / 2, iconBadgeY + iconBadgeH / 2, 16, "#FFFFFF");
    }

    // Title & Subtitle
    ctx.font = "800 13px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("STATUTORY FORMULA COMPUTATION", cardX + 54, cardY + 20);

    ctx.font = "700 11.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#64748B";
    ctx.fillText("MATHEMATICAL EQUATION ENGINE", cardX + 54, cardY + 35);

    // Right Badge
    const termCount = actor.formulaData.totalTerms || 1;
    const badgeText = `${termCount} ${termCount === 1 ? 'TERM' : 'TERMS'}`;
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    const bW = ctx.measureText(badgeText).width + 26;
    const bX = cardX + cardW - bW - 16;
    const bY = cardY + 14;
    const bH = 22;

    ctx.fillStyle = "#EEF2FF";
    ctx.strokeStyle = "#C7D2FE";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bX, bY, bW, bH, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#10B981";
    ctx.beginPath();
    ctx.arc(bX + 11, bY + bH / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4338CA";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, bX + 20, bY + bH / 2);

    // 2. Render Mathematical Expression along computed baseline
    const baselineY = cardY + headH + padTop + layout.ascent;
    const startX = cardX + (cardW - formulaW) / 2;

    renderFormulaNode(ctx, actor.formulaData.ast, startX, baselineY, timeMs, isSettle, false);

    ctx.restore();
  }

  /**
   * Renders the Checklist Shape with Interlocking Chain & Padlock Unlock Animation:
   * Supports condition rows with check/cross badges, and a statutory gate at the end
   * with physical metallic chains and spring padlock that unlocks or remains locked.
   */
  function drawChecklistShape(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    if (!actor.totalTimelineMs) {
      computeChecklistTimeline(actor);
    }
    const items = actor.items || [];
    const gateItem = actor.gateItem || null;
    const hasGate = !!gateItem;
    const N = items.length;

    // 1. Overall Card Dimensions & Layout
    const cardW = 680;
    const headH = 56;
    const rowH = 46;
    const rowGap = 8;
    const gateH = hasGate ? 72 : 0;
    const gateGap = hasGate ? 14 : 0;
    const padBottom = 16;
    const cardH = headH + (N * (rowH + rowGap)) + (hasGate ? (gateGap + gateH) : 0) + padBottom;

    // Placement
    let cardX = (actor.startPos ? actor.startPos.x : 960) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 540) - cardH / 2;
    // Bounds clamping
    cardX = Math.max(40, Math.min(1920 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(1080 - cardH - 40, cardY));

    // Overall intro animation (0.0s to 0.4s)
    const cardIntroT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, timeMs / 400));
    const cardScale = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(cardIntroT);
    const cardAlpha = isSettle ? 1.0 : Math.min(1.0, cardIntroT * 1.5);

    if (cardAlpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = cardAlpha;

    // Apply scale pivot around center
    if (!isSettle && cardScale !== 1.0) {
      const cx = cardX + cardW / 2;
      const cy = cardY + cardH / 2;
      ctx.translate(cx, cy);
      ctx.scale(cardScale, cardScale);
      ctx.translate(-cx, -cy);
    }

    // Outer Glow / Shadow
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;

    // Container Background - Slate/Obsidian Gradient
    const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.96)");
    bgGrad.addColorStop(1, "rgba(30, 41, 59, 0.94)");
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    // Reset shadow for inner strokes
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Card Border
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top Statutory Highlight Accent Bar
    const topGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topGrad.addColorStop(0, "#10B981");
    topGrad.addColorStop(0.5, "#06B6D4");
    topGrad.addColorStop(1, "#3B82F6");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, 16, [16, 16, 0, 0]);
    ctx.clip();
    ctx.fillStyle = topGrad;
    ctx.fillRect(cardX, cardY, cardW, 3.5);
    ctx.restore();

    // 2. Card Header
    // Icon badge
    ctx.fillStyle = "rgba(16, 185, 129, 0.20)";
    ctx.beginPath();
    ctx.arc(cardX + 32, cardY + 28, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#34D399";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Small checkmark inside icon badge
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cardX + 27, cardY + 28);
    ctx.lineTo(cardX + 30.5, cardY + 31.5);
    ctx.lineTo(cardX + 37, cardY + 24.5);
    ctx.stroke();

    // Title
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "0.5px";
    const headerTitle = actor.title || "STATUTORY COMPLIANCE CHECKLIST";
    ctx.fillText(headerTitle.toUpperCase(), cardX + 54, cardY + 28);

    // Right-side Summary Pill: e.g. "3/3 MET"
    const visibleItems = isSettle ? items : items.filter((it, idx) => {
      const itStart = (it.startMs !== undefined && it.startMs !== null) ? it.startMs : (350 + idx * 500);
      return timeMs >= itStart;
    });
    const metCount = visibleItems.filter(it => it.status && (it.status.val === "ok" || it.status.isOk === true)).length;
    const summaryText = `${metCount}/${N} MET`;
    ctx.font = "600 11px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const sumW = ctx.measureText(summaryText).width + 20;
    const sumH = 22;
    const sumX = cardX + cardW - 20 - sumW;
    const sumY = cardY + 17;
    ctx.fillStyle = metCount === N ? "rgba(16, 185, 129, 0.20)" : "rgba(245, 158, 11, 0.20)";
    ctx.strokeStyle = metCount === N ? "rgba(52, 211, 153, 0.50)" : "rgba(251, 191, 36, 0.50)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(sumX, sumY, sumW, sumH, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = metCount === N ? "#34D399" : "#FBBF24";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(summaryText, sumX + sumW / 2, sumY + sumH / 2);

    // Header Divider Line
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 16, cardY + headH);
    ctx.lineTo(cardX + cardW - 16, cardY + headH);
    ctx.stroke();

    // 3. Render Condition Rows
    const itemsStartY = cardY + headH + 10;
    const rowW = cardW - 32;

    items.forEach((item, idx) => {
      const rowX = cardX + 16;
      const rowY = itemsStartY + idx * (rowH + rowGap);

      // Staggered Intro Timing: custom cumulative startMs or fallback
      const itemStartMs = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      const itemIntroT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - itemStartMs) / 380));
      if (itemIntroT <= 0) return;

      const easedItem = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(itemIntroT);
      const slideX = isSettle ? 0 : (1 - Math.min(1.0, easedItem)) * -24;
      const itemAlpha = isSettle ? 1.0 : Math.min(1.0, itemIntroT * 1.5);

      ctx.save();
      ctx.globalAlpha = cardAlpha * itemAlpha;
      ctx.translate(slideX, 0);

      const isOk = item.status && (item.status.val === "ok" || item.status.isOk === true);

      // Row Container Background
      ctx.fillStyle = isOk ? "rgba(16, 185, 129, 0.08)" : "rgba(239, 68, 68, 0.08)";
      ctx.strokeStyle = isOk ? "rgba(16, 185, 129, 0.28)" : "rgba(239, 68, 68, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(rowX, rowY, rowW, rowH, 8);
      ctx.fill();
      ctx.stroke();

      // Left Status Indicator Circle (x: rowX + 22, y: rowY + rowH/2)
      const circleX = rowX + 22;
      const circleY = rowY + rowH / 2;
      const circleR = 12;

      ctx.fillStyle = isOk ? "#059669" : "#DC2626";
      ctx.beginPath();
      ctx.arc(circleX, circleY, circleR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isOk ? "#34D399" : "#F87171";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Icon inside circle (Checkmark vs Cross)
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (isOk) {
        ctx.moveTo(circleX - 4.5, circleY);
        ctx.lineTo(circleX - 1, circleY + 3.5);
        ctx.lineTo(circleX + 5, circleY - 3.5);
      } else {
        ctx.moveTo(circleX - 3.5, circleY - 3.5);
        ctx.lineTo(circleX + 3.5, circleY + 3.5);
        ctx.moveTo(circleX + 3.5, circleY - 3.5);
        ctx.lineTo(circleX - 3.5, circleY + 3.5);
      }
      ctx.stroke();

      // Item Text Label
      ctx.fillStyle = "#F1F5F9";
      ctx.font = "600 13.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.letterSpacing = "0.2px";

      // Truncate if too wide for the badge
      const maxTextW = rowW - 145;
      let text = item.text || `Statutory Condition ${idx + 1}`;
      if (ctx.measureText(text).width > maxTextW) {
        while (text.length > 3 && ctx.measureText(text + "...").width > maxTextW) {
          text = text.slice(0, -1);
        }
        text += "...";
      }
      ctx.fillText(text, rowX + 44, rowY + rowH / 2);

      // Right-side Status Pill Badge
      const badgeW = 96;
      const badgeH = 26;
      const badgeX = rowX + rowW - badgeW - 12;
      const badgeY = rowY + (rowH - badgeH) / 2;

      ctx.fillStyle = isOk ? "rgba(16, 185, 129, 0.18)" : "rgba(239, 68, 68, 0.18)";
      ctx.strokeStyle = isOk ? "rgba(52, 211, 153, 0.55)" : "rgba(248, 113, 113, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isOk ? "#6EE7B7" : "#FCA5A5";
      ctx.font = "700 10.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.letterSpacing = "0.4px";
      ctx.fillText(isOk ? "CHECK OK" : "CHECK NOT OK", badgeX + badgeW / 2, badgeY + badgeH / 2);

      ctx.restore();
    });

    // 4. Render Statutory Gate & Chain Unlock Animation
    if (hasGate) {
      const gateY = itemsStartY + N * (rowH + rowGap) + 6;
      const gateX = cardX + 16;
      const gateW = rowW;

      // Gate Intro Timing: custom cumulative startMs or fallback
      const gateStartMs = (gateItem && gateItem.startMs !== undefined && gateItem.startMs !== null) ? gateItem.startMs : (350 + N * 500 + 200);
      const gateIntroT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - gateStartMs) / 450));

      if (gateIntroT > 0) {
        const easedGate = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(gateIntroT);
        const gateAlpha = isSettle ? 1.0 : Math.min(1.0, gateIntroT * 1.5);

        ctx.save();
        ctx.globalAlpha = cardAlpha * gateAlpha;

        // Gate evaluation & unlock progress
        const isUnlocked = gateItem.status && (gateItem.status.val === "unlock" || gateItem.status.isUnlock === true);
        const unlockStartMs = gateStartMs + 250;
        const unlockP = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - unlockStartMs) / 700));

        // Subtle divider bridge with small chain link accents
        ctx.strokeStyle = "rgba(148, 163, 184, 0.20)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gateX + 20, gateY - 5);
        ctx.lineTo(gateX + gateW - 20, gateY - 5);
        ctx.stroke();

        // Jitter rattle for locked state if actively animating
        let rattleX = 0;
        if (!isUnlocked && !isSettle && timeMs > unlockStartMs) {
          const rattleT = Math.min(1.0, (timeMs - unlockStartMs) / 800);
          rattleX = Math.sin(timeMs * 0.06) * (1 - rattleT) * 3;
        }

        ctx.translate(rattleX, 0);

        // Gate Card Background & Border
        ctx.save();
        if (isUnlocked) {
          // Executive Emerald Glow
          const bgEmerald = ctx.createLinearGradient(gateX, gateY, gateX + gateW, gateY + gateH);
          bgEmerald.addColorStop(0, "rgba(6, 78, 59, 0.85)");
          bgEmerald.addColorStop(1, "rgba(4, 120, 87, 0.75)");
          ctx.fillStyle = bgEmerald;
          ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
          ctx.lineWidth = 1.5;

          if (unlockP > 0.1) {
            ctx.shadowColor = "rgba(16, 185, 129, 0.55)";
            ctx.shadowBlur = 16 * unlockP;
          }
        } else {
          // Locked Crimson/Obsidian Glow
          const bgCrimson = ctx.createLinearGradient(gateX, gateY, gateX + gateW, gateY + gateH);
          bgCrimson.addColorStop(0, "rgba(69, 10, 10, 0.85)");
          bgCrimson.addColorStop(1, "rgba(45, 15, 20, 0.80)");
          ctx.fillStyle = bgCrimson;
          ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
          ctx.lineWidth = 1.5;

          ctx.shadowColor = "rgba(239, 68, 68, 0.40)";
          ctx.shadowBlur = 10;
        }

        ctx.beginPath();
        ctx.roundRect(gateX, gateY, gateW, gateH, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 5. Physical Metallic Chains & Padlock Animation
        const padCX = gateX + 46;
        const padCY = gateY + gateH / 2;

        // Draw Interlocking Metallic Chains
        // Chains slide outward and fade if unlocked; stay tight and locked if not unlocked
        const chainSlide = isUnlocked ? unlockP * 50 : 0;
        const chainAlpha = isUnlocked ? Math.max(0.0, 1.0 - unlockP * 1.3) : 1.0;

        if (chainAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = gateAlpha * chainAlpha;

          // Helper to draw realistic metallic oval link
          const drawMetallicLink = (x, y, angle, w = 14, h = 8) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.strokeStyle = "#94A3B8";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
            ctx.stroke();
            // Highlight
            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(-w / 4, 0, 1.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          };

          // Left chain links sliding left
          drawMetallicLink(padCX - 36 - chainSlide, padCY, -0.15);
          drawMetallicLink(padCX - 24 - chainSlide * 0.7, padCY, 0.2);
          drawMetallicLink(padCX - 12 - chainSlide * 0.4, padCY, -0.1);

          // Right chain links sliding right
          drawMetallicLink(padCX + 12 + chainSlide * 0.4, padCY, 0.1);
          drawMetallicLink(padCX + 24 + chainSlide * 0.7, padCY, -0.2);
          drawMetallicLink(padCX + 36 + chainSlide, padCY, 0.15);

          ctx.restore();
        }

        // Draw Vector Padlock
        ctx.save();
        ctx.translate(padCX, padCY);

        const bodyW = 28;
        const bodyH = 22;
        const shackleR = 7.5;

        // Shackle (Springs UP and pivots open on unlock)
        const shackleLift = isUnlocked ? unlockP * 8 : 0;
        const shackleAngle = isUnlocked ? unlockP * 0.55 : 0; // ~32 deg open

        ctx.save();
        ctx.translate(-shackleR, -bodyH / 2 - shackleLift);
        ctx.rotate(shackleAngle);

        ctx.strokeStyle = isUnlocked ? "#6EE7B7" : "#CBD5E1";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        // Left leg anchored into body hole
        ctx.moveTo(0, 4);
        ctx.lineTo(0, -shackleR);
        // Arch shape
        ctx.arc(shackleR, -shackleR, shackleR, Math.PI, 0, false);
        // Right leg entering body hole (or clearing hole when unlocking)
        ctx.lineTo(shackleR * 2, isUnlocked ? -shackleR * 0.2 : 4);
        ctx.stroke();
        ctx.restore();

        // Padlock Body
        const padGrad = ctx.createLinearGradient(-bodyW / 2, -bodyH / 2, bodyW / 2, bodyH / 2);
        if (isUnlocked) {
          padGrad.addColorStop(0, "#10B981");
          padGrad.addColorStop(1, "#047857");
        } else {
          padGrad.addColorStop(0, "#F59E0B"); // Brass golden padlock
          padGrad.addColorStop(1, "#B45309");
        }
        ctx.fillStyle = padGrad;
        ctx.strokeStyle = isUnlocked ? "#A7F3D0" : "#FDE68A";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-bodyW / 2, -bodyH / 2, bodyW, bodyH, 4);
        ctx.fill();
        ctx.stroke();

        // Keyhole
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-1.5, -2);
        ctx.lineTo(1.5, -2);
        ctx.lineTo(2, 4);
        ctx.lineTo(-2, 4);
        ctx.closePath();
        ctx.fill();

        // Radiant Spark Burst on Unlock
        if (isUnlocked && unlockP > 0.25 && unlockP < 0.98 && !isSettle) {
          const sparkT = (unlockP - 0.25) / 0.73;
          const sparkAlpha = Math.sin(sparkT * Math.PI);
          ctx.strokeStyle = `rgba(52, 211, 153, ${sparkAlpha})`;
          ctx.lineWidth = 1.5;
          const r1 = 16 + sparkT * 8;
          const r2 = r1 + 6;
          for (let a = 0; a < 8; a++) {
            const ang = (a * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
            ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
            ctx.stroke();
          }
        }
        ctx.restore(); // end padlock

        // Gate Text Labels
        const textStartX = gateX + 96;
        const gateTitle = gateItem.text || "Statutory Exemption Gate";

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.letterSpacing = "0.3px";
        ctx.fillText(gateTitle, textStartX, gateY + 24);

        // Subtitle note
        ctx.font = "600 11px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        if (isUnlocked) {
          ctx.fillStyle = "#6EE7B7";
          ctx.fillText("ALL STATUTORY CONDITIONS MET • EXEMPTION UNLOCKED", textStartX, gateY + 46);
        } else {
          ctx.fillStyle = "#FCA5A5";
          ctx.fillText("MANDATORY CONDITIONS NOT MET • EXEMPTION LOCKED", textStartX, gateY + 46);
        }

        // Right-Side Status Pill
        const statusPillW = 128;
        const statusPillH = 32;
        const statusPillX = gateX + gateW - statusPillW - 14;
        const statusPillY = gateY + (gateH - statusPillH) / 2;

        if (isUnlocked) {
          const pillGrad = ctx.createLinearGradient(statusPillX, statusPillY, statusPillX, statusPillY + statusPillH);
          pillGrad.addColorStop(0, "#059669");
          pillGrad.addColorStop(1, "#047857");
          ctx.fillStyle = pillGrad;
          ctx.strokeStyle = "#34D399";
          ctx.lineWidth = 1.5;
        } else {
          const pillGrad = ctx.createLinearGradient(statusPillX, statusPillY, statusPillX, statusPillY + statusPillH);
          pillGrad.addColorStop(0, "#991B1B");
          pillGrad.addColorStop(1, "#7F1D1D");
          ctx.fillStyle = pillGrad;
          ctx.strokeStyle = "#F87171";
          ctx.lineWidth = 1.5;
        }

        ctx.beginPath();
        ctx.roundRect(statusPillX, statusPillY, statusPillW, statusPillH, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.letterSpacing = "0.6px";
        ctx.fillText(isUnlocked ? "🔓 UNLOCKED" : "🔒 LOCKED", statusPillX + statusPillW / 2, statusPillY + statusPillH / 2);

        ctx.restore(); // end gate
      }
    }

    ctx.restore(); // end overall card
  }

  /* ==========================================================================
     SHAPE (LIST) - 5 DISTINCT BROADCAST-QUALITY EDUCATIONAL DESIGNS
     ========================================================================== */

  /**
   * Master renderer for the List Shape:
   * Dispatches to 5 distinct visual designs so teachers aren't restricted to one repetitive look.
   * Design 1: Modern Floating Elevated Cards ("cards", default)
   * Design 2: Stepped Timeline Spine ("timeline" / "process")
   * Design 3: Statutory Clauses & Parchment ("clause" / "statutory")
   * Design 4: Minimal Two-Tone Pill Capsules ("pills" / "capsules")
   * Design 5: Obsidian Dark Deck with Neon Horizon Sheen ("obsidian" / "dark")
   */
  function drawListShape(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    if (!actor.totalTimelineMs) {
      computeListTimeline(actor);
    }
    const items = actor.items || [];
    const N = Math.max(1, items.length);
    const design = actor.design || 1;
    const listStartMs = (actor.startMs !== undefined && actor.startMs !== null) ? actor.startMs : 0;
    if (timeMs < listStartMs) return;

    // Card Intro animation relative to listStartMs
    const timeSinceListStart = Math.max(0, timeMs - listStartMs);
    const cardIntroT = Math.min(1.0, Math.max(0.0, timeSinceListStart / 400));
    const cardScale = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(cardIntroT);
    const cardAlpha = Math.min(1.0, cardIntroT * 1.5);
    if (cardAlpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = cardAlpha;

    switch (design) {
      case 2:
        drawListTimelineDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale);
        break;
      case 3:
        drawListClauseDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale);
        break;
      case 4:
        drawListPillsDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale);
        break;
      case 5:
        drawListObsidianDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale);
        break;
      case 1:
      default:
        drawListCardsDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale);
        break;
    }

    ctx.restore();
  }

  // Helper for applying card center scale pivot
  function applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale) {
    if (cardScale !== 1.0) {
      const cx = cardX + cardW / 2;
      const cy = cardY + cardH / 2;
      ctx.translate(cx, cy);
      ctx.scale(cardScale, cardScale);
      ctx.translate(-cx, -cy);
    }
  }

  /* --------------------------------------------------------------------------
     DESIGN 1: MODERN FLOATING ELEVATED CARDS ("cards" / "elevated")
     -------------------------------------------------------------------------- */
  function drawListCardsDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale) {
    const cardW = 760;
    const headH = 58;
    const rowH = 54;
    const rowGap = 10;
    const padBottom = 16;
    const cardH = headH + (N * (rowH + rowGap)) + padBottom;

    let cardX = (actor.startPos ? actor.startPos.x : 640) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 360) - cardH / 2;
    cardX = Math.max(40, Math.min(1280 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(720 - cardH - 40, cardY));

    applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale);

    // Shell shadow
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;

    // Shell Background
    const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bgGrad.addColorStop(0, "#FFFFFF");
    bgGrad.addColorStop(1, "#F8FAFC");
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "rgba(203, 213, 225, 0.85)";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Top Horizon Accent Bar
    const topBar = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topBar.addColorStop(0, "#4F46E5");
    topBar.addColorStop(0.5, "#6366F1");
    topBar.addColorStop(1, "#818CF8");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, 16, [16, 16, 0, 0]);
    ctx.clip();
    ctx.fillStyle = topBar;
    ctx.fillRect(cardX, cardY, cardW, 3.5);
    ctx.restore();

    // Header
    // Icon badge
    ctx.fillStyle = "#EEF2FF";
    ctx.beginPath();
    ctx.arc(cardX + 34, cardY + 30, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#818CF8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Star icon inside
    ctx.fillStyle = "#4F46E5";
    ctx.font = "800 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✦", cardX + 34, cardY + 30.5);

    // Title
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "0.5px";
    ctx.fillText((actor.title || "STATUTORY PROVISIONS").toUpperCase(), cardX + 58, cardY + 30);

    // Right Summary Pill
    const pillW = 90; const pillH = 24;
    const pillX = cardX + cardW - pillW - 20; const pillY = cardY + 18;
    ctx.fillStyle = "#F1F5F9";
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${N} PRINCIPLES`, pillX + pillW / 2, pillY + pillH / 2);

    // Items
    items.forEach((item, idx) => {
      const itStart = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      if (timeMs < itStart) return;

      const itT = isSettle ? 1.0 : Math.min(1.0, (timeMs - itStart) / 350);
      const easeX = isSettle ? 0 : (1.0 - window.TWEEN.ease.easeOutCubic(itT)) * -22;
      const alpha = isSettle ? 1.0 : itT;

      const rx = cardX + 20 + easeX;
      const ry = cardY + headH + idx * (rowH + rowGap);
      const rw = cardW - 40;
      const rh = rowH;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;

      // Card row shell
      ctx.shadowColor = "rgba(15, 23, 42, 0.04)";
      ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 10); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(226, 232, 240, 0.95)";
      ctx.lineWidth = 1.2; ctx.stroke();

      // Number badge pill
      const bW = 34; const bH = 32;
      const bx = rx + 12; const by = ry + (rh - bH) / 2;
      const bGrad = ctx.createLinearGradient(bx, by, bx + bW, by + bH);
      bGrad.addColorStop(0, "#4F46E5");
      bGrad.addColorStop(1, "#6366F1");
      ctx.fillStyle = bGrad;
      ctx.beginPath(); ctx.roundRect(bx, by, bW, bH, 8); ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 12.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const numStr = (idx + 1) < 10 ? `0${idx + 1}` : `${idx + 1}`;
      ctx.fillText(numStr, bx + bW / 2, by + bH / 2);

      // Title & Text
      const textX = bx + bW + 16;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";

      if (item.desc) {
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title, textX, ry + 18);

        ctx.fillStyle = "#64748B";
        ctx.font = "500 12px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.desc, textX, ry + 36);
      } else {
        ctx.fillStyle = "#0F172A";
        ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title || item.text, textX, ry + rh / 2);
      }

      ctx.restore();
    });
  }

  /* --------------------------------------------------------------------------
     DESIGN 2: STEPPED TIMELINE SPINE ("timeline" / "process")
     -------------------------------------------------------------------------- */
  function drawListTimelineDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale) {
    const cardW = 760;
    const headH = 58;
    const rowH = 62;
    const rowGap = 12;
    const padBottom = 18;
    const cardH = headH + (N * (rowH + rowGap)) + padBottom;

    let cardX = (actor.startPos ? actor.startPos.x : 640) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 360) - cardH / 2;
    cardX = Math.max(40, Math.min(1280 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(720 - cardH - 40, cardY));

    applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale);

    // Shell
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 16); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(203, 213, 225, 0.85)"; ctx.lineWidth = 1.3; ctx.stroke();

    // Top Sky Horizon Bar
    const topBar = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topBar.addColorStop(0, "#0284C7"); topBar.addColorStop(0.5, "#38BDF8"); topBar.addColorStop(1, "#0EA5E9");
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, 16, [16, 16, 0, 0]); ctx.clip();
    ctx.fillStyle = topBar; ctx.fillRect(cardX, cardY, cardW, 3.5);
    ctx.restore();

    // Header
    ctx.fillStyle = "#E0F2FE";
    ctx.beginPath(); ctx.arc(cardX + 34, cardY + 30, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#38BDF8"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#0284C7"; ctx.font = "800 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("⏱", cardX + 34, cardY + 30);

    ctx.fillStyle = "#0F172A";
    ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText((actor.title || "STATUTORY PROCEDURE FLOW").toUpperCase(), cardX + 58, cardY + 30);

    // Right Step Counter Pill
    const pillW = 86; const pillH = 24;
    const pillX = cardX + cardW - pillW - 20; const pillY = cardY + 18;
    ctx.fillStyle = "#F0F9FF"; ctx.strokeStyle = "#BAE6FD"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0369A1"; ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${N} STAGES`, pillX + pillW / 2, pillY + pillH / 2);

    // Spine Vertical Conduit
    const spineX = cardX + 46;
    const spineStartY = cardY + headH + 16;
    const spineEndY = cardY + cardH - padBottom - 10;

    ctx.strokeStyle = "rgba(226, 232, 240, 0.85)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(spineX, spineStartY); ctx.lineTo(spineX, spineEndY); ctx.stroke();

    // Items
    items.forEach((item, idx) => {
      const itStart = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      if (timeMs < itStart) return;

      const itT = isSettle ? 1.0 : Math.min(1.0, (timeMs - itStart) / 350);
      const easeX = isSettle ? 0 : (1.0 - window.TWEEN.ease.easeOutCubic(itT)) * -20;
      const alpha = isSettle ? 1.0 : itT;

      const nodeY = cardY + headH + 16 + idx * (rowH + rowGap) + rowH / 2 - 8;
      const rx = cardX + 80 + easeX;
      const ry = cardY + headH + 12 + idx * (rowH + rowGap);
      const rw = cardW - 100;
      const rh = rowH;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;

      // Active Spine Segment to this node
      ctx.strokeStyle = "#0284C7"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(spineX, idx === 0 ? spineStartY : nodeY - (rowH + rowGap));
      ctx.lineTo(spineX, nodeY);
      ctx.stroke();

      // Timeline Node Ring
      ctx.fillStyle = "#F0F9FF"; ctx.beginPath(); ctx.arc(spineX, nodeY, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0284C7"; ctx.lineWidth = 2; ctx.stroke();

      ctx.fillStyle = "#0284C7"; ctx.beginPath(); ctx.arc(spineX, nodeY, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF"; ctx.font = "800 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${idx + 1}`, spineX, nodeY);

      // Milestone Card
      ctx.shadowColor = "rgba(15, 23, 42, 0.04)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#F8FAFC"; ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 10); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(203, 213, 225, 0.85)"; ctx.lineWidth = 1.2; ctx.stroke();

      // Pointer triangle to node
      ctx.fillStyle = "#F8FAFC";
      ctx.beginPath();
      ctx.moveTo(rx, nodeY - 5); ctx.lineTo(rx - 6, nodeY); ctx.lineTo(rx, nodeY + 5); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(203, 213, 225, 0.85)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(rx, nodeY - 5); ctx.lineTo(rx - 6, nodeY); ctx.lineTo(rx, nodeY + 5); ctx.stroke();

      // Step Tag Pill
      const tagW = 54; const tagH = 18; const tagX = rx + 14; const tagY = ry + (rh - tagH) / 2;
      ctx.fillStyle = "#E0F2FE"; ctx.beginPath(); ctx.roundRect(tagX, tagY, tagW, tagH, 6); ctx.fill();
      ctx.fillStyle = "#0284C7"; ctx.font = "800 9.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`STAGE ${idx + 1}`, tagX + tagW / 2, tagY + tagH / 2);

      // Content
      const textX = tagX + tagW + 14;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";

      if (item.desc) {
        ctx.fillStyle = "#0F172A"; ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title, textX, ry + 20);

        ctx.fillStyle = "#64748B"; ctx.font = "500 11.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.desc, textX, ry + 40);
      } else {
        ctx.fillStyle = "#0F172A"; ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title || item.text, textX, ry + rh / 2);
      }

      ctx.restore();
    });
  }

  /* --------------------------------------------------------------------------
     DESIGN 3: STATUTORY CLAUSES & FORMAL PARCHMENT ("clause" / "statutory")
     -------------------------------------------------------------------------- */
  function drawListClauseDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale) {
    const cardW = 760;
    const headH = 62;
    const rowH = 56;
    const rowGap = 8;
    const padBottom = 18;
    const cardH = headH + (N * (rowH + rowGap)) + padBottom;

    let cardX = (actor.startPos ? actor.startPos.x : 640) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 360) - cardH / 2;
    cardX = Math.max(40, Math.min(1280 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(720 - cardH - 40, cardY));

    applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale);

    // Formal parchment tone
    ctx.shadowColor = "rgba(69, 26, 3, 0.08)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
    ctx.fillStyle = "#FEFDFB";
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 14); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(180, 83, 9, 0.35)"; ctx.lineWidth = 1.5; ctx.stroke();

    // Antique Gold Top Rule
    const topBar = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topBar.addColorStop(0, "#B45309"); topBar.addColorStop(0.5, "#D97706"); topBar.addColorStop(1, "#F59E0B");
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, 14, [14, 14, 0, 0]); ctx.clip();
    ctx.fillStyle = topBar; ctx.fillRect(cardX, cardY, cardW, 4);
    ctx.restore();

    // Header Emblem
    ctx.fillStyle = "#FEF3C7"; ctx.beginPath(); ctx.arc(cardX + 34, cardY + 32, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#D97706"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#B45309"; ctx.font = "800 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("⚖", cardX + 34, cardY + 32);

    ctx.fillStyle = "#78350F";
    ctx.font = "800 13.5px 'Plus Jakarta Sans', serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.letterSpacing = "0.8px";
    ctx.fillText((actor.title || "STATUTORY PROVISIONS").toUpperCase(), cardX + 58, cardY + 32);

    // Right Legal Digest Badge
    const pillW = 96; const pillH = 24;
    const pillX = cardX + cardW - pillW - 20; const pillY = cardY + 20;
    ctx.fillStyle = "#FFFBEB"; ctx.strokeStyle = "#FDE68A"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#92400E"; ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${N} CLAUSES`, pillX + pillW / 2, pillY + pillH / 2);

    // Antique Gold Margin Rule separating clause column from text
    const marginX = cardX + 68;
    ctx.strokeStyle = "rgba(217, 119, 6, 0.25)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(marginX, cardY + headH); ctx.lineTo(marginX, cardY + cardH - padBottom); ctx.stroke();

    const clauseLetters = ["(a)", "(b)", "(c)", "(d)", "(e)", "(f)", "(g)", "(h)"];

    // Items
    items.forEach((item, idx) => {
      const itStart = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      if (timeMs < itStart) return;

      const itT = isSettle ? 1.0 : Math.min(1.0, (timeMs - itStart) / 350);
      const easeX = isSettle ? 0 : (1.0 - window.TWEEN.ease.easeOutCubic(itT)) * -18;
      const alpha = isSettle ? 1.0 : itT;

      const ry = cardY + headH + idx * (rowH + rowGap);
      const rh = rowH;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;

      // Clause Marker
      ctx.fillStyle = "#B45309";
      ctx.font = "800 13.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const marker = clauseLetters[idx % clauseLetters.length];
      ctx.fillText(marker, cardX + 42 + easeX, ry + rh / 2);

      // Row background highlight
      const rx = marginX + 10 + easeX;
      const rw = cardW - (marginX - cardX) - 26;
      ctx.fillStyle = "rgba(254, 243, 199, 0.20)";
      ctx.beginPath(); ctx.roundRect(rx, ry + 2, rw, rh - 4, 8); ctx.fill();

      // Content
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      if (item.desc) {
        ctx.fillStyle = "#451A03"; ctx.font = "700 13px 'Plus Jakarta Sans', serif";
        ctx.fillText(item.title, rx + 14, ry + 18);

        ctx.fillStyle = "#78350F"; ctx.font = "500 11.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.desc, rx + 14, ry + 36);
      } else {
        ctx.fillStyle = "#451A03"; ctx.font = "700 13.5px 'Plus Jakarta Sans', serif";
        ctx.fillText(item.title || item.text, rx + 14, ry + rh / 2);
      }

      ctx.restore();
    });
  }

  /* --------------------------------------------------------------------------
     DESIGN 4: MINIMAL TWO-TONE PILL CAPSULES ("pills" / "capsules")
     -------------------------------------------------------------------------- */
  function drawListPillsDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale) {
    const cardW = 760;
    const headH = 54;
    const rowH = 48;
    const rowGap = 12;
    const padBottom = 16;
    const cardH = headH + (N * (rowH + rowGap)) + padBottom;

    let cardX = (actor.startPos ? actor.startPos.x : 640) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 360) - cardH / 2;
    cardX = Math.max(40, Math.min(1280 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(720 - cardH - 40, cardY));

    applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale);

    // Clean Container
    ctx.shadowColor = "rgba(15, 23, 42, 0.06)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 20); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(226, 232, 240, 0.9)"; ctx.lineWidth = 1.3; ctx.stroke();

    // Header Bar
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 13.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText((actor.title || "KEY STATUTORY ELEMENTS").toUpperCase(), cardX + 28, cardY + 28);

    // Right Pill Badge
    const pillW = 80; const pillH = 22;
    const pillX = cardX + cardW - pillW - 24; const pillY = cardY + 17;
    ctx.fillStyle = "#E2E8F0"; ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 11); ctx.fill();
    ctx.fillStyle = "#334155"; ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${N} ITEMS`, pillX + pillW / 2, pillY + pillH / 2);

    // Capsule Rows
    items.forEach((item, idx) => {
      const itStart = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      if (timeMs < itStart) return;

      const itT = isSettle ? 1.0 : Math.min(1.0, (timeMs - itStart) / 350);
      const easeX = isSettle ? 0 : (1.0 - window.TWEEN.ease.easeOutCubic(itT)) * -20;
      const alpha = isSettle ? 1.0 : itT;

      const rx = cardX + 24 + easeX;
      const ry = cardY + headH + idx * (rowH + rowGap);
      const rw = cardW - 48;
      const rh = rowH;
      const radius = rh / 2;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;

      // Full Capsule Body
      ctx.shadowColor = "rgba(15, 23, 42, 0.04)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, radius); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(203, 213, 225, 0.85)"; ctx.lineWidth = 1.2; ctx.stroke();

      // Left Two-Tone Accent Cap
      const capW = 46;
      ctx.save();
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, radius); ctx.clip();
      const capGrad = ctx.createLinearGradient(rx, ry, rx + capW, ry + rh);
      capGrad.addColorStop(0, "#059669"); capGrad.addColorStop(1, "#10B981");
      ctx.fillStyle = capGrad;
      ctx.fillRect(rx, ry, capW, rh);
      ctx.restore();

      // Cap Number
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 12.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${idx + 1}`, rx + capW / 2 - 1, ry + rh / 2);

      // Body Text
      const textX = rx + capW + 16;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";

      if (item.desc) {
        ctx.fillStyle = "#0F172A"; ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title, textX, ry + 16);
        ctx.fillStyle = "#64748B"; ctx.font = "500 11.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.desc, textX, ry + 32);
      } else {
        ctx.fillStyle = "#0F172A"; ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title || item.text, textX, ry + rh / 2);
      }

      ctx.restore();
    });
  }

  /* --------------------------------------------------------------------------
     DESIGN 5: OBSIDIAN DARK DECK WITH NEON HORIZON SHEEN ("obsidian" / "dark")
     -------------------------------------------------------------------------- */
  function drawListObsidianDesign(ctx, actor, items, N, timeMs, durationMs, themeColors, isSettle, cardScale) {
    const cardW = 760;
    const headH = 60;
    const rowH = 56;
    const rowGap = 12;
    const padBottom = 18;
    const cardH = headH + (N * (rowH + rowGap)) + padBottom;

    let cardX = (actor.startPos ? actor.startPos.x : 640) - cardW / 2;
    let cardY = (actor.startPos ? actor.startPos.y : 360) - cardH / 2;
    cardX = Math.max(40, Math.min(1280 - cardW - 40, cardX));
    cardY = Math.max(40, Math.min(720 - cardH - 40, cardY));

    applyListScale(ctx, cardX, cardY, cardW, cardH, cardScale);

    // Deep Obsidian Body
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.96)");
    bgGrad.addColorStop(1, "rgba(30, 41, 59, 0.94)");
    ctx.fillStyle = bgGrad;
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 16); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)"; ctx.lineWidth = 1.5; ctx.stroke();

    // Top Glowing Neon Laser Bar
    const topBar = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
    topBar.addColorStop(0, "#10B981"); topBar.addColorStop(0.5, "#06B6D4"); topBar.addColorStop(1, "#3B82F6");
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, 16, [16, 16, 0, 0]); ctx.clip();
    ctx.fillStyle = topBar; ctx.fillRect(cardX, cardY, cardW, 3.5);
    ctx.restore();

    // Header
    ctx.fillStyle = "rgba(6, 182, 212, 0.20)";
    ctx.beginPath(); ctx.arc(cardX + 34, cardY + 31, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#06B6D4"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#06B6D4"; ctx.font = "800 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("◆", cardX + 34, cardY + 31);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.letterSpacing = "0.5px";
    ctx.fillText((actor.title || "STATUTORY DIRECTIVES").toUpperCase(), cardX + 58, cardY + 31);

    // Right Neon Badge
    const pillW = 96; const pillH = 24;
    const pillX = cardX + cardW - pillW - 20; const pillY = cardY + 19;
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)"; ctx.strokeStyle = "#06B6D4"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#38BDF8"; ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${N} DIRECTIVES`, pillX + pillW / 2, pillY + pillH / 2);

    // Rows
    items.forEach((item, idx) => {
      const itStart = (item.startMs !== undefined && item.startMs !== null) ? item.startMs : (350 + idx * 500);
      if (timeMs < itStart) return;

      const itT = isSettle ? 1.0 : Math.min(1.0, (timeMs - itStart) / 350);
      const easeX = isSettle ? 0 : (1.0 - window.TWEEN.ease.easeOutCubic(itT)) * -22;
      const alpha = isSettle ? 1.0 : itT;

      const rx = cardX + 20 + easeX;
      const ry = cardY + headH + idx * (rowH + rowGap);
      const rw = cardW - 40;
      const rh = rowH;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;

      // Card Row in deep slate
      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 10); ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.20)"; ctx.lineWidth = 1.2; ctx.stroke();

      // Glowing Neon Top Accent Edge on each row
      ctx.save();
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, 10, [10, 10, 0, 0]); ctx.clip();
      const rowBar = ctx.createLinearGradient(rx, ry, rx + rw, ry);
      rowBar.addColorStop(0, "#06B6D4"); rowBar.addColorStop(1, "rgba(59, 130, 246, 0.1)");
      ctx.fillStyle = rowBar; ctx.fillRect(rx, ry, rw, 2);
      ctx.restore();

      // Glowing Neon Index Badge
      const bW = 34; const bH = 32;
      const bx = rx + 12; const by = ry + (rh - bH) / 2;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.beginPath(); ctx.roundRect(bx, by, bW, bH, 8); ctx.fill();
      ctx.strokeStyle = "#06B6D4"; ctx.lineWidth = 1.3; ctx.stroke();

      ctx.fillStyle = "#38BDF8";
      ctx.font = "800 12.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const numStr = (idx + 1) < 10 ? `0${idx + 1}` : `${idx + 1}`;
      ctx.fillText(numStr, bx + bW / 2, by + bH / 2);

      // Text
      const textX = bx + bW + 16;
      ctx.textAlign = "left"; ctx.textBaseline = "middle";

      if (item.desc) {
        ctx.fillStyle = "#F8FAFC"; ctx.font = "700 13px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title, textX, ry + 18);

        ctx.fillStyle = "#94A3B8"; ctx.font = "500 11.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.desc, textX, ry + 36);
      } else {
        ctx.fillStyle = "#F8FAFC"; ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(item.title || item.text, textX, ry + rh / 2);
      }

      ctx.restore();
    });
  }

  const MIND_MAP_ROOT_PALETTE = {
    primary: "#6366f1",
    light: "#818cf8",
    glow: "rgba(99, 102, 241, 0.5)",
    bgStart: "rgba(15, 23, 42, 0.95)",
    bgEnd: "rgba(30, 27, 75, 0.90)",
    border: "rgba(129, 140, 248, 0.6)",
    text: "#ffffff",
    badgeBg: "#4338ca",
    badgeText: "#ffffff"
  };

  const MIND_MAP_BRANCH_PALETTES = [
    {
      name: "emerald",
      primary: "#10b981",
      light: "#34d399",
      glow: "rgba(16, 185, 129, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(6, 78, 59, 0.35)",
      border: "rgba(52, 211, 153, 0.5)",
      text: "#ecfdf5",
      badgeBg: "#059669",
      badgeText: "#ffffff"
    },
    {
      name: "sky",
      primary: "#0ea5e9",
      light: "#38bdf8",
      glow: "rgba(14, 165, 233, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(12, 74, 110, 0.35)",
      border: "rgba(56, 189, 248, 0.5)",
      text: "#f0f9ff",
      badgeBg: "#0284c7",
      badgeText: "#ffffff"
    },
    {
      name: "purple",
      primary: "#8b5cf6",
      light: "#a78bfa",
      glow: "rgba(139, 92, 246, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(76, 29, 149, 0.35)",
      border: "rgba(167, 139, 250, 0.5)",
      text: "#f5f3ff",
      badgeBg: "#7c3aed",
      badgeText: "#ffffff"
    },
    {
      name: "amber",
      primary: "#f59e0b",
      light: "#fbbf24",
      glow: "rgba(245, 158, 11, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(120, 53, 15, 0.35)",
      border: "rgba(251, 191, 36, 0.5)",
      text: "#fffbeb",
      badgeBg: "#d97706",
      badgeText: "#ffffff"
    },
    {
      name: "rose",
      primary: "#f43f5e",
      light: "#fb7185",
      glow: "rgba(244, 63, 94, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(136, 19, 55, 0.35)",
      border: "rgba(251, 113, 133, 0.5)",
      text: "#fff1f2",
      badgeBg: "#e11d48",
      badgeText: "#ffffff"
    },
    {
      name: "cyan",
      primary: "#06b6d4",
      light: "#22d3ee",
      glow: "rgba(6, 182, 212, 0.45)",
      bgStart: "rgba(15, 23, 42, 0.94)",
      bgEnd: "rgba(22, 78, 99, 0.35)",
      border: "rgba(34, 211, 238, 0.5)",
      text: "#ecfeff",
      badgeBg: "#0891b2",
      badgeText: "#ffffff"
    }
  ];

  /**
   * Evaluates cubic Bezier curve sub-segment from 0 to u using de Casteljau's algorithm
   */
  function evalBezierSub(p0, p1, p2, p3, u) {
    if (u >= 0.999) return { p0, p1, p2, p3, tip: p3 };
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const p01 = lerp(p0, p1, u);
    const p12 = lerp(p1, p2, u);
    const p23 = lerp(p2, p3, u);
    const p012 = lerp(p01, p12, u);
    const p123 = lerp(p12, p23, u);
    const p0123 = lerp(p012, p123, u);
    return {
      p0: p0,
      p1: p01,
      p2: p012,
      p3: p0123,
      tip: p0123
    };
  }

  /**
   * Action Engine & Primitive: Heading Shape
   * Features:
   * - Exclusive slide hero marquee / title card
   * - Masterclass typography: 32px bold Title and 18.5px Subtitle
   * - Unlimited multi-line text wrapping without character or word limits
   * - Top floating decorative category badge ("✦ STATUTORY TOPIC ✦")
   * - Animated glowing horizon separator rule with centered diamond pip
   * - High-end obsidian-sapphire glassmorphism with specular border
   * - Kinetic spring pop-in with staggered subtitle reveal and living sheen
   * - Rock-solid settle hold at p >= 0.65
   */
  function drawHeadingShape(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    // Full-screen hero stage centered at (640, 360)
    const curX = 640;
    const curY = 360;

    let rawTitle = (actor.titleText || actor.textLabel || "Statutory Topic").trim();
    let subtitleText = (actor.subtitleText || "").trim();

    // Auto-split "Main Title — Section Reference" into title + subtitle if no explicit subtitle
    if (!subtitleText && /\s[—–-]\s/.test(rawTitle)) {
      const parts = rawTitle.split(/\s[—–-]\s/);
      if (parts.length >= 2) {
        rawTitle = parts[0].trim();
        subtitleText = parts.slice(1).join(" — ").trim();
      }
    }
    const titleText = rawTitle;
    const hasSubtitle = subtitleText.length > 0;

    const p = durationMs > 0 ? Math.min(1.0, Math.max(0.0, timeMs / durationMs)) : 0.0;
    const introStart = actor.startMs || 0;
    const introDurationMs = actor.introDurationMs || 650;
    const outroDurationMs = actor.outroDurationMs || 450;

    const introEndP = Math.min(0.18, (introStart + introDurationMs) / durationMs);
    const outroStartP = Math.max(0.92, 1.0 - (outroDurationMs / durationMs));

    let introFade = 1.0, introScale = 1.0, introOffsetY = 0.0;
    if (!isSettle && actor.hasIntroFade !== false) {
      if (timeMs < introStart) return;
      if (p < introEndP) {
        const ip = introEndP > 0 ? Math.min(1.0, Math.max(0.0, p / introEndP)) : 1.0;
        const e = window.TWEEN.ease.easeOutCubic(ip);
        introFade = e;
        introScale = 0.96 + 0.04 * e;
        introOffsetY = (1.0 - e) * 16;
      }
    }

    let outroFade = 1.0, outroScale = 1.0, outroOffsetY = 0.0;
    if (!isSettle && actor.hasOutroFade !== false && p >= outroStartP) {
      const odp = Math.max(0.02, 1.0 - outroStartP);
      const op = Math.min(1.0, Math.max(0.0, (p - outroStartP) / odp));
      const eo = window.TWEEN.ease.easeInOutCubic(op);
      outroFade = Math.max(0.0, 1.0 - eo);
      outroScale = 1.0 - 0.03 * eo;
      outroOffsetY = eo * 10;
    }

    const totalAlpha = isSettle ? 1.0 : Math.max(0.0, Math.min(1.0, introFade * outroFade));
    if (totalAlpha <= 0.001) return;

    const totalScale = introScale * outroScale;
    const totalOffsetY = introOffsetY + outroOffsetY;

    // Staggered animations for pill, title, divider, subtitle
    const pillT = isSettle ? 1.0 : window.TWEEN.ease.easeOutCubic(Math.min(1.0, Math.max(0.0, (timeMs - 120) / 420)));
    const titleT = isSettle ? 1.0 : window.TWEEN.ease.easeOutCubic(Math.min(1.0, Math.max(0.0, (timeMs - 220) / 520)));
    const divT = isSettle ? 1.0 : window.TWEEN.ease.easeInOutCubic(Math.min(1.0, Math.max(0.0, (timeMs - 380) / 550)));
    const subT = isSettle ? 1.0 : window.TWEEN.ease.easeOutCubic(Math.min(1.0, Math.max(0.0, (timeMs - 520) / 480)));

    // Full-screen hero dimensions (1160 x 600 inside 1280 x 720)
    const cardW = 1160;
    const cardH = 600;
    const rx = -cardW / 2;
    const ry = -cardH / 2;
    const radius = 26;

    // Auto-fit title font size
    const maxTextW = 980;
    let fontSize = 48;
    let titleFont = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    let titleLines = wrapMindMapText(ctx, titleText, maxTextW, titleFont);
    while (titleLines.length > 3 && fontSize > 30) {
      fontSize -= 4;
      titleFont = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
      titleLines = wrapMindMapText(ctx, titleText, maxTextW, titleFont);
    }
    const titleLineH = Math.round(fontSize * 1.24);
    const titleBlockH = titleLines.length * titleLineH;

    const subFont = "600 24px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const subLines = hasSubtitle ? wrapMindMapText(ctx, subtitleText, 880, subFont) : [];
    const subLineH = 34;
    const subBlockH = subLines.length * subLineH;

    ctx.save();
    ctx.globalAlpha = totalAlpha;
    ctx.translate(curX, curY + totalOffsetY);
    if (totalScale !== 1.0) ctx.scale(totalScale, totalScale);

    // 1. Deep shadow & dark obsidian-indigo hero stage
    ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;

    const bgGrad = ctx.createLinearGradient(rx, ry, rx + cardW, ry + cardH);
    bgGrad.addColorStop(0.0, "#0B1120");
    bgGrad.addColorStop(0.5, "#172042");
    bgGrad.addColorStop(1.0, "#0B1120");
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(rx, ry, cardW, cardH, radius);
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Clipped inner stage effects: aurora glows + subtle architectural grid
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx, ry, cardW, cardH, radius);
    ctx.clip();

    const pulse = isSettle ? 0.5 : (0.5 + 0.5 * Math.sin(p * Math.PI * 2));
    const g1 = ctx.createRadialGradient(rx + cardW * 0.2, ry + cardH * 0.2, 20, rx + cardW * 0.2, ry + cardH * 0.2, 420);
    g1.addColorStop(0.0, `rgba(99, 102, 241, ${0.22 + 0.08 * pulse})`);
    g1.addColorStop(1.0, "rgba(99, 102, 241, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(rx, ry, cardW, cardH);

    const g2 = ctx.createRadialGradient(rx + cardW * 0.82, ry + cardH * 0.82, 20, rx + cardW * 0.82, ry + cardH * 0.82, 400);
    g2.addColorStop(0.0, `rgba(56, 189, 248, ${0.16 + 0.06 * (1 - pulse)})`);
    g2.addColorStop(1.0, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(rx, ry, cardW, cardH);

    // Subtle grid lines
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    for (let gx = rx + 60; gx < rx + cardW; gx += 60) {
      ctx.beginPath(); ctx.moveTo(gx, ry); ctx.lineTo(gx, ry + cardH); ctx.stroke();
    }
    for (let gy = ry + 60; gy < ry + cardH; gy += 60) {
      ctx.beginPath(); ctx.moveTo(rx, gy); ctx.lineTo(rx + cardW, gy); ctx.stroke();
    }

    // Animated top sheen sweep
    const sheenX = rx + cardW * ((p * 1.4) % 1.4 - 0.2);
    const sheenGrad = ctx.createLinearGradient(sheenX - 160, ry, sheenX + 160, ry);
    sheenGrad.addColorStop(0, "rgba(165, 180, 252, 0)");
    sheenGrad.addColorStop(0.5, "rgba(165, 180, 252, 0.85)");
    sheenGrad.addColorStop(1, "rgba(165, 180, 252, 0)");
    ctx.strokeStyle = sheenGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx + 40, ry + 1.5);
    ctx.lineTo(rx + cardW - 40, ry + 1.5);
    ctx.stroke();

    ctx.restore();

    // Outer specular border
    ctx.strokeStyle = "rgba(129, 140, 248, 0.45)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(rx, ry, cardW, cardH, radius);
    ctx.stroke();

    // Animated corner L-brackets
    const brkLen = 28 * pillT;
    ctx.strokeStyle = "#818CF8";
    ctx.lineWidth = 2.2;
    const corners = [
      [rx + 22, ry + 22, 1, 1],
      [rx + cardW - 22, ry + 22, -1, 1],
      [rx + 22, ry + cardH - 22, 1, -1],
      [rx + cardW - 22, ry + cardH - 22, -1, -1]
    ];
    corners.forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * brkLen);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * brkLen, cy);
      ctx.stroke();
    });

    // Vertically center the content stack inside the 600px hero stage
    const pillH = 34;
    const totalStackH = pillH + 34 + titleBlockH + (hasSubtitle ? (30 + 3 + 26 + subBlockH) : 28);
    let yCursor = -totalStackH / 2;

    // 2. Top Pill Badge
    if (pillT > 0.01) {
      ctx.save();
      ctx.globalAlpha = totalAlpha * pillT;
      const py = yCursor + (1.0 - pillT) * 12;
      const pw = 250;
      ctx.fillStyle = "rgba(99, 102, 241, 0.22)";
      ctx.beginPath();
      ctx.roundRect(-pw / 2, py, pw, pillH, 17);
      ctx.fill();
      ctx.strokeStyle = "rgba(165, 180, 252, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = "700 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#C7D2FE";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦  STATUTORY TOPIC  ✦", 0, py + pillH / 2 + 0.5);
      ctx.restore();
    }
    yCursor += pillH + 34;

    // 3. Hero Title Lines
    if (titleT > 0.01) {
      ctx.save();
      ctx.globalAlpha = totalAlpha * titleT;
      const tyOff = (1.0 - titleT) * 20;
      ctx.font = titleFont;
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(99, 102, 241, 0.35)";
      ctx.shadowBlur = 18;
      titleLines.forEach((line, li) => {
        ctx.fillText(line, 0, yCursor + li * titleLineH + titleLineH / 2 + tyOff);
      });
      ctx.restore();
    }
    yCursor += titleBlockH + 28;

    // 4. Expanding Gold-Indigo Gradient Divider
    if (divT > 0.01) {
      const divW = 540 * divT;
      const dGrad = ctx.createLinearGradient(-divW / 2, 0, divW / 2, 0);
      dGrad.addColorStop(0, "rgba(99, 102, 241, 0)");
      dGrad.addColorStop(0.25, "#818CF8");
      dGrad.addColorStop(0.5, "#FBBF24");
      dGrad.addColorStop(0.75, "#38BDF8");
      dGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.roundRect(-divW / 2, yCursor, divW, 3, 1.5);
      ctx.fill();
    }
    yCursor += 28;

    // 5. Subtitle / Section Reference
    if (hasSubtitle && subT > 0.01) {
      ctx.save();
      ctx.globalAlpha = totalAlpha * subT;
      const syOff = (1.0 - subT) * 14;
      ctx.font = subFont;
      ctx.fillStyle = "#38BDF8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      subLines.forEach((sLine, sIdx) => {
        ctx.fillText(sLine, 0, yCursor + sIdx * subLineH + subLineH / 2 + syOff);
      });
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Renders a sleek, compact top heading banner when other shapes coexist on the same slide.
   * Occupies only the top ~72px strip (y=14..82) so all canvas grid positions remain completely clear.
   */
  function drawHeadingBanner(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const titleText = (actor.titleText || actor.textLabel || "Statutory Topic").trim();
    const p = durationMs > 0 ? Math.min(1.0, Math.max(0.0, timeMs / durationMs)) : 1.0;

    let alpha = 1.0;
    let offsetY = 0;
    if (!isSettle && p < 0.08) {
      const t = window.TWEEN.ease.easeOutCubic(p / 0.08);
      alpha = t;
      offsetY = (1.0 - t) * -12;
    }

    ctx.save();
    ctx.globalAlpha = alpha;

    const bannerW = 1140;
    const bannerH = 56;
    const bx = (1280 - bannerW) / 2;
    const by = 14 + offsetY;

    ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;

    const bgGrad = ctx.createLinearGradient(bx, by, bx + bannerW, by + bannerH);
    bgGrad.addColorStop(0.0, "rgba(15, 23, 42, 0.94)");
    bgGrad.addColorStop(0.5, "rgba(30, 41, 82, 0.92)");
    bgGrad.addColorStop(1.0, "rgba(15, 23, 42, 0.94)");

    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bannerW, bannerH, 14);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(99, 102, 241, 0.45)";
    ctx.stroke();

    // Accent pill on the left
    const pillW = 110;
    const pillH = 26;
    const px = bx + 16;
    const py = by + (bannerH - pillH) / 2;
    ctx.fillStyle = "rgba(99, 102, 241, 0.22)";
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 13);
    ctx.fill();
    ctx.font = "700 11px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#A5B4FC";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("STATUTORY", px + pillW / 2, py + pillH / 2 + 0.5);

    // Title text centered in remaining space
    const textCenterX = bx + 136 + (bannerW - 152) / 2;
    const maxTextW = bannerW - 168;
    let fontSize = 22;
    ctx.font = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    while (fontSize > 15 && ctx.measureText(titleText).width > maxTextW) {
      fontSize -= 1;
      ctx.font = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(titleText, textCenterX, by + bannerH / 2 + 1, maxTextW);

    ctx.restore();
  }

  /**
   * Renders the Para Layout:
   * - Sticky top heading banner (pinned while paragraphs scroll beneath)
   * - Comprehensive paragraph cards revealed sequentially as each dialogue completes
   * - Smooth eased auto-scroll whenever the next revealed paragraph exceeds the visible viewport
   * - Active paragraph highlight + subtle scroll progress indicator
   */
  function drawParaLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const paragraphs = actor.paragraphs || [];
    const headingText = (actor.heading || actor.textLabel || "STATUTORY EXPLANATION").trim();
    drawLayoutStickyHeader(ctx, "EXPLANATION", headingText, timeMs, actor.headingStartMs, isSettle);
    if (paragraphs.length === 0) return;

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const cardX = 90, cardW = 1100;
    const textFont = "500 19.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 29;
    const textMaxW = cardW - 108;

    let curY = viewTop + 8;
    const measured = paragraphs.map((p, idx) => {
      const lines = wrapMindMapText(ctx, p.text || "", textMaxW, textFont);
      const cardH = Math.max(78, lines.length * lineH + 34);
      const box = { p, idx, lines, x: cardX, y: curY, w: cardW, h: cardH };
      curY += cardH + 16;
      return box;
    });

    const totalContentH = curY - (viewTop + 8);
    const lastVisibleIdx = getLastVisibleIdx(paragraphs, timeMs, isSettle);
    if (lastVisibleIdx < 0) return;

    const scrollY = computeLayoutAutoScroll(measured, "p", lastVisibleIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    for (let i = 0; i <= lastVisibleIdx; i++) {
      const box = measured[i];
      const sMs = box.p.startMs !== undefined ? box.p.startMs : (i * 1500);
      const eMs = box.p.endMs !== undefined ? box.p.endMs : (sMs + 2500);
      const isActive = !isSettle && (timeMs >= sMs && timeMs <= eMs);
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const easedEnter = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = box.y - scrollY + (1.0 - easedEnter) * 14;
      if (drawY + box.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = easedEnter;
      ctx.shadowColor = isActive ? "rgba(37, 99, 235, 0.14)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 18 : 10;
      ctx.shadowOffsetY = 4;

      ctx.fillStyle = isActive ? "#EEF2FF" : "#F8FAFF";
      ctx.beginPath();
      ctx.roundRect(box.x, drawY, box.w, box.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? "#2563EB" : "#CBD5E1";
      ctx.stroke();

      if (isActive) {
        ctx.fillStyle = "#2563EB";
        ctx.beginPath();
        ctx.roundRect(box.x, drawY + 10, 4, box.h - 20, 2);
        ctx.fill();
      }

      const badgeX = box.x + 22, badgeY = drawY + 20;
      ctx.fillStyle = isActive ? "#4F46E5" : "#E0E7FF";
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, 36, 30, 8);
      ctx.fill();
      ctx.font = "800 13.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = isActive ? "#FFFFFF" : "#3730A3";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), badgeX + 17, badgeY + 14.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      box.lines.forEach((ln, li) => ctx.fillText(ln, box.x + 74, drawY + 18 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * Shared Corporate White Header Bar
   */
  function fitTextWithEllipsis(ctx, str, maxW) {
    const s = String(str || "").trim();
    if (!s || ctx.measureText(s).width <= maxW) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(s.slice(0, mid) + "…").width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return s.slice(0, lo) + "…";
  }

  function drawLayoutStickyHeader(ctx, badgeText, headingText, timeMs, headStart, isSettle) {
    const headAlpha = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - (headStart || 0)) / 300));
    if (headAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = headAlpha;
    const hx = 70, hy = 24, hw = 1140, hh = 64;

    ctx.shadowColor = "rgba(49, 46, 129, 0.22)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;

    // Royal Indigo Gradient Banner (cohesive with dark title slides, vibrant & authoritative)
    const hdrGrad = ctx.createLinearGradient(hx, hy, hx + hw, hy + hh);
    hdrGrad.addColorStop(0, "#1E1B4B");
    hdrGrad.addColorStop(0.55, "#312E81");
    hdrGrad.addColorStop(1, "#4338CA");
    ctx.fillStyle = hdrGrad;
    ctx.beginPath();
    ctx.roundRect(hx, hy, hw, hh, 14);
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Subtle luminous top-edge sheen
    ctx.strokeStyle = "rgba(165, 180, 252, 0.32)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Warm Amber-Gold Accent Bar on Left
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.roundRect(hx + 8, hy + 12, 5, hh - 24, 2.5);
    ctx.fill();

    // Glowing Category Tag Pill
    ctx.font = "800 12px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const pillW = Math.max(126, ctx.measureText(badgeText).width + 28);
    const pillH = 28, px = hx + 24, py = hy + (hh - pillH) / 2;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(199, 210, 254, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#FEF3C7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, px + pillW / 2, py + pillH / 2 + 0.5);

    const textStartX = px + pillW + 18;
    let slidePillW = 0;
    const pl = window.PRESENTATION_PLAYER;
    if (pl && pl.data && Array.isArray(pl.data.scenes) && pl.data.scenes.length > 0) {
      const sText = `Slide ${(pl.currentSlideIdx || 0) + 1} / ${pl.data.scenes.length}`;
      ctx.font = "700 12px 'JetBrains Mono', monospace";
      slidePillW = Math.max(84, ctx.measureText(sText).width + 22);
      const spx = hx + hw - slidePillW - 18, spy = hy + (hh - 28) / 2;
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.beginPath();
      ctx.roundRect(spx, spy, slidePillW, 28, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(199, 210, 254, 0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#E0E7FF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sText, spx + slidePillW / 2, spy + 14.5);
    }

    const maxTitleW = hw - (textStartX - hx) - (slidePillW ? slidePillW + 34 : 24);
    let titleSize = 22;
    ctx.font = `800 ${titleSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    while (titleSize > 15 && ctx.measureText(headingText).width > maxTitleW) {
      titleSize -= 1;
      ctx.font = `800 ${titleSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(headingText, textStartX, hy + hh / 2 + 1, maxTitleW);
    ctx.restore();
  }

  function computeLayoutAutoScroll(measured, itemProp, lastVisibleIdx, timeMs, viewBottom, isSettle) {
    const getScroll = (idx) => {
      if (idx < 0) return 0;
      const b = measured[idx];
      return Math.max(0, (b.y + b.h) - (viewBottom - 16));
    };
    let scrollY = getScroll(lastVisibleIdx);
    if (!isSettle && lastVisibleIdx > 0) {
      const item = itemProp ? measured[lastVisibleIdx][itemProp] : measured[lastVisibleIdx].item;
      const activeStart = (item && item.startMs) || 0;
      const elapsed = timeMs - activeStart;
      if (elapsed >= 0 && elapsed < 480) {
        const prevS = getScroll(lastVisibleIdx - 1);
        const eased = window.TWEEN.ease.easeInOutCubic(elapsed / 480);
        scrollY = prevS + (scrollY - prevS) * eased;
      }
    }
    return scrollY;
  }

  function drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH) {
    if (totalContentH <= viewH) return;
    const maxScroll = Math.max(1, totalContentH - viewH + 18);
    const trackX = 1216, trackY = viewTop + 6, trackH = viewH - 12;
    const thumbH = Math.max(40, Math.round((viewH / totalContentH) * trackH));
    const thumbY = trackY + Math.round(Math.min(1, scrollY / maxScroll) * (trackH - thumbH));
    ctx.save();
    ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, 5, trackH, 3);
    ctx.fill();
    ctx.fillStyle = "#2563EB";
    ctx.beginPath();
    ctx.roundRect(trackX, thumbY, 5, thumbH, 3);
    ctx.fill();
    ctx.restore();
  }

  function getLastVisibleIdx(items, timeMs, isSettle) {
    if (isSettle) return items.length - 1;
    let last = -1;
    for (let i = 0; i < items.length; i++) {
      const s = items[i].startMs !== undefined ? items[i].startMs : (i * 1500);
      if (timeMs >= s) last = i;
    }
    return last;
  }

  /**
   * 1) Corporate Comparison Layout (Clean White VS Contrast Cards)
   */
  function drawCompareLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const rows = actor.items || [];
    drawLayoutStickyHeader(ctx, "COMPARISON", (actor.heading || "COMPARISON").trim(), timeMs, actor.headingStartMs, isSettle);

    const hdrY = 96, hdrH = 44;
    const leftX = 70, gapW = 54, sideW = (1140 - gapW) / 2;
    const rightX = leftX + sideW + gapW;
    const centerX = 640;

    ctx.save();
    // Persistent Soft Pastel Column Backing Panels (Left Sky-Cobalt, Right Mint-Emerald)
    ctx.save();
    ctx.fillStyle = "#EFF6FF";
    ctx.strokeStyle = "#BFDBFE";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(leftX - 10, hdrY - 4, sideW + 20, 694 - hdrY, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ECFDF5";
    ctx.strokeStyle = "#A7F3D0";
    ctx.beginPath();
    ctx.roundRect(rightX - 10, hdrY - 4, sideW + 20, 694 - hdrY, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Left Column Banner (Vibrant Royal Blue Gradient)
    const lHdrGrad = ctx.createLinearGradient(leftX, hdrY, leftX + sideW, hdrY);
    lHdrGrad.addColorStop(0, "#1D4ED8");
    lHdrGrad.addColorStop(1, "#2563EB");
    ctx.fillStyle = lHdrGrad;
    ctx.beginPath();
    ctx.roundRect(leftX, hdrY, sideW, hdrH, 10);
    ctx.fill();
    ctx.font = "800 15.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((actor.leftCol || "Option A").toUpperCase(), leftX + sideW / 2, hdrY + hdrH / 2 + 0.5, sideW - 28);

    // Right Column Banner (Vibrant Emerald Gradient)
    const rHdrGrad = ctx.createLinearGradient(rightX, hdrY, rightX + sideW, hdrY);
    rHdrGrad.addColorStop(0, "#047857");
    rHdrGrad.addColorStop(1, "#059669");
    ctx.fillStyle = rHdrGrad;
    ctx.beginPath();
    ctx.roundRect(rightX, hdrY, sideW, hdrH, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText((actor.rightCol || "Option B").toUpperCase(), rightX + sideW / 2, hdrY + hdrH / 2 + 0.5, sideW - 28);

    // Center Warm Amber-Gold VS Badge
    ctx.save();
    ctx.shadowColor = "rgba(217, 119, 6, 0.35)";
    ctx.shadowBlur = 12;
    const vsGrad = ctx.createLinearGradient(centerX - 22, hdrY, centerX + 22, hdrY + hdrH);
    vsGrad.addColorStop(0, "#F59E0B");
    vsGrad.addColorStop(1, "#D97706");
    ctx.fillStyle = vsGrad;
    ctx.beginPath();
    ctx.arc(centerX, hdrY + hdrH / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = "800 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("VS", centerX, hdrY + hdrH / 2 + 0.5);
    ctx.restore();
    ctx.restore();

    if (rows.length === 0) return;
    const lastIdx = getLastVisibleIdx(rows, timeMs, isSettle);
    if (lastIdx < 0) return;

    const viewTop = 152, viewBottom = 692, viewH = viewBottom - viewTop;
    const textFont = "500 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 25;

    let curY = viewTop + 6;
    const measured = rows.map((item, idx) => {
      const lLines = wrapMindMapText(ctx, item.left || "", sideW - 40, textFont);
      const rLines = wrapMindMapText(ctx, item.right || "", sideW - 40, textFont);
      const maxLines = Math.max(lLines.length, rLines.length);
      const cardH = Math.max(66, maxLines * lineH + 28);
      const chipH = item.basis ? 24 : 0;
      const totalRowH = chipH + (chipH ? 6 : 0) + cardH;
      const box = { item, idx, lLines, rLines, cardH, chipH, y: curY, h: totalRowH };
      curY += totalRowH + 16;
      return box;
    });

    const totalContentH = curY - (viewTop + 6);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;

      let cardY = drawY;
      if (b.item.basis) {
        ctx.font = "700 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        const basisTxt = b.item.basis.toUpperCase();
        const chipW = Math.min(460, Math.max(140, ctx.measureText(basisTxt).width + 28));
        ctx.fillStyle = isActive ? "#1E3A8A" : "#E2E8F0";
        ctx.beginPath();
        ctx.roundRect(centerX - chipW / 2, drawY, chipW, 24, 12);
        ctx.fill();
        ctx.fillStyle = isActive ? "#FFFFFF" : "#334155";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(basisTxt, centerX, drawY + 12.5, chipW - 16);
        cardY += 30;
      }

      // Left Card
      ctx.shadowColor = isActive ? "rgba(37, 99, 235, 0.14)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? "#EFF6FF" : "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(leftX, cardY, sideW, b.cardH, 10);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? "#2563EB" : "#CBD5E1";
      ctx.stroke();
      ctx.fillStyle = "#2563EB";
      ctx.beginPath();
      ctx.roundRect(leftX, cardY + 8, 4, b.cardH - 16, 2);
      ctx.fill();

      // Right Card
      ctx.shadowColor = isActive ? "rgba(5, 150, 105, 0.14)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? "#ECFDF5" : "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(rightX, cardY, sideW, b.cardH, 10);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? "#059669" : "#CBD5E1";
      ctx.stroke();
      ctx.fillStyle = "#059669";
      ctx.beginPath();
      ctx.roundRect(rightX + sideW - 4, cardY + 8, 4, b.cardH - 16, 2);
      ctx.fill();

      // Center Contrast Symbol (≠)
      ctx.fillStyle = isActive ? "#1E3A8A" : "#E2E8F0";
      ctx.beginPath();
      ctx.arc(centerX, cardY + b.cardH / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = isActive ? "#FFFFFF" : "#475569";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("≠", centerX, cardY + b.cardH / 2 + 0.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.lLines.forEach((ln, li) => ctx.fillText(ln, leftX + 20, cardY + 14 + li * lineH));
      b.rLines.forEach((ln, li) => ctx.fillText(ln, rightX + 20, cardY + 14 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 2) Corporate Timeline Layout
   */
  function drawTimelineLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "TIMELINE", (actor.heading || "STATUTORY TIMELINE").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const spineX = 205, cardX = 258, cardW = 922;
    const textFont = "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 27;

    let curY = viewTop + 10;
    const measured = items.map((item, idx) => {
      const lines = wrapMindMapText(ctx, item.text || "", cardW - 44, textFont);
      const cardH = Math.max(74, lines.length * lineH + 34);
      const box = { item, idx, lines, x: cardX, y: curY, w: cardW, h: cardH };
      curY += cardH + 20;
      return box;
    });

    const totalContentH = curY - (viewTop + 10);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    if (lastIdx >= 1) {
      const firstY = measured[0].y + measured[0].h / 2 - scrollY;
      const lastY = measured[lastIdx].y + measured[lastIdx].h / 2 - scrollY;
      const spineGrad = ctx.createLinearGradient(spineX, firstY, spineX, Math.max(firstY + 1, lastY));
      spineGrad.addColorStop(0, "#4F46E5");
      spineGrad.addColorStop(0.5, "#0284C7");
      spineGrad.addColorStop(1, "#059669");
      ctx.strokeStyle = spineGrad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(spineX, firstY);
      ctx.lineTo(spineX, lastY);
      ctx.stroke();
    }

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      const cy = drawY + b.h / 2;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;

      // Date Pill on left of spine
      ctx.font = "700 12.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      const dLabel = (b.item.dateLabel || `STEP ${i + 1}`).toUpperCase();
      const dW = Math.min(155, Math.max(88, ctx.measureText(dLabel).width + 24));
      ctx.fillStyle = isActive ? "#4F46E5" : "#EEF2FF";
      ctx.beginPath();
      ctx.roundRect(spineX - dW - 22, cy - 16, dW, 32, 16);
      ctx.fill();
      ctx.strokeStyle = isActive ? "#312E81" : "#A5B4FC";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = isActive ? "#FFFFFF" : "#1E293B";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(dLabel, spineX - 22 - dW / 2, cy + 0.5, dW - 14);

      // Spine Node
      ctx.fillStyle = isActive ? "#2563EB" : "#FFFFFF";
      ctx.beginPath();
      ctx.arc(spineX, cy, isActive ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isActive ? "#1E3A8A" : "#475569";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.strokeStyle = isActive ? "#2563EB" : "#94A3B8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spineX + 9, cy);
      ctx.lineTo(b.x, cy);
      ctx.stroke();

      ctx.shadowColor = isActive ? "rgba(37, 99, 235, 0.14)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? "#EEF2FF" : "#F8FAFF";
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? "#2563EB" : "#CBD5E1";
      ctx.stroke();

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 22, drawY + 18 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 3) Corporate Proviso & Exception Stack
   */
  function drawProvisoLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "STATUTORY STRUCTURE", (actor.heading || "PROVISION & PROVISOS").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const KIND_STYLE = {
      rule:        { label: "MAIN PROVISION", color: "#1D4ED8", pillBg: "#EFF6FF", activeBg: "#F0F7FF", indent: 0 },
      proviso:     { label: "PROVISO",        color: "#B45309", pillBg: "#FFFBEB", activeBg: "#FEF9EE", indent: 42 },
      exception:   { label: "EXCEPTION",      color: "#DC2626", pillBg: "#FEF2F2", activeBg: "#FFF5F5", indent: 42 },
      explanation: { label: "EXPLANATION",    color: "#047857", pillBg: "#ECFDF5", activeBg: "#F0FDF9", indent: 42 }
    };

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const baseX = 90, baseW = 1100;
    const textFont = "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 27;

    let curY = viewTop + 8;
    const measured = items.map((item, idx) => {
      const st = KIND_STYLE[item.kind] || KIND_STYLE.rule;
      const x = baseX + st.indent;
      const w = baseW - st.indent;
      const lines = wrapMindMapText(ctx, item.text || "", w - 44, textFont);
      const cardH = Math.max(92, lines.length * lineH + 56);
      const box = { item, idx, st, lines, x, y: curY, w, h: cardH };
      curY += cardH + 16;
      return box;
    });

    const totalContentH = curY - (viewTop + 8);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;

      if (b.st.indent > 0) {
        ctx.strokeStyle = b.st.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(baseX + 18, drawY - 10);
        ctx.lineTo(baseX + 18, drawY + 26);
        ctx.lineTo(b.x, drawY + 26);
        ctx.stroke();
      }

      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? b.st.pillBg : b.st.activeBg;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? b.st.color : b.st.color + "55";
      ctx.stroke();

      ctx.fillStyle = b.st.color;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY + 10, 5, b.h - 20, 2.5);
      ctx.fill();

      ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      const pw = ctx.measureText(b.st.label).width + 24;
      ctx.fillStyle = b.st.pillBg;
      ctx.beginPath();
      ctx.roundRect(b.x + 22, drawY + 14, pw, 24, 6);
      ctx.fill();
      ctx.fillStyle = b.st.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.st.label, b.x + 22 + pw / 2, drawY + 26.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 22, drawY + 46 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 4) Corporate Data Table Layout (Big-4 Crisp White/Slate Sheet)
   */
  function drawTableLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const rows = actor.items || [];
    const rawCols = actor.columns || ["Particulars", "Rule / Rate"];
    // Auto-trim empty trailing columns if rows consistently have fewer cells than declared headers
    const maxRowCells = rows.reduce((mx, r) => Math.max(mx, (r.cells || []).filter(c => String(c || "").trim()).length), 0);
    const cols = (maxRowCells >= 2 && maxRowCells < rawCols.length) ? rawCols.slice(0, maxRowCells) : rawCols;
    drawLayoutStickyHeader(ctx, "RATE / DATA TABLE", (actor.heading || "STATUTORY TABLE").trim(), timeMs, actor.headingStartMs, isSettle);

    const bx = 70, bw = 1140, hdrY = 96, hdrH = 44;
    const colCount = Math.max(2, cols.length);
    const colW = bw / colCount;

    // Executive Deep Slate Table Header
    ctx.save();
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.roundRect(bx, hdrY, bw, hdrH, [10, 10, 0, 0]);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    for (let ci = 1; ci < colCount; ci++) {
      ctx.beginPath();
      ctx.moveTo(bx + ci * colW, hdrY);
      ctx.lineTo(bx + ci * colW, hdrY + hdrH);
      ctx.stroke();
    }

    ctx.font = "700 14px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    cols.forEach((cName, ci) => {
      ctx.fillText(String(cName).toUpperCase(), bx + ci * colW + 18, hdrY + hdrH / 2 + 0.5, colW - 32);
    });
    ctx.restore();

    if (rows.length === 0) return;
    const lastIdx = getLastVisibleIdx(rows, timeMs, isSettle);
    if (lastIdx < 0) return;

    const viewTop = hdrY + hdrH, viewBottom = 692, viewH = viewBottom - viewTop;
    const textFont = "500 17px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const rateFont = "700 17px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 24;

    let curY = viewTop;
    const measured = rows.map((item, idx) => {
      const cellLines = [];
      let maxL = 1;
      for (let ci = 0; ci < colCount; ci++) {
        const val = (item.cells && item.cells[ci] !== undefined) ? item.cells[ci] : "";
        const cellFont = (ci === colCount - 1) ? rateFont : textFont;
        const wrapped = wrapMindMapText(ctx, val, colW - 40, cellFont);
        cellLines.push(wrapped);
        if (wrapped.length > maxL) maxL = wrapped.length;
      }
      const rowH = Math.max(54, maxL * lineH + 24);
      const box = { item, idx, cellLines, x: bx, y: curY, w: bw, h: rowH };
      curY += rowH;
      return box;
    });

    const totalContentH = curY - viewTop;
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop, 1280, viewH + 4);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 280));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;
      const isLastRow = (i === lastIdx);
      ctx.fillStyle = isActive ? "#EFF6FF" : (i % 2 === 0 ? "#FFFFFF" : "#F8FAFC");
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, isLastRow ? [0, 0, 10, 10] : 0);
      ctx.fill();

      ctx.strokeStyle = isActive ? "#2563EB" : "#CBD5E1";
      ctx.lineWidth = isActive ? 1.6 : 1.0;
      ctx.stroke();

      if (isActive) {
        ctx.fillStyle = "#2563EB";
        ctx.fillRect(b.x, drawY, 4, b.h);
      }

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.cellLines.forEach((lines, ci) => {
        if (ci > 0) {
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b.x + ci * colW, drawY);
          ctx.lineTo(b.x + ci * colW, drawY + b.h);
          ctx.stroke();
        }
        const isLastCol = (ci === colCount - 1);
        ctx.font = isLastCol ? rateFont : textFont;
        ctx.fillStyle = ci === 0 ? "#0F172A" : (isLastCol ? "#047857" : "#334155");
        lines.forEach((ln, li) => ctx.fillText(ln, b.x + ci * colW + 18, drawY + 12 + li * lineH, colW - 36));
      });
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 5) Corporate Case Study Breakdown
   */
  function drawCaseLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "CASE ANALYSIS", (actor.heading || "CASE STUDY").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const STAGE_STYLE = {
      facts:     { label: "FACTS",             color: "#0284C7", pillBg: "#E0F2FE", activeBg: "#F0F9FF" },
      issue:     { label: "LEGAL ISSUE",       color: "#B45309", pillBg: "#FEF3C7", activeBg: "#FFFBEB" },
      provision: { label: "APPLICABLE LAW",    color: "#4338CA", pillBg: "#E0E7FF", activeBg: "#EEF2FF" },
      held:      { label: "HELD / CONCLUSION", color: "#047857", pillBg: "#D1FAE5", activeBg: "#ECFDF5" }
    };

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const cardX = 90, cardW = 1100;
    const textFont = "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 27;

    let curY = viewTop + 8;
    const measured = items.map((item, idx) => {
      const st = STAGE_STYLE[item.stage] || STAGE_STYLE.facts;
      const lines = wrapMindMapText(ctx, item.text || "", cardW - 44, textFont);
      const cardH = Math.max(92, lines.length * lineH + 56);
      const box = { item, idx, st, lines, x: cardX, y: curY, w: cardW, h: cardH };
      curY += cardH + 16;
      return box;
    });

    const totalContentH = curY - (viewTop + 8);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;
      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? b.st.pillBg : b.st.activeBg;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? b.st.color : b.st.color + "55";
      ctx.stroke();

      ctx.fillStyle = b.st.color;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY + 10, 5, b.h - 20, 2.5);
      ctx.fill();

      ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      const pw = ctx.measureText(b.st.label).width + 24;
      ctx.fillStyle = b.st.pillBg;
      ctx.beginPath();
      ctx.roundRect(b.x + 22, drawY + 14, pw, 24, 6);
      ctx.fill();
      ctx.fillStyle = b.st.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.st.label, b.x + 22 + pw / 2, drawY + 26.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 22, drawY + 46 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 6) Corporate Multi-Branch Decision Flowchart
   */
  function drawFlowLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "DECISION FLOW", (actor.heading || "PROCESS & DECISION FLOW").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const FLOW_STYLE = {
      step: { label: "DECISION / STEP", color: "#1D4ED8", pillBg: "#EFF6FF", activeBg: "#F0F7FF" },
      yes:  { label: "YES  ✓",          color: "#047857", pillBg: "#D1FAE5", activeBg: "#ECFDF5" },
      no:   { label: "NO  ✕",           color: "#DC2626", pillBg: "#FEE2E2", activeBg: "#FEF2F2" },
      end:  { label: "FINAL OUTCOME",   color: "#0F172A", pillBg: "#E2E8F0", activeBg: "#F1F5F9" }
    };

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const textFont = "500 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 25;

    const rows = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if ((it.kind === "yes" || it.kind === "no") && i + 1 < items.length && (items[i + 1].kind === "yes" || items[i + 1].kind === "no") && items[i + 1].kind !== it.kind) {
        const yesIt = it.kind === "yes" ? { item: it, origIdx: i } : { item: items[i + 1], origIdx: i + 1 };
        const noIt  = it.kind === "no"  ? { item: it, origIdx: i } : { item: items[i + 1], origIdx: i + 1 };
        rows.push({ type: "fork", left: yesIt, right: noIt });
        i++;
      } else {
        rows.push({ type: "single", node: { item: it, origIdx: i } });
      }
    }

    let curY = viewTop + 10;
    const centerW = 840, centerX = 220;
    const branchW = 540, leftX = 70, rightX = 670;

    const measuredRows = rows.map((r) => {
      if (r.type === "fork") {
        const lLines = wrapMindMapText(ctx, r.left.item.text || "", branchW - 38, textFont);
        const rLines = wrapMindMapText(ctx, r.right.item.text || "", branchW - 38, textFont);
        const h = Math.max(96, Math.max(lLines.length, rLines.length) * lineH + 54);
        const obj = { ...r, lLines, rLines, y: curY, h };
        curY += h + 38;
        return obj;
      } else {
        const lines = wrapMindMapText(ctx, r.node.item.text || "", centerW - 180, textFont);
        const h = Math.max(74, lines.length * lineH + 34);
        const x = r.node.item.kind === "yes" ? leftX : (r.node.item.kind === "no" ? rightX : centerX);
        const w = (r.node.item.kind === "yes" || r.node.item.kind === "no") ? branchW : centerW;
        const obj = { ...r, lines, x, w, y: curY, h };
        curY += h + 36;
        return obj;
      }
    });

    const totalContentH = curY - (viewTop + 10);
    let lastRowIdx = 0;
    measuredRows.forEach((mr, ri) => {
      if (mr.type === "fork") {
        if (mr.left.origIdx <= lastIdx || mr.right.origIdx <= lastIdx) lastRowIdx = ri;
      } else if (mr.node.origIdx <= lastIdx) {
        lastRowIdx = ri;
      }
    });
    const getRowScroll = (ri) => Math.max(0, (measuredRows[ri].y + measuredRows[ri].h) - (viewBottom - 16));
    let scrollY = getRowScroll(lastRowIdx);
    if (!isSettle && lastRowIdx > 0) {
      const activeStart = items[lastIdx].startMs || 0;
      const elapsed = timeMs - activeStart;
      if (elapsed >= 0 && elapsed < 480) {
        const prevS = getRowScroll(lastRowIdx - 1);
        scrollY = prevS + (scrollY - prevS) * window.TWEEN.ease.easeInOutCubic(elapsed / 480);
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    const drawForkBranch = (nodeInfo, lines, x, w, drawY, h, parentMidX, parentBottomY) => {
      if (nodeInfo.origIdx > lastIdx) return;
      const it = nodeInfo.item;
      const st = FLOW_STYLE[it.kind] || FLOW_STYLE.step;
      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const cy = drawY + (1.0 - eased) * 12;
      const branchMidX = x + w / 2;

      ctx.save();
      ctx.globalAlpha = eased;

      if (parentBottomY !== null) {
        const growthT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs + 180) / 360));
        const cpY = (parentBottomY + cy) / 2;
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(parentMidX, parentBottomY + 2);
        ctx.bezierCurveTo(parentMidX, cpY, branchMidX, cpY, branchMidX, cy - 5);
        ctx.stroke();

        if (!isSettle && growthT > 0.02 && growthT < 0.98) {
          const t = window.TWEEN.ease.easeInOutCubic(growthT);
          const u = 1 - t;
          const dx = u*u*u*parentMidX + 3*u*u*t*parentMidX + 3*u*t*t*branchMidX + t*t*t*branchMidX;
          const dy = u*u*u*(parentBottomY+2) + 3*u*u*t*cpY + 3*u*t*t*cpY + t*t*t*(cy-5);
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.moveTo(branchMidX, cy);
        ctx.lineTo(branchMidX - 6, cy - 9);
        ctx.lineTo(branchMidX + 6, cy - 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? st.pillBg : st.activeBg;
      ctx.beginPath();
      ctx.roundRect(x, cy, w, h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.2;
      ctx.strokeStyle = isActive ? st.color : st.color + "66";
      ctx.stroke();

      ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = st.pillBg;
      ctx.beginPath();
      ctx.roundRect(x + 18, cy + 12, 86, 24, 6);
      ctx.fill();
      ctx.fillStyle = st.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(st.label, x + 18 + 43, cy + 24.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((ln, li) => ctx.fillText(ln, x + 18, cy + 44 + li * lineH));
      ctx.restore();
    };

    measuredRows.forEach((mr, ri) => {
      const drawY = mr.y - scrollY;
      if (drawY + mr.h < viewTop - 20 || drawY > viewBottom + 20) return;
      const prevRow = ri > 0 ? measuredRows[ri - 1] : null;
      const parentBottomY = prevRow ? (prevRow.y + prevRow.h - scrollY) : null;

      if (mr.type === "fork") {
        drawForkBranch(mr.left, mr.lLines, leftX, branchW, drawY, mr.h, 640, parentBottomY);
        drawForkBranch(mr.right, mr.rLines, rightX, branchW, drawY, mr.h, 640, parentBottomY);
      } else {
        const n = mr.node;
        if (n.origIdx > lastIdx) return;
        const st = FLOW_STYLE[n.item.kind] || FLOW_STYLE.step;
        const sMs = n.item.startMs || 0, eMs = n.item.endMs || (sMs + 2500);
        const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
        const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
        const eased = window.TWEEN.ease.easeOutCubic(enterT);
        const cy = drawY + (1.0 - eased) * 12;

        ctx.save();
        ctx.globalAlpha = eased;

        if (parentBottomY !== null) {
          const cpY = (parentBottomY + cy) / 2;
          ctx.save();
          ctx.strokeStyle = st.color;
          ctx.lineWidth = 2.4;
          if (prevRow.type === "fork") {
            const lx = leftX + branchW / 2, rx = rightX + branchW / 2;
            ctx.beginPath();
            ctx.moveTo(lx, parentBottomY + 2);
            ctx.bezierCurveTo(lx, cpY, 640, cpY, 640, cy - 5);
            ctx.moveTo(rx, parentBottomY + 2);
            ctx.bezierCurveTo(rx, cpY, 640, cpY, 640, cy - 5);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(640, parentBottomY + 2);
            ctx.lineTo(640, cy - 5);
            ctx.stroke();
          }
          ctx.fillStyle = st.color;
          ctx.beginPath();
          ctx.moveTo(640, cy);
          ctx.lineTo(640 - 6, cy - 9);
          ctx.lineTo(640 + 6, cy - 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
        ctx.shadowBlur = isActive ? 16 : 8;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = isActive ? st.pillBg : st.activeBg;
        ctx.beginPath();
        ctx.roundRect(mr.x, cy, mr.w, mr.h, 12);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.lineWidth = isActive ? 2.0 : 1.2;
        ctx.strokeStyle = isActive ? st.color : st.color + "66";
        ctx.stroke();

        ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        ctx.fillStyle = st.pillBg;
        ctx.beginPath();
        ctx.roundRect(mr.x + 18, cy + (mr.h - 30) / 2, 134, 30, 6);
        ctx.fill();
        ctx.fillStyle = st.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.label, mr.x + 18 + 67, cy + mr.h / 2 + 0.5);

        ctx.font = textFont;
        ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        mr.lines.forEach((ln, li) => ctx.fillText(ln, mr.x + 170, cy + 16 + li * lineH));
        ctx.restore();
      }
    });

    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  function splitTopLevelOp(str, opRegex) {
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        const sub = str.slice(i);
        const m = sub.match(opRegex);
        if (m && m.index === 0) {
          return [str.slice(0, i).trim(), m[0].trim(), str.slice(i + m[0].length).trim()];
        }
      }
    }
    return null;
  }

  function parseMathExpr(expr) {
    let s = String(expr || "").trim();
    if (!s) return { type: "text", val: "" };
    while (s.startsWith("(") && s.endsWith(")")) {
      let d = 0, wrapsAll = true;
      for (let i = 0; i < s.length - 1; i++) {
        if (s[i] === "(") d++;
        else if (s[i] === ")") d--;
        if (d === 0) { wrapsAll = false; break; }
      }
      if (wrapsAll) s = s.slice(1, -1).trim();
      else break;
    }
    const eq = splitTopLevelOp(s, /^=/);
    if (eq) return { type: "row", parts: [parseMathExpr(eq[0]), { type: "op", val: " = " }, parseMathExpr(eq[2])] };
    const div = splitTopLevelOp(s, /^÷/);
    if (div) return { type: "frac", num: parseMathExpr(div[0]), den: parseMathExpr(div[2]) };
    const bin = splitTopLevelOp(s, /^[×*+−-](?=\s)/);
    if (bin && (s.includes("√") || s.includes("sqrt") || s.includes("^"))) {
      return { type: "row", parts: [parseMathExpr(bin[0]), { type: "op", val: ` ${bin[1]} ` }, parseMathExpr(bin[2])] };
    }
    const sqrtMatch = s.match(/^(?:√|sqrt)\s*\(([\s\S]+)\)$/i);
    if (sqrtMatch) return { type: "sqrt", inner: parseMathExpr(sqrtMatch[1]) };
    const powMatch = s.match(/^(.+?)\^(?:\(([^)]+)\)|([^\s+\-×÷=)]+))(.*)$/);
    if (powMatch) {
      const rawBase = powMatch[1].trim();
      const baseNode = (rawBase.startsWith("(") && rawBase.endsWith(")")) ? { type: "text", val: rawBase } : parseMathExpr(rawBase);
      const supNode = { type: "sup", base: baseNode, exp: powMatch[2] || powMatch[3] };
      if (powMatch[4] && powMatch[4].trim()) return { type: "row", parts: [supNode, parseMathExpr(powMatch[4].trim())] };
      return supNode;
    }
    return { type: "text", val: s };
  }

  function measureMathNode(ctx, node, fontSize) {
    ctx.font = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
    if (node.type === "text" || node.type === "op") return { w: ctx.measureText(node.val).width, h: fontSize * 1.3, asc: fontSize * 0.65 };
    if (node.type === "sup") {
      const bm = measureMathNode(ctx, node.base, fontSize);
      const expSize = Math.max(11, Math.round(fontSize * 0.62));
      ctx.font = `800 ${expSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
      return { w: bm.w + ctx.measureText(node.exp).width + 2, h: bm.h + expSize * 0.45, asc: bm.asc + expSize * 0.3 };
    }
    if (node.type === "frac") {
      const subSize = Math.max(13, Math.round(fontSize * 0.88));
      const nm = measureMathNode(ctx, node.num, subSize);
      const dm = measureMathNode(ctx, node.den, subSize);
      return { w: Math.max(nm.w, dm.w) + 28, h: nm.h + dm.h + 14, asc: nm.h + 7 };
    }
    if (node.type === "sqrt") {
      const im = measureMathNode(ctx, node.inner, fontSize);
      const hookW = Math.max(18, fontSize * 0.9);
      return { w: hookW + im.w + 14, h: im.h + 14, asc: im.asc + 10 };
    }
    if (node.type === "row") {
      const pms = node.parts.map(p => measureMathNode(ctx, p, fontSize));
      const maxAsc = Math.max(...pms.map(m => m.asc));
      const maxDesc = Math.max(...pms.map(m => m.h - m.asc));
      return { w: pms.reduce((a, m) => a + m.w, 0), h: maxAsc + maxDesc, asc: maxAsc, partMetrics: pms };
    }
    return { w: 0, h: fontSize, asc: fontSize * 0.5 };
  }

  function drawMathNode(ctx, node, x, centerY, fontSize, color = "#FEF3C7") {
    const m = measureMathNode(ctx, node, fontSize);
    if (node.type === "text" || node.type === "op") {
      ctx.font = `800 ${fontSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
      ctx.fillStyle = node.type === "op" ? "#38BDF8" : color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(node.val, x, centerY);
      return;
    }
    if (node.type === "sup") {
      const bm = measureMathNode(ctx, node.base, fontSize);
      drawMathNode(ctx, node.base, x, centerY + 3, fontSize, color);
      const expSize = Math.max(11, Math.round(fontSize * 0.62));
      ctx.font = `800 ${expSize}px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif`;
      ctx.fillStyle = "#FBBF24";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(node.exp, x + bm.w + 1, centerY - fontSize * 0.36);
      return;
    }
    if (node.type === "frac") {
      const subSize = Math.max(13, Math.round(fontSize * 0.88));
      const nm = measureMathNode(ctx, node.num, subSize);
      const dm = measureMathNode(ctx, node.den, subSize);
      drawMathNode(ctx, node.num, x + (m.w - nm.w) / 2, centerY - nm.h / 2 - 6, subSize, "#FDE68A");
      ctx.strokeStyle = "#FBBF24";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 4, centerY);
      ctx.lineTo(x + m.w - 4, centerY);
      ctx.stroke();
      drawMathNode(ctx, node.den, x + (m.w - dm.w) / 2, centerY + dm.h / 2 + 7, subSize, "#38BDF8");
      return;
    }
    if (node.type === "sqrt") {
      const im = measureMathNode(ctx, node.inner, fontSize);
      const hookW = Math.max(18, fontSize * 0.9);
      const topY = centerY - im.h / 2 - 5, botY = centerY + im.h / 2 + 4;
      ctx.strokeStyle = "#FBBF24";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x + 2, centerY + 2);
      ctx.lineTo(x + hookW * 0.35, centerY + 2);
      ctx.lineTo(x + hookW * 0.62, botY);
      ctx.lineTo(x + hookW, topY);
      ctx.lineTo(x + hookW + im.w + 10, topY);
      ctx.stroke();
      drawMathNode(ctx, node.inner, x + hookW + 5, centerY + 2, fontSize, color);
      return;
    }
    if (node.type === "row") {
      let curX = x;
      node.parts.forEach((p, idx) => {
        drawMathNode(ctx, p, curX, centerY, fontSize, color);
        curX += m.partMetrics[idx].w;
      });
    }
  }

  /**
   * 7) Corporate Formula Stage + Clean White Variable Cards
   */
  function drawFormulaLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "STATUTORY FORMULA", (actor.heading || "FORMULA").trim(), timeMs, actor.headingStartMs, isSettle);

    const fExpr = (actor.formulaText || actor.heading || "Formula").trim();
    const mathAst = parseMathExpr(fExpr);
    let eqFontSize = 23;
    let astSize = measureMathNode(ctx, mathAst, eqFontSize);
    while (eqFontSize > 14 && astSize.w > 1020) {
      eqFontSize -= 1;
      astSize = measureMathNode(ctx, mathAst, eqFontSize);
    }

    const fx = 90, fy = 94, fw = 1100;
    const fh = Math.max(98, Math.min(188, Math.round(astSize.h + 58)));

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    const fGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
    fGrad.addColorStop(0, "#0F172A");
    fGrad.addColorStop(0.55, "#1E1B4B");
    fGrad.addColorStop(1, "#312E81");
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 14);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = "rgba(251, 191, 36, 0.18)";
    ctx.beginPath();
    ctx.roundRect(fx + fw / 2 - 74, fy + 10, 148, 22, 11);
    ctx.fill();
    ctx.font = "800 10.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FBBF24";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EQUATION / RULE", fx + fw / 2, fy + 21.5);

    drawMathNode(ctx, mathAst, fx + (fw - astSize.w) / 2, fy + 38 + (fh - 44) / 2, eqFontSize, "#FFFFFF");
    ctx.restore();

    if (items.length === 0) return;
    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const viewTop = fy + fh + 14, viewBottom = 692, viewH = viewBottom - viewTop;
    const cardX = 90, cardW = 1100;
    const textFont = "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 27;

    let curY = viewTop + 6;
    const measured = items.map((item, idx) => {
      const lines = wrapMindMapText(ctx, item.text || "", cardW - 280, textFont);
      const cardH = Math.max(76, lines.length * lineH + 32);
      const box = { item, idx, lines, x: cardX, y: curY, w: cardW, h: cardH };
      curY += cardH + 14;
      return box;
    });

    const totalContentH = curY - (viewTop + 6);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 2, 1280, viewH + 4);
    ctx.clip();

    const VAR_COLORS = ["#1D4ED8", "#047857", "#B45309", "#6D28D9"];
    const VAR_BGS    = ["#EFF6FF", "#ECFDF5", "#FFFBEB", "#F5F3FF"];
    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      const vCol = VAR_COLORS[i % VAR_COLORS.length];
      const vBg  = VAR_BGS[i % VAR_BGS.length];
      ctx.save();
      ctx.globalAlpha = eased;
      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = vBg;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? vCol : vCol + "55";
      ctx.stroke();

      ctx.fillStyle = vCol;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY + 10, 4, b.h - 20, 2);
      ctx.fill();

      ctx.fillStyle = vBg;
      ctx.beginPath();
      ctx.roundRect(b.x + 20, drawY + (b.h - 38) / 2, 212, 38, 8);
      ctx.fill();
      ctx.strokeStyle = vCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = "700 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = vCol;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((b.item.label || `TERM ${i + 1}`).toUpperCase(), b.x + 20 + 106, drawY + b.h / 2 + 0.5, 196);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const textBlockH = b.lines.length * lineH;
      const startTY = drawY + Math.max(16, (b.h - textBlockH) / 2);
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 252, startTY + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 8) Corporate Exam Trap & Amendment Alert Cards
   */
  function drawTrapLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "EXAM ALERTS", (actor.heading || "EXAM TRAPS & AMENDMENTS").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const TRAP_STYLE = {
      trap:      { label: "⚠  EXAM TRAP",          color: "#DC2626", hdrBg: "#FEF2F2", pillBg: "#FEE2E2", activeBg: "#FFF5F5" },
      amendment: { label: "★  FINANCE ACT UPDATE", color: "#B45309", hdrBg: "#FFFBEB", pillBg: "#FEF3C7", activeBg: "#FEF9EE" },
      tip:       { label: "✓  CORRECT RULE",       color: "#047857", hdrBg: "#ECFDF5", pillBg: "#D1FAE5", activeBg: "#F0FDF9" }
    };

    const viewTop = 104, viewBottom = 692, viewH = viewBottom - viewTop;
    const cardX = 90, cardW = 1100;
    const textFont = "500 19px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 28;
    const hdrBandH = 44;

    let curY = viewTop + 8;
    const measured = items.map((item, idx) => {
      const st = TRAP_STYLE[item.kind] || TRAP_STYLE.trap;
      const lines = wrapMindMapText(ctx, item.text || "", cardW - 52, textFont);
      const cardH = Math.max(106, hdrBandH + 22 + lines.length * lineH + 20);
      const box = { item, idx, st, lines, x: cardX, y: curY, w: cardW, h: cardH };
      curY += cardH + 18;
      return box;
    });

    const totalContentH = curY - (viewTop + 8);
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop - 4, 1280, viewH + 8);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY + (1.0 - eased) * 14;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      ctx.save();
      ctx.globalAlpha = eased;
      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.12)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = isActive ? b.st.pillBg : b.st.activeBg;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 12);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.0 : 1.0;
      ctx.strokeStyle = isActive ? b.st.color : b.st.color + "55";
      ctx.stroke();

      ctx.fillStyle = b.st.hdrBg;
      ctx.beginPath();
      ctx.roundRect(b.x + 1, drawY + 1, b.w - 2, hdrBandH, [11, 11, 0, 0]);
      ctx.fill();

      ctx.fillStyle = b.st.color;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY + 10, 5, b.h - 20, 2.5);
      ctx.fill();

      ctx.font = "800 11.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      const pw = ctx.measureText(b.st.label).width + 24;
      ctx.fillStyle = b.st.pillBg;
      ctx.beginPath();
      ctx.roundRect(b.x + 22, drawY + 10, pw, 24, 6);
      ctx.fill();
      ctx.fillStyle = b.st.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.st.label, b.x + 22 + pw / 2, drawY + 22.5);

      ctx.font = "700 12px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#64748B";
      ctx.textAlign = "right";
      ctx.fillText(`ALERT #${String(i + 1).padStart(2, "0")}`, b.x + b.w - 22, drawY + 22.5);

      ctx.font = textFont;
      ctx.fillStyle = isActive || isSettle ? "#0F172A" : "#334155";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 26, drawY + hdrBandH + 18 + li * lineH));
      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * 9) Corporate Bento Revision Grid
   */
  function drawBentoLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "REVISION GRID", (actor.heading || "AT-A-GLANCE REVISION").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const BENTO_ACCENTS = ["#1D4ED8", "#0284C7", "#047857", "#B45309", "#BE185D", "#6D28D9"];
    const BENTO_BGS     = ["#EFF6FF", "#F0F9FF", "#ECFDF5", "#FFFBEB", "#FDF2F8", "#F5F3FF"];
    const total = items.length;
    const cols = total <= 4 ? 2 : 3;
    const rows = Math.ceil(total / cols);
    const gx = 70, gw = 1140, gap = 22;
    const tileW = (gw - gap * (cols - 1)) / cols;

    const textFont = cols === 2 ? "500 21px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" : "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = cols === 2 ? 31 : 27;

    let maxLines = 2;
    const wrappedAll = items.map(it => {
      const lines = wrapMindMapText(ctx, it.text || "", tileW - 44, textFont);
      if (lines.length > maxLines) maxLines = lines.length;
      return lines;
    });

    const headerBandH = 52;
    const idealTileH = Math.max(172, headerBandH + 22 + Math.min(6, maxLines) * lineH + 24);
    const maxAvailH = (568 - gap * (rows - 1)) / Math.max(1, rows);
    const tileH = Math.min(idealTileH, maxAvailH);
    const totalGridH = rows * tileH + (rows - 1) * gap;
    const gy = 112 + Math.max(8, Math.round((572 - totalGridH) / 2));

    for (let i = 0; i <= lastIdx; i++) {
      const it = items[i];
      const r = Math.floor(i / cols), c = i % cols;
      if (r >= 3) break;

      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutBack(enterT);

      const tx = gx + c * (tileW + gap), ty = gy + r * (tileH + gap);
      const accent = BENTO_ACCENTS[i % BENTO_ACCENTS.length];
      const activeBg = BENTO_BGS[i % BENTO_BGS.length];

      ctx.save();
      ctx.globalAlpha = Math.min(1.0, enterT * 1.4);
      ctx.translate(tx + tileW / 2, ty + tileH / 2);
      if (!isSettle && enterT < 1.0) {
        const sc = 0.93 + 0.07 * eased;
        ctx.scale(sc, sc);
      }

      const rx = -tileW / 2, ry = -tileH / 2;
      ctx.shadowColor = isActive ? "rgba(15, 23, 42, 0.14)" : "rgba(15, 23, 42, 0.06)";
      ctx.shadowBlur = isActive ? 18 : 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = activeBg;
      ctx.beginPath();
      ctx.roundRect(rx, ry, tileW, tileH, 14);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = isActive ? 2.4 : 1.4;
      ctx.strokeStyle = isActive ? accent : accent + "66";
      ctx.stroke();

      // Saturated Accent-Colored Top Header Ribbon
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(rx + 1, ry + 1, tileW - 2, headerBandH, [13, 13, 0, 0]);
      ctx.fill();

      // Crisp Translucent White Number Pill on Colored Header
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.roundRect(rx + tileW - 50, ry + 12, 34, 26, 7);
      ctx.fill();
      ctx.font = "800 12.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), rx + tileW - 33, ry + 25.5);

      ctx.font = "800 15.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const cleanTitle = fitTextWithEllipsis(ctx, it.label || `Key Point ${i + 1}`, tileW - 92);
      ctx.fillText(cleanTitle, rx + 30, ry + 26.5);

      const lines = wrappedAll[i].slice(0, 6);
      const bodyAreaH = tileH - headerBandH;
      const startTextY = ry + headerBandH + Math.max(16, (bodyAreaH - lines.length * lineH) / 2);

      ctx.font = textFont;
      ctx.fillStyle = "#1E293B";
      ctx.textBaseline = "top";
      lines.forEach((ln, li) => ctx.fillText(ln, rx + 22, startTextY + li * lineH));
      ctx.restore();
    }
  }

  /**
   * 10) Corporate Proforma Computation Statement
   */
  function drawComputationLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "PROFORMA STATEMENT", (actor.heading || "PROFORMA COMPUTATION").trim(), timeMs, actor.headingStartMs, isSettle);

    const bx = 90, bw = 1100, hdrY = 96, hdrH = 44;
    const amtColW = 240;
    const labelColW = bw - amtColW;

    ctx.save();
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.roundRect(bx, hdrY, bw, hdrH, [10, 10, 0, 0]);
    ctx.fill();
    ctx.font = "700 14px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText((actor.leftCol || "PARTICULARS").toUpperCase(), bx + 74, hdrY + hdrH / 2 + 0.5, labelColW - 92);
    ctx.textAlign = "right";
    ctx.fillText((actor.rightCol || "AMOUNT (₹)").toUpperCase(), bx + bw - 26, hdrY + hdrH / 2 + 0.5, amtColW - 32);
    ctx.restore();

    if (items.length === 0) return;
    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    if (lastIdx < 0) return;

    const viewTop = hdrY + hdrH, viewBottom = 692, viewH = viewBottom - viewTop;
    const textFont = "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const totalFont = "700 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const amtFont = "700 18px 'JetBrains Mono', 'Consolas', monospace";
    const lineH = 26;

    let curY = viewTop;
    const measured = items.map((item, idx) => {
      const isTotal = item.op === "=";
      const lines = wrapMindMapText(ctx, item.label || "", labelColW - 104, isTotal ? totalFont : textFont);
      const rowH = Math.max(56, lines.length * lineH + 24);
      const box = { item, idx, isTotal, lines, x: bx, y: curY, w: bw, h: rowH };
      curY += rowH;
      return box;
    });

    const totalContentH = curY - viewTop;
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    const OP_STYLE = {
      "+": { sym: "+", color: "#047857", bg: "#D1FAE5" },
      "-": { sym: "−", color: "#DC2626", bg: "#FEE2E2" },
      "×": { sym: "×", color: "#B45309", bg: "#FEF3C7" },
      "÷": { sym: "÷", color: "#B45309", bg: "#FEF3C7" },
      "=": { sym: "=", color: "#1D4ED8", bg: "#DBEAFE" }
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, viewTop, 1280, viewH + 4);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 300));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);
      const drawY = b.y - scrollY;
      if (drawY + b.h < viewTop - 10 || drawY > viewBottom + 10) continue;

      const opSt = OP_STYLE[b.item.op] || OP_STYLE["+"];
      const isLastRow = (i === lastIdx);

      ctx.save();
      ctx.globalAlpha = eased;
      ctx.fillStyle = isActive ? "#EEF2FF" : (b.isTotal ? "#ECFDF5" : (b.item.op === "-" ? "#FFF5F6" : (i % 2 === 0 ? "#FFFFFF" : "#F8FAFF")));
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, isLastRow ? [0, 0, 10, 10] : 0);
      ctx.fill();

      ctx.strokeStyle = isActive ? "#2563EB" : "#CBD5E1";
      ctx.lineWidth = isActive || b.isTotal ? 1.4 : 1.0;
      ctx.stroke();

      if (isActive) {
        ctx.fillStyle = "#2563EB";
        ctx.fillRect(b.x, drawY, 4, b.h);
      }

      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.x + labelColW, drawY);
      ctx.lineTo(b.x + labelColW, drawY + b.h);
      ctx.stroke();

      ctx.fillStyle = opSt.bg;
      ctx.beginPath();
      ctx.roundRect(b.x + 22, drawY + (b.h - 30) / 2, 34, 30, 7);
      ctx.fill();
      ctx.font = "800 17px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = opSt.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opSt.sym, b.x + 39, drawY + b.h / 2 + 0.5);

      ctx.font = b.isTotal ? totalFont : textFont;
      ctx.fillStyle = b.isTotal ? "#1E3A8A" : "#0F172A";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const startTY = drawY + Math.max(12, (b.h - b.lines.length * lineH) / 2);
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 74, startTY + li * lineH, labelColW - 92));

      const rawAmt = (b.item.amount || "XXX").trim();
      const dispAmt = (b.item.op === "-" && !rawAmt.startsWith("(")) ? `(${rawAmt})` : rawAmt;
      ctx.font = amtFont;
      ctx.fillStyle = b.isTotal ? "#047857" : (b.item.op === "-" ? "#DC2626" : "#334155");
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(dispAmt, b.x + b.w - 26, drawY + b.h / 2 + 0.5, amtColW - 36);

      if (b.isTotal) {
        ctx.strokeStyle = "#047857";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(b.x + labelColW + 24, drawY + b.h - 10);
        ctx.lineTo(b.x + b.w - 22, drawY + b.h - 10);
        ctx.moveTo(b.x + labelColW + 24, drawY + b.h - 6);
        ctx.lineTo(b.x + b.w - 22, drawY + b.h - 6);
        ctx.stroke();
      }

      ctx.restore();
    }
    ctx.restore();
    drawLayoutScrollbar(ctx, scrollY, totalContentH, viewTop, viewH);
  }

  /**
   * Renders the Mind Map Shape:
   * Features:
   * - Hierarchical dot-notation tree layout (Root Level 1, Main Branches Level 2, Sub-branches Level 3+)
   * - Sequential relative timing accumulation from previous item
   * - Organic animated curved Bezier conduits with growing lines and energy pulse particles
   * - Glassmorphism cards with level-specific styling, numbering badges, and spring pop-in
   */

  // ============================================================================
  // NEW CA-SPECIFIC LAYOUT RENDERERS (Colorful-Professional 60-30-10 System)
  // ============================================================================
  function drawThresholdLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "THRESHOLD GAUGE", (actor.heading || "STATUTORY LIMIT & SAFE HARBOR").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    const Z_STYLE = {
      safe:    { label: "SAFE / EXEMPT", color: "#059669", gradA: "#10B981", gradB: "#059669", bg: "#ECFDF5", border: "#6EE7B7" },
      limit:   { label: "THRESHOLD PIN", color: "#D97706", gradA: "#F59E0B", gradB: "#D97706", bg: "#FFFBEB", border: "#FCD34D" },
      trigger: { label: "TAX / TRIGGER", color: "#E11D48", gradA: "#F43F5E", gradB: "#E11D48", bg: "#FFF1F2", border: "#FDA4AF" },
      info:    { label: "SPECIAL RULE",  color: "#4F46E5", gradA: "#6366F1", gradB: "#4F46E5", bg: "#EEF2FF", border: "#A5B4FC" }
    };

    const bx = 70, bw = 1140, barY = 148, barH = 44;
    const n = items.length;
    const segW = bw / n;

    // 1. Segmented Color-Zone Gauge Bar
    ctx.save();
    for (let i = 0; i <= lastIdx; i++) {
      const it = items[i];
      const st = Z_STYLE[it.kind] || Z_STYLE.info;
      const sx = bx + i * segW;
      const rad = n === 1 ? 14 : (i === 0 ? [14, 0, 0, 14] : (i === n - 1 ? [0, 14, 14, 0] : 0));
      const g = ctx.createLinearGradient(sx, barY, sx + segW, barY);
      g.addColorStop(0, st.gradA);
      g.addColorStop(1, st.gradB);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(sx + (i > 0 ? 2 : 0), barY, segW - (i > 0 ? 2 : 0), barH, rad);
      ctx.fill();

      ctx.font = "800 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fitTextWithEllipsis(ctx, it.limitLabel || st.label, segW - 24), sx + segW / 2, barY + barH / 2 + 0.5);
    }
    ctx.restore();

    // 2. Detail Zone Cards beneath each gauge segment
    const cardGap = 18;
    const cardW = (bw - cardGap * (n - 1)) / n;
    const cardTop = barY + barH + 46;
    const cardH = 380;
    const textFont = n <= 3 ? "500 19px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" : "500 16.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = n <= 3 ? 28 : 24;

    for (let i = 0; i <= lastIdx; i++) {
      const it = items[i];
      const st = Z_STYLE[it.kind] || Z_STYLE.info;
      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);

      const cx = bx + i * (cardW + cardGap);
      const midX = cx + cardW / 2;
      const drawY = cardTop + (1 - eased) * 16;

      ctx.save();
      ctx.globalAlpha = Math.min(1.0, enterT * 1.4);

      // Vertical pin connector from gauge to card
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(midX, barY + barH + 2);
      ctx.lineTo(midX, drawY - 4);
      ctx.stroke();
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(midX, barY + barH + 2, 5, 0, Math.PI * 2);
      ctx.fill();

      // Card Surface (persistent soft tint)
      ctx.shadowColor = isActive ? st.color + "33" : "rgba(15, 23, 42, 0.08)";
      ctx.shadowBlur = isActive ? 20 : 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = st.bg;
      ctx.beginPath();
      ctx.roundRect(cx, drawY, cardW, cardH, 16);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = isActive ? st.color : st.border;
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.stroke();

      // Top Ribbon
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.roundRect(cx + 1, drawY + 1, cardW - 2, 46, [15, 15, 0, 0]);
      ctx.fill();
      ctx.font = "800 13px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(st.label, midX, drawY + 24);

      // Limit Callout Pill
      ctx.font = "800 17px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = st.color;
      ctx.fillText(fitTextWithEllipsis(ctx, it.limitLabel || "", cardW - 32), midX, drawY + 84);

      // Consequence Body Text
      const lines = wrapMindMapText(ctx, it.text || "", cardW - 40, textFont);
      ctx.font = textFont;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const startY = drawY + 124;
      lines.slice(0, 8).forEach((ln, li) => ctx.fillText(ln, midX, startY + li * lineH));

      ctx.restore();
    }
  }

  function drawLeastOfLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "STATUTORY PICKER", (actor.heading || "WHICHEVER IS LOWER / HIGHER").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    const PAL = [
      { accent: "#4F46E5", bg: "#EEF2FF", border: "#A5B4FC" },
      { accent: "#0284C7", bg: "#F0F9FF", border: "#7DD3FC" },
      { accent: "#7C3AED", bg: "#F5F3FF", border: "#C4B5FD" },
      { accent: "#059669", bg: "#ECFDF5", border: "#6EE7B7" }
    ];

    const gx = 70, gw = 1140, gap = 22;
    const n = items.length;
    const cardW = (gw - gap * (n - 1)) / n;
    const cardY = 122, cardH = 340;
    const textFont = n <= 3 ? "500 18.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" : "500 16px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = n <= 3 ? 27 : 23;

    const winnerY = 556, winnerH = 96, winnerW = 640, winnerX = 640 - winnerW / 2;

    for (let i = 0; i <= lastIdx; i++) {
      const it = items[i];
      const p = PAL[i % PAL.length];
      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const eased = window.TWEEN.ease.easeOutBack(enterT);

      const cx = gx + i * (cardW + gap);
      const midX = cx + cardW / 2;
      const drawY = cardY + (1 - eased) * 14;

      ctx.save();
      ctx.globalAlpha = Math.min(1.0, enterT * 1.4);

      // Converging bracket connector to Winner Banner
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(midX, drawY + cardH);
      ctx.bezierCurveTo(midX, drawY + cardH + 55, 640, winnerY - 45, 640, winnerY);
      ctx.stroke();

      // Contender Card
      ctx.shadowColor = isActive ? p.accent + "33" : "rgba(15, 23, 42, 0.08)";
      ctx.shadowBlur = isActive ? 20 : 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.roundRect(cx, drawY, cardW, cardH, 16);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = isActive ? p.accent : p.border;
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.stroke();

      // Header Band
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.roundRect(cx + 1, drawY + 1, cardW - 2, 52, [15, 15, 0, 0]);
      ctx.fill();

      // Number Chip
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.roundRect(cx + 14, drawY + 13, 34, 26, 7);
      ctx.fill();
      ctx.font = "800 13px 'JetBrains Mono', monospace";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), cx + 31, drawY + 26.5);

      ctx.font = "800 15.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(fitTextWithEllipsis(ctx, it.label || `Option ${i + 1}`, cardW - 70), cx + 58, drawY + 26.5);

      // Body
      const lines = wrapMindMapText(ctx, it.text || "", cardW - 40, textFont);
      ctx.font = textFont;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const startTY = drawY + 76 + Math.max(0, (cardH - 96 - lines.length * lineH) / 2);
      lines.slice(0, 8).forEach((ln, li) => ctx.fillText(ln, midX, startTY + li * lineH));
      ctx.restore();
    }

    // Bottom Glowing Winner Rule Banner
    ctx.save();
    ctx.shadowColor = "rgba(5, 150, 105, 0.28)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    const wg = ctx.createLinearGradient(winnerX, winnerY, winnerX + winnerW, winnerY);
    wg.addColorStop(0, "#047857");
    wg.addColorStop(0.5, "#059669");
    wg.addColorStop(1, "#0D9488");
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(winnerX, winnerY, winnerW, winnerH, 18);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#A7F3D0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = "700 12.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#FEF3C7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("STATUTORY SELECTION RULE", 640, winnerY + 28);

    ctx.font = "800 24px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(actor.ruleMode || "WHICHEVER IS LOWER", 640, winnerY + 64);
    ctx.restore();
  }

  function drawJourneyLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "TRANSACTION FLOW", (actor.heading || "PARTY-TO-PARTY FLOW").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    const n = items.length;
    const THEMES = ["indigo", "emerald", "amber", "purple"];
    const ACCENTS = ["#4F46E5", "#059669", "#D97706", "#7C3AED"];
    const BGS = ["#EEF2FF", "#ECFDF5", "#FFFBEB", "#F5F3FF"];

    const gx = 64, gw = 1152;
    const arrowGap = n <= 3 ? 110 : 72;
    const nodeW = (gw - arrowGap * (n - 1)) / n;
    const nodeH = 420;
    const nodeY = 172;
    const textFont = n <= 3 ? "500 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" : "500 15.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = n <= 3 ? 26 : 22;

    for (let i = 0; i <= lastIdx; i++) {
      const it = items[i];
      const accent = ACCENTS[i % ACCENTS.length];
      const bg = BGS[i % BGS.length];
      const thName = THEMES[i % THEMES.length];
      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 360));
      const eased = window.TWEEN.ease.easeOutCubic(enterT);

      const nx = gx + i * (nodeW + arrowGap);
      const midX = nx + nodeW / 2;
      const drawY = nodeY + (1 - eased) * 16;

      ctx.save();
      ctx.globalAlpha = Math.min(1.0, enterT * 1.4);

      // Node Card
      ctx.shadowColor = isActive ? accent + "33" : "rgba(15, 23, 42, 0.08)";
      ctx.shadowBlur = isActive ? 22 : 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(nx, drawY, nodeW, nodeH, 18);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = isActive ? accent : accent + "66";
      ctx.lineWidth = isActive ? 2.6 : 1.5;
      ctx.stroke();

      // Duotone Circular Icon Badge at Top
      const iconY = drawY + 66;
      if (typeof window.drawColorfulBadgeShape === "function") {
        const iconMap = { person: "user", taxpayer: "user", buyer: "user", seller: "building", supplier: "factory", recipient: "users", govt: "landmark", government: "landmark", bank: "vault", building: "building-2", truck: "truck", law: "scale", court: "gavel" };
        const key = iconMap[it.icon] || it.icon || "briefcase";
        window.drawColorfulBadgeShape(ctx, key, midX, iconY, 38, thName, "circle");
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(midX, iconY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText((it.party || "P")[0].toUpperCase(), midX, iconY);
      }

      // Party Title Pill
      ctx.fillStyle = accent;
      const pTitle = (it.party || `Party ${i + 1}`).toUpperCase();
      ctx.font = "800 14.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      const pw = Math.min(nodeW - 28, Math.max(120, ctx.measureText(pTitle).width + 28));
      ctx.beginPath();
      ctx.roundRect(midX - pw / 2, drawY + 124, pw, 34, 10);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fitTextWithEllipsis(ctx, pTitle, pw - 16), midX, drawY + 141.5);

      // Role Description
      const lines = wrapMindMapText(ctx, it.text || "", nodeW - 36, textFont);
      ctx.font = textFont;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      lines.slice(0, 8).forEach((ln, li) => ctx.fillText(ln, midX, drawY + 182 + li * lineH));

      // Connector Arrow to Next Node
      if (i < n - 1 && i < lastIdx) {
        const ax1 = nx + nodeW + 8;
        const ax2 = nx + nodeW + arrowGap - 10;
        const ay = drawY + nodeH / 2;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax1, ay);
        ctx.lineTo(ax2 - 8, ay);
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(ax2, ay);
        ctx.lineTo(ax2 - 12, ay - 8);
        ctx.lineTo(ax2 - 12, ay + 8);
        ctx.closePath();
        ctx.fill();

        if (it.arrowLabel) {
          ctx.font = "800 12px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
          const lw = Math.min(arrowGap + 36, ctx.measureText(it.arrowLabel).width + 18);
          ctx.fillStyle = "#FFFFFF";
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect((ax1 + ax2) / 2 - lw / 2, ay - 36, lw, 24, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fitTextWithEllipsis(ctx, it.arrowLabel, lw - 10), (ax1 + ax2) / 2, ay - 23.5);
        }
      }
      ctx.restore();
    }
  }

  function drawMatrixLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "2x2 CLASSIFICATION", (actor.heading || "STATUTORY MATRIX").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    const colHeaders = actor.colHeaders || ["Category A", "Category B"];
    const rowHeaders = actor.rowHeaders || ["Condition 1", "Condition 2"];

    const rowLblW = 160, gx = 70 + rowLblW + 14, gw = 1140 - rowLblW - 14;
    const colHdrY = 104, colHdrH = 42, gap = 18;
    const cellW = (gw - gap) / 2;
    const cellTop = colHdrY + colHdrH + 14;
    const cellH = (686 - cellTop - gap) / 2;

    // Column Axis Headers
    colHeaders.slice(0, 2).forEach((ch, ci) => {
      const cx = gx + ci * (cellW + gap);
      ctx.fillStyle = ci === 0 ? "#312E81" : "#065F46";
      ctx.beginPath();
      ctx.roundRect(cx, colHdrY, cellW, colHdrH, 10);
      ctx.fill();
      ctx.font = "800 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ch.toUpperCase(), cx + cellW / 2, colHdrY + colHdrH / 2 + 0.5, cellW - 20);
    });

    // Row Axis Headers
    rowHeaders.slice(0, 2).forEach((rh, ri) => {
      const ry = cellTop + ri * (cellH + gap);
      ctx.fillStyle = ri === 0 ? "#EEF2FF" : "#FFFBEB";
      ctx.strokeStyle = ri === 0 ? "#818CF8" : "#F59E0B";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(70, ry, rowLblW, cellH, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = "800 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = ri === 0 ? "#312E81" : "#92400E";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const rLines = wrapMindMapText(ctx, rh.toUpperCase(), rowLblW - 20, ctx.font);
      const startY = ry + cellH / 2 - ((rLines.length - 1) * 11);
      rLines.forEach((ln, li) => ctx.fillText(ln, 70 + rowLblW / 2, startY + li * 22));
    });

    const textFont = "500 18px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 26;

    for (let i = 0; i <= Math.min(lastIdx, 3); i++) {
      const it = items[i];
      const r = Math.floor(i / 2), c = i % 2;
      const cx = gx + c * (cellW + gap), cy = cellTop + r * (cellH + gap);
      const sMs = it.startMs || 0, eMs = it.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));

      const bUp = (it.badge || "").toUpperCase();
      let accent = "#4F46E5", bg = "#EEF2FF";
      if (/EXEMPT|ELIGIBLE|ALLOW|YES|FREE|NIL/.test(bUp)) { accent = "#059669"; bg = "#ECFDF5"; }
      else if (/BLOCK|NO|DISALLOW|PENALTY|DENY/.test(bUp)) { accent = "#E11D48"; bg = "#FFF1F2"; }
      else if (/PARTIAL|RCM|CONDITIONAL|LIMIT|WARN/.test(bUp)) { accent = "#D97706"; bg = "#FFFBEB"; }

      ctx.save();
      ctx.globalAlpha = Math.min(1.0, enterT * 1.4);
      ctx.shadowColor = isActive ? accent + "33" : "rgba(15, 23, 42, 0.07)";
      ctx.shadowBlur = isActive ? 18 : 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, 14);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = isActive ? accent : accent + "66";
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.stroke();

      // Verdict Pill
      ctx.font = "800 13px 'JetBrains Mono', monospace";
      const bw = Math.min(cellW - 36, Math.max(110, ctx.measureText(bUp).width + 28));
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(cx + 20, cy + 18, bw, 30, 8);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bUp, cx + 20 + bw / 2, cy + 33.5);

      // Quadrant Text
      const lines = wrapMindMapText(ctx, it.text || "", cellW - 40, textFont);
      ctx.font = textFont;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.slice(0, 6).forEach((ln, li) => ctx.fillText(ln, cx + 20, cy + 64 + li * lineH));
      ctx.restore();
    }
  }

  function drawAmendmentLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const rows = actor.items || [];
    drawLayoutStickyHeader(ctx, "FINANCE ACT AMENDMENT", (actor.heading || "OLD LAW vs AMENDED LAW").trim(), timeMs, actor.headingStartMs, isSettle);

    const hdrY = 100, hdrH = 44, leftX = 70, gapW = 72, sideW = (1140 - gapW) / 2;
    const rightX = leftX + sideW + gapW, centerX = 640;

    // Backing zones
    ctx.save();
    ctx.fillStyle = "#FFF1F2";
    ctx.strokeStyle = "#FECDD3";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(leftX - 8, hdrY - 4, sideW + 16, 694 - hdrY, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ECFDF5";
    ctx.strokeStyle = "#A7F3D0";
    ctx.beginPath();
    ctx.roundRect(rightX - 8, hdrY - 4, sideW + 16, 694 - hdrY, 16);
    ctx.fill();
    ctx.stroke();

    // Left OLD LAW Header
    ctx.fillStyle = "#BE123C";
    ctx.beginPath();
    ctx.roundRect(leftX, hdrY, sideW, hdrH, 10);
    ctx.fill();
    ctx.font = "800 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((actor.oldTitle || "PRE-AMENDMENT (OLD LAW)").toUpperCase(), leftX + sideW / 2, hdrY + hdrH / 2 + 0.5);

    // Right NEW LAW Header
    ctx.fillStyle = "#047857";
    ctx.beginPath();
    ctx.roundRect(rightX, hdrY, sideW, hdrH, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText((actor.newTitle || "AMENDED LAW (APPLICABLE)").toUpperCase(), rightX + sideW / 2, hdrY + hdrH / 2 + 0.5);

    // Center Arrow Badge
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(centerX, hdrY + hdrH / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = "800 18px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("→", centerX, hdrY + hdrH / 2 + 1);
    ctx.restore();

    if (rows.length === 0) return;
    const lastIdx = getLastVisibleIdx(rows, timeMs, isSettle);
    const viewTop = 156, viewBottom = 690, viewH = viewBottom - viewTop;
    const textFont = "500 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 25;

    let curY = viewTop + 6;
    const measured = rows.map((item, idx) => {
      const oLines = wrapMindMapText(ctx, item.oldLaw || "", sideW - 38, textFont);
      const nLines = wrapMindMapText(ctx, item.newLaw || "", sideW - 38, textFont);
      const cardH = Math.max(70, Math.max(oLines.length, nLines.length) * lineH + 28);
      const chipH = item.basis ? 24 : 0;
      const totalH = chipH + (chipH ? 6 : 0) + cardH;
      const box = { item, idx, oLines, nLines, cardH, chipH, y: curY, h: totalH };
      curY += totalH + 14;
      return box;
    });
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(50, viewTop, 1180, viewH);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const drawY = b.y - scrollY + (1 - window.TWEEN.ease.easeOutCubic(enterT)) * 14;
      if (drawY + b.h < viewTop - 20 || drawY > viewBottom + 20) continue;

      let cardY = drawY;
      if (b.item.basis) {
        ctx.font = "800 12px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
        const bTxt = b.item.basis.toUpperCase();
        const cw = Math.min(440, Math.max(140, ctx.measureText(bTxt).width + 26));
        ctx.fillStyle = "#FEF3C7";
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(centerX - cw / 2, drawY, cw, 24, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#92400E";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(bTxt, centerX, drawY + 12.5);
        cardY += 30;
      }

      // Old Law Card (muted white with crimson border)
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = isActive ? "#E11D48" : "#FDA4AF";
      ctx.lineWidth = isActive ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(leftX, cardY, sideW, b.cardH, 10);
      ctx.fill();
      ctx.stroke();

      // New Law Card (bright white with emerald border)
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = isActive ? "#059669" : "#6EE7B7";
      ctx.beginPath();
      ctx.roundRect(rightX, cardY, sideW, b.cardH, 10);
      ctx.fill();
      ctx.stroke();

      // Center Mini Arrow
      ctx.fillStyle = "#F59E0B";
      ctx.beginPath();
      ctx.arc(centerX, cardY + b.cardH / 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "800 14px 'Plus Jakarta Sans', sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("→", centerX, cardY + b.cardH / 2 + 0.5);

      ctx.font = textFont;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#64748B";
      const oStart = cardY + Math.max(12, (b.cardH - b.oLines.length * lineH) / 2);
      b.oLines.forEach((ln, li) => ctx.fillText(ln, leftX + 18, oStart + li * lineH));

      ctx.fillStyle = "#064E3B";
      const nStart = cardY + Math.max(12, (b.cardH - b.nLines.length * lineH) / 2);
      b.nLines.forEach((ln, li) => ctx.fillText(ln, rightX + 18, nStart + li * lineH));
    }
    ctx.restore();
  }

  function drawWaterfallLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    const items = actor.items || [];
    drawLayoutStickyHeader(ctx, "PRIORITY CASCADE", (actor.heading || "SET-OFF & EXEMPTION WATERFALL").trim(), timeMs, actor.headingStartMs, isSettle);
    if (items.length === 0) return;

    const lastIdx = getLastVisibleIdx(items, timeMs, isSettle);
    const WF_STYLE = {
      start:  { badge: "START / POOL", color: "#4F46E5", bg: "#EEF2FF", border: "#A5B4FC" },
      step:   { badge: "STEP / APPLY", color: "#0284C7", bg: "#F0F9FF", border: "#7DD3FC" },
      add:    { badge: "+ ADDITION",   color: "#059669", bg: "#ECFDF5", border: "#6EE7B7" },
      deduct: { badge: "− DEDUCTION",  color: "#E11D48", bg: "#FFF1F2", border: "#FDA4AF" },
      block:  { badge: "✕ BLOCKED",    color: "#DC2626", bg: "#FEF2F2", border: "#FCA5A5" },
      net:    { badge: "= NET RESULT", color: "#047857", bg: "#D1FAE5", border: "#34D399" }
    };

    const viewTop = 106, viewBottom = 690, viewH = viewBottom - viewTop;
    const baseX = 76, baseW = 1128;
    const textFont = "500 18px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
    const lineH = 26;

    let curY = viewTop + 8;
    const measured = items.map((item, idx) => {
      const indent = Math.min(idx * 34, 150);
      const w = baseW - indent;
      const lines = wrapMindMapText(ctx, item.text || "", w - 260, textFont);
      const h = Math.max(76, lines.length * lineH + 34);
      const box = { item, idx, st: WF_STYLE[item.kind] || WF_STYLE.step, x: baseX + indent, w, y: curY, h, lines };
      curY += h + 16;
      return box;
    });
    const scrollY = computeLayoutAutoScroll(measured, "item", lastIdx, timeMs, viewBottom, isSettle);

    ctx.save();
    ctx.beginPath();
    ctx.rect(50, viewTop, 1180, viewH);
    ctx.clip();

    for (let i = 0; i <= lastIdx; i++) {
      const b = measured[i];
      const sMs = b.item.startMs || 0, eMs = b.item.endMs || (sMs + 2500);
      const isActive = !isSettle && timeMs >= sMs && timeMs <= eMs;
      const enterT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - sMs) / 340));
      const drawY = b.y - scrollY + (1 - window.TWEEN.ease.easeOutCubic(enterT)) * 14;
      if (drawY + b.h < viewTop - 20 || drawY > viewBottom + 20) continue;

      // Cascade connector from previous step
      if (i > 0) {
        const prev = measured[i - 1];
        const prevBot = prev.y + prev.h - scrollY;
        ctx.strokeStyle = b.st.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(prev.x + 26, prevBot);
        ctx.lineTo(prev.x + 26, drawY + b.h / 2);
        ctx.lineTo(b.x - 4, drawY + b.h / 2);
        ctx.stroke();
      }

      // Stepped Cascade Bar
      ctx.shadowColor = isActive ? b.st.color + "33" : "rgba(15, 23, 42, 0.07)";
      ctx.shadowBlur = isActive ? 18 : 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = b.st.bg;
      ctx.beginPath();
      ctx.roundRect(b.x, drawY, b.w, b.h, 14);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = isActive ? b.st.color : b.st.border;
      ctx.lineWidth = isActive ? 2.4 : 1.5;
      ctx.stroke();

      // Left Colored Tag Pill
      ctx.fillStyle = b.st.color;
      ctx.beginPath();
      ctx.roundRect(b.x + 14, drawY + (b.h - 38) / 2, 198, 38, 10);
      ctx.fill();
      ctx.font = "800 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif";
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fitTextWithEllipsis(ctx, b.item.label || b.st.badge, 182), b.x + 113, drawY + b.h / 2 + 0.5);

      // Step Description
      ctx.font = textFont;
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const ty = drawY + Math.max(14, (b.h - b.lines.length * lineH) / 2);
      b.lines.forEach((ln, li) => ctx.fillText(ln, b.x + 230, ty + li * lineH));
    }
    ctx.restore();
  }

  function drawMindMapShape(ctx, actor, timeMs, durationMs, themeColors, isSettle) {
    if (!actor.totalTimelineMs) {
      computeMindMapTimeline(actor);
    }
    if (!actor._laidOut) {
      layoutMindMapNodes(actor, 1280, 720, ctx);
      actor._laidOut = true;
    }

    const nodes = actor.nodes || [];
    if (nodes.length === 0) return;

    const nodeMap = {};
    nodes.forEach(n => {
      nodeMap[n.code] = n;
    });

    // 1. Draw connecting curved Bezier conduits first (beneath cards)
    nodes.forEach(C => {
      if (!C.parentCode || !nodeMap[C.parentCode]) return;
      const P = nodeMap[C.parentCode];

      // Growth starts 350ms before child node enters
      const lineIntroStart = Math.max(0, C.startMs - 350);
      const lineT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - lineIntroStart) / 350));
      if (lineT <= 0.001) return;

      const palette = C.level === 1 ? MIND_MAP_ROOT_PALETTE : MIND_MAP_BRANCH_PALETTES[C.branchIndex % MIND_MAP_BRANCH_PALETTES.length];

      const p0 = { x: P.x + P.w / 2, y: P.y };
      const p3 = { x: C.x - C.w / 2, y: C.y };
      const dx = p3.x - p0.x;
      const p1 = { x: p0.x + dx * 0.5, y: p0.y };
      const p2 = { x: p3.x - dx * 0.5, y: p3.y };

      const sub = evalBezierSub(p0, p1, p2, p3, lineT);

      ctx.save();
      ctx.strokeStyle = palette.light;
      ctx.lineWidth = C.level === 2 ? 2.8 : 2.0;
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(sub.p0.x, sub.p0.y);
      ctx.bezierCurveTo(sub.p1.x, sub.p1.y, sub.p2.x, sub.p2.y, sub.p3.x, sub.p3.y);
      ctx.stroke();

      // Glowing tip while branch is growing
      if (!isSettle && lineT < 1.0 && lineT > 0.05) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = palette.light;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sub.tip.x, sub.tip.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Living energy pulse traveling along settled branches
      if (lineT >= 0.999) {
        const pulseCycle = 2600;
        const pulsePhase = ((timeMs + (C.branchIndex || 0) * 450) % pulseCycle) / pulseCycle;
        if (pulsePhase > 0.02 && pulsePhase < 0.98) {
          const pt = evalBezierSub(p0, p1, p2, p3, pulsePhase).tip;
          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = palette.light;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    });

    // 2. Draw node cards
    nodes.forEach(N => {
      const cardIntroStart = N.startMs || 0;
      const cardT = isSettle ? 1.0 : Math.min(1.0, Math.max(0.0, (timeMs - cardIntroStart) / 380));
      if (cardT <= 0.001) return;

      const scale = isSettle ? 1.0 : window.TWEEN.ease.easeOutBack(cardT);
      const alpha = isSettle ? 1.0 : Math.min(1.0, cardT * 1.5);
      const palette = N.level === 1 ? MIND_MAP_ROOT_PALETTE : MIND_MAP_BRANCH_PALETTES[N.branchIndex % MIND_MAP_BRANCH_PALETTES.length];

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(N.x, N.y);
      if (!isSettle && scale !== 1.0) {
        ctx.scale(scale, scale);
      }

      const rx = -N.w / 2;
      const ry = -N.h / 2;
      const radius = N.level === 1 ? 12 : (N.level === 2 ? 10 : 8);

      // Card drop shadow
      ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
      ctx.shadowBlur = N.level === 1 ? 20 : 12;
      ctx.shadowOffsetY = 6;

      // Glassmorphism background gradient
      const bgGrad = ctx.createLinearGradient(rx, ry, rx, ry + N.h);
      bgGrad.addColorStop(0, palette.bgStart);
      bgGrad.addColorStop(1, palette.bgEnd);
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(rx, ry, N.w, N.h, radius);
      ctx.fill();

      // Card border
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = N.level === 1 ? 2.0 : 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, N.w, N.h, radius);
      ctx.stroke();

      // Accent highlights: Top glow stripe for Root, Left bar for Branches
      if (N.level === 1) {
        ctx.save();
        ctx.strokeStyle = palette.light;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = palette.glow;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(rx + 16, ry);
        ctx.lineTo(rx + N.w - 16, ry);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = palette.primary;
        ctx.shadowColor = palette.glow;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.roundRect(rx, ry, 4, N.h, [radius, 0, 0, radius]);
        ctx.fill();
        ctx.restore();
      }

      // Node text label: multi-line rendering with centered vertical alignment (no text limit)
      const lines = N.lines || [N.text || ""];
      const lineCount = lines.length;
      const lineHeight = N.level === 1 ? 22 : (N.level === 2 ? 19.5 : 17.5);
      const totalBlockH = (lineCount - 1) * lineHeight;
      const startTextY = -totalBlockH / 2;

      ctx.font = N.level === 1 ? "700 17.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" :
                (N.level === 2 ? "600 15px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif" :
                                 "600 13.5px 'Plus Jakarta Sans', 'Noto Sans Malayalam', -apple-system, sans-serif");
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const textOffsetX = N.level > 1 ? 2 : 0;
      lines.forEach((lineStr, lineIdx) => {
        const lineY = startTextY + lineIdx * lineHeight;
        ctx.fillText(lineStr, textOffsetX, lineY);
      });

      // Connector port dots
      if (N.children && N.children.length > 0) {
        ctx.fillStyle = palette.light;
        ctx.shadowColor = palette.glow;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(N.w / 2, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (N.parentCode) {
        ctx.fillStyle = palette.light;
        ctx.shadowColor = palette.glow;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(-N.w / 2, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  /**
   * Action Engine: custom_script_engine
   * Renders the parsed actors, handling intro easing, motion translation,
   * dashed transit conduits, and distinct pictorial vector silhouettes.
   */
  function renderCustomScriptEngine(ctx, payload = {}, bounds, phaseState, themeColors) {
    const actors = payload.actors || [];
    const p = (phaseState && phaseState.progress !== undefined) ? phaseState.progress : 1.0;
    const isSettle = Boolean((phaseState && phaseState.isSettle) || (p >= 0.98) || (window.__HEADLESS_SIMULATION__ === true));
    const effectiveP = isSettle ? 1.0 : window.TWEEN.remap(p, 0.10, 0.98, 0, 1);
    const durationMs = payload.duration_ms || 5400;
    const timeMs = p * durationMs;

    ctx.save();

    // Draw the heading shape first: full hero card if solo slide, compact top banner if other shapes coexist.
    const headingActor = actors.find(a => a.isHeading || a.shapeType === "heading" || a.shapeType === "title");
    if (headingActor) {
      const hasOtherShapes = actors.some(a => a !== headingActor);
      if (hasOtherShapes) {
        drawHeadingBanner(ctx, headingActor, timeMs, durationMs, themeColors, isSettle);
      } else {
        drawHeadingShape(ctx, headingActor, timeMs, durationMs, themeColors, isSettle);
      }
    }

    // 1. Draw motion conduit trails for all moving or popping actors
    actors.forEach(actor => {
      // Skip heading — already rendered as banner
      if (actor.isHeading || actor.shapeType === "heading" || actor.shapeType === "title") return;
      // Pop-up animated curved conduit while popping out from parent anchor
      if (actor.popup && actor.popup.active && timeMs >= (actor.startMs || 0)) {
        const { from, to } = actor.popup;
        const timeSinceSpawn = timeMs - (actor.startMs || 0);
        const popupDur = actor.popup.durationMs || 950;
        const trailDuration = popupDur + 500;
        if (timeSinceSpawn < trailDuration) {
          const fadeProgress = Math.min(1.0, timeSinceSpawn / trailDuration);
          const trailAlpha = Math.max(0.0, 1.0 - fadeProgress) * 0.7;

          ctx.save();
          ctx.strokeStyle = `rgba(99, 102, 241, ${trailAlpha})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          const cpX = (from.x + to.x) / 2;
          const cpY = Math.min(from.y, to.y) - 35;
          ctx.quadraticCurveTo(cpX, cpY, to.x, to.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Glowing energy particle traveling along the conduit
          const dotT = Math.min(1.0, timeSinceSpawn / popupDur);
          const invT = 1 - dotT;
          const dotX = invT * invT * from.x + 2 * invT * dotT * cpX + dotT * dotT * to.x;
          const dotY = invT * invT * from.y + 2 * invT * dotT * cpY + dotT * dotT * to.y;
          ctx.fillStyle = `rgba(56, 189, 248, ${trailAlpha})`;
          ctx.shadowColor = "#38BDF8";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      if (actor.motion && actor.motion.hasMotion && timeMs >= (actor.startMs || 0)) {
        const { from, to } = actor.motion;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Small transit directional arrow in the middle
        const midX = (from.x + to.x) / 2;
        const midY = (from.y + to.y) / 2;
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(angle);
        ctx.fillStyle = "#94A3B8";
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-6, -5);
        ctx.lineTo(-6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    // 2. Render each actor card / token
    actors.forEach((actor, aIdx) => {
      // Skip the heading actor — already drawn above as a banner
      if (actor.isHeading || actor.shapeType === "heading" || actor.shapeType === "title") return;
      if (actor.isMindMap || actor.shapeType === "mind" || actor.shapeType === "mindmap") {
        drawMindMapShape(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isPara || actor.shapeType === "para") {
        drawParaLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isCompare || actor.shapeType === "compare") {
        drawCompareLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isTimelineLayout || actor.shapeType === "timeline_layout") {
        drawTimelineLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isProviso || actor.shapeType === "proviso") {
        drawProvisoLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isTable || actor.shapeType === "table") {
        drawTableLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isCase || actor.shapeType === "case") {
        drawCaseLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isFlow || actor.shapeType === "flow") {
        drawFlowLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isFormulaLayout || actor.shapeType === "formula") {
        drawFormulaLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isTrap || actor.shapeType === "trap") {
        drawTrapLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isBento || actor.shapeType === "bento") {
        drawBentoLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isComputationLayout || actor.shapeType === "computation_layout") {
        drawComputationLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isThreshold || actor.shapeType === "threshold") {
        drawThresholdLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isLeastOf || actor.shapeType === "least_of") {
        drawLeastOfLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isJourney || actor.shapeType === "journey") {
        drawJourneyLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isMatrix || actor.shapeType === "matrix") {
        drawMatrixLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isAmendment || actor.shapeType === "amendment") {
        drawAmendmentLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isWaterfall || actor.shapeType === "waterfall") {
        drawWaterfallLayout(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }

      if (actor.isChecklist || actor.shapeType === "checklist") {
        drawChecklistShape(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isList || actor.shapeType === "list") {
        drawListShape(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isCalculationSingle || actor.shapeType === "calculation_single") {
        drawCalculationSingleShape(ctx, actor, timeMs, durationMs, themeColors, isSettle);
        return;
      }
      if (actor.isCalculation || actor.shapeType === "calculation_multiple") {
        const isSolo = actors.length === 1;
        drawCalculationMultipleShape(ctx, actor, timeMs, durationMs, themeColors, isSettle, isSolo);
        return;
      }

      const { shapeType, textLabel, icon, accent, startPos, intro, motion, popup } = actor;

      // Current position interpolation
      let curX = startPos.x;
      let curY = startPos.y;

      // Actor Appearance Gate:
      // In settled simulation mode or static scene inspection, all actors are immediately visible
      const actorStartMs = actor.startMs !== undefined ? actor.startMs : (aIdx * 150);
      if (!isSettle && timeMs < actorStartMs) {
        return; // NOT SPAWNED YET! Remain completely hidden until its turn.
      }

      const introDurationMs = 500;
      let introT = 1.0;
      let introScale = 1.0;
      let introAlpha = 1.0;
      let introOffsetY = 0;

      const timeSinceSpawn = timeMs - actorStartMs;

      if (isSettle) {
        introT = 1.0;
        introAlpha = 1.0;
        introScale = 1.0;
        introOffsetY = 0;
        curX = (motion && motion.hasMotion) ? motion.to.x : ((popup && popup.active) ? popup.to.x : startPos.x);
        curY = (motion && motion.hasMotion) ? motion.to.y : ((popup && popup.active) ? popup.to.y : startPos.y);
      } else {
        // A. Pop-Up Motion & Elastic Entrance
        if (popup && popup.active) {
          const popupDur = popup.durationMs || 950;
          if (timeSinceSpawn < popupDur) {
            const t = Math.min(1.0, Math.max(0.0, timeSinceSpawn / popupDur));
            const easedPos = window.TWEEN.ease.easeOutCubic(t);
            curX = window.TWEEN.lerp(popup.from.x, popup.to.x, easedPos);
            curY = window.TWEEN.lerp(popup.from.y, popup.to.y, easedPos);

            const scaleT = Math.min(1.0, t * 1.25);
            introScale = 0.25 + 0.75 * window.TWEEN.ease.easeOutBack(scaleT);
            introAlpha = Math.max(0.1, Math.min(1.0, t * 2.5));
          } else {
            curX = popup.to.x;
            curY = popup.to.y;
            introScale = 1.0;
            introAlpha = 1.0;
          }
        } else if (motion && motion.hasMotion) {
          if (timeMs >= motion.endMs) {
            curX = motion.to.x;
            curY = motion.to.y;
          } else if (timeMs >= motion.startMs) {
            const t = (timeMs - motion.startMs) / (motion.endMs - motion.startMs);
            const easedT = window.TWEEN.ease.easeInOutCubic(Math.min(1.0, Math.max(0.0, t)));
            curX = window.TWEEN.lerp(motion.from.x, motion.to.x, easedT);
            curY = window.TWEEN.lerp(motion.from.y, motion.to.y, easedT);
          } else {
            curX = motion.from.x;
            curY = motion.from.y;
          }
        }

        const safeIntro = String(intro || "fade").toLowerCase();
        if (!popup || !popup.active) {
          if (timeSinceSpawn < introDurationMs) {
            introT = Math.min(1.0, Math.max(0.0, timeSinceSpawn / introDurationMs));
            if (safeIntro.includes("fade")) {
              introAlpha = Math.max(0.1, introT);
            } else if (intro.includes("pop") || intro.includes("scale")) {
              introAlpha = Math.max(0.1, Math.min(1.0, introT * 1.5));
              introScale = window.TWEEN.ease.easeOutBack(introT);
            } else if (intro.includes("drop") || intro.includes("fall")) {
              introAlpha = Math.max(0.1, Math.min(1.0, introT * 1.5));
              introOffsetY = (1.0 - window.TWEEN.ease.easeOutBack(introT)) * -40;
            } else if (intro.includes("slide")) {
              introAlpha = Math.max(0.1, introT);
              introOffsetY = (1.0 - window.TWEEN.ease.easeOutCubic(introT)) * 25;
            }
          }
        }
      }

      ctx.save();
      ctx.globalAlpha = isSettle ? 1.0 : Math.max(0.1, introAlpha);
      ctx.translate(curX, curY + introOffsetY);
      
      // Professional scale boost (1.45x) so shapes boldly fill the enlarged canvas area
      const shapeScale = 1.45;
      const combinedScale = introScale * shapeScale;
      ctx.scale(combinedScale, combinedScale);

      const accentTheme = (window.THEME && window.THEME.colors.accent[accent]) ||
                          (window.THEME ? window.THEME.colors.accent.indigo : { main: "#4F46E5", light: "#EEF2FF", border: "#C7D2FE", dark: "#3730A3" });

      const isPill = (shapeType.toLowerCase() === "badge") ||
                     (shapeType.toLowerCase() === "pill" && (!window.SHAPE_CATALOG || !window.SHAPE_CATALOG.drawPillShape));

      if (isPill) {
        // Render as clean, prominent Pill / Stamp Chip
        const pillText = textLabel.toUpperCase();
        ctx.font = window.THEME ? window.THEME.typography.monoBadge : "700 11.5px monospace";
        const textW = ctx.measureText(pillText).width;
        const pillW = Math.max(160, Math.min(textW + 48, 380));
        const pillH = 38;

        ctx.fillStyle = accentTheme.light;
        ctx.strokeStyle = accentTheme.border;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 19);
        ctx.fill();
        ctx.stroke();

        if (window.ICONS) {
          window.ICONS.draw(ctx, icon || "checkCircle", -pillW / 2 + 18, 0, 16, accentTheme.main);
        }

        ctx.fillStyle = accentTheme.dark || accentTheme.main;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, 6, 0);

      } else {
        // Dispatch to custom colorful silhouette, handcrafted figure, or 2,098-icon colorful badge
        const custom = actor.customRenderer;
        const cat = (actor.shapeCategory || actor.shapeType || "").toLowerCase();
        const typeStr = (actor.shapeType || "").toLowerCase();

        // Universal dynamic dispatch via SHAPE_CATALOG
        let rendered = false;

        if (window.SHAPE_CATALOG) {
          if (custom && typeof window.SHAPE_CATALOG.drawShape === "function") {
            rendered = window.SHAPE_CATALOG.drawShape(ctx, custom, accentTheme);
          }
          if (!rendered && (typeStr || cat) && typeof window.SHAPE_CATALOG.drawShape === "function") {
            rendered = window.SHAPE_CATALOG.drawShape(ctx, typeStr || cat, accentTheme);
          }
        }

        // Secondary fallback to legacy handcrafted shapes if not rendered
        if (!rendered) {
          if (custom === "cheque" && window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawChequeShape) {
            window.SHAPE_CATALOG.drawChequeShape(ctx, accentTheme, false);
            rendered = true;
          } else if (custom === "cheque_crossed" && window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawChequeShape) {
            window.SHAPE_CATALOG.drawChequeShape(ctx, accentTheme, true);
            rendered = true;
          } else if ((custom === "building" || typeStr.includes("building") || typeStr.includes("office") || typeStr.includes("tower") || typeStr.includes("complex") || cat.includes("factory") || cat.includes("building") || cat.includes("court") || cat.includes("store") || cat.includes("shop") || cat.includes("bank") || cat.includes("office") || cat.includes("depot")) && window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawBuildingShape) {
            window.SHAPE_CATALOG.drawBuildingShape(ctx, typeStr || cat, accentTheme);
            rendered = true;
          } else if (cat.includes("cloth") || cat.includes("fabric") || cat.includes("textile") || cat.includes("clothes") || cat.includes("coat") || cat.includes("shirt") || cat.includes("dress") || cat.includes("suit") || cat.includes("garment") || cat.includes("apparel")) {
            (window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawClothesShape ? window.SHAPE_CATALOG.drawClothesShape(ctx, cat, accentTheme) : drawClothesShape(ctx, cat, accentTheme, themeColors));
            rendered = true;
          } else if (cat.includes("box") || cat.includes("package") || cat.includes("cargo") || cat.includes("parcel") || cat.includes("goods") || cat.includes("crate")) {
            (window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawGoodsBoxShape ? window.SHAPE_CATALOG.drawGoodsBoxShape(ctx, accentTheme) : drawGoodsBoxShape(ctx, accentTheme, themeColors));
            rendered = true;
          } else if (cat.includes("scale") || cat.includes("gavel") || cat.includes("document") || cat.includes("contract") || cat.includes("money") || cat.includes("cash") || cat.includes("deed") || cat.includes("jewel") || cat.includes("gold")) {
            (window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawLegalSymbolShape ? window.SHAPE_CATALOG.drawLegalSymbolShape(ctx, cat, accentTheme) : drawLegalSymbolShape(ctx, cat, accentTheme, themeColors));
            rendered = true;
          }
        }

        // Final fallback: Colorful Lucide squircle icon or generic badge
        if (!rendered) {
          if (window.drawColorfulBadgeShape && actor.icon && window.COLORFUL_SHAPES_DATA && window.COLORFUL_SHAPES_DATA[actor.icon]) {
            window.drawColorfulBadgeShape(ctx, actor.icon, 0, -14, 28, actor.accent || "indigo", "squircle");
          } else {
            drawGenericBadgeShape(ctx, actor.icon || "package", accentTheme, themeColors);
          }
        }

        // Draw Status Overlay if present (e.g. [damaged], [locked], [stamped], [crossed], [warning])
        if (actor.overlay && window.SHAPE_CATALOG && window.SHAPE_CATALOG.drawOverlay) {
          window.SHAPE_CATALOG.drawOverlay(ctx, actor.overlay);
        }

        // Floating Label Chip underneath with category badge and cleanly wrapped name
        drawFloatingLabelChip(ctx, textLabel, actor.category, accentTheme, themeColors);
      }

      ctx.restore();
    });

    ctx.restore();
  }

  // Register engine with studio
  window.ACTION_ENGINES = window.ACTION_ENGINES || {};
  window.ACTION_ENGINES.custom_script_engine = renderCustomScriptEngine;

  // Sample Bailment script for 1-click loading
  const SAMPLE_SCRIPT = `NARRATION: "Mr. Arjun delivers his car to Apex Auto Repairs for servicing, creating a statutory contract of bailment under Section 148."

shape (Man) (Arjun - Bailor) (left top) (fade) (stay)
shape (Factory) (Apex Auto Repairs - Bailee) (right top) (fade) (stay)
shape (Car) (Honda City KA-01) (left center) (pop) (Movement to Right, after 1 second, right center)
shape (Document) (Bailment Job Card) (center top) (drop, after 1.5 seconds) (stay)
shape (Pill) (Section 148: Temporary Possession Delivered) (center bottom) (drop, after 2.5 seconds) (stay)`;

  // Script Studio UI Controller
  const SCRIPT_STUDIO = {
    parse: parseScriptPrompt,

    loadSample() {
      const textarea = document.getElementById("script_prompt_input");
      if (textarea) {
        textarea.value = SAMPLE_SCRIPT;
      }
    },

    clear() {
      const textarea = document.getElementById("script_prompt_input");
      if (textarea) textarea.value = "";
    },

    runPresentation() {
      const textarea = document.getElementById("script_prompt_input");
      if (!textarea) return;

      const raw = textarea.value.trim();
      if (!raw) {
        alert("Please paste or type your shape prompt lines first!");
        return;
      }

      const presentationData = parseScriptPrompt(raw);
      if (!presentationData || !presentationData.scenes || presentationData.scenes.length === 0) {
        alert("No valid shape lines detected! Make sure lines start with: shape (...) (...) (...) (...) (...)");
        return;
      }

      // Show stage and initialize player
      const animSection = document.getElementById("animation_section");
      if (animSection) {
        animSection.style.display = "flex";
      }

      if (window.PRESENTATION_PLAYER) {
        window.PRESENTATION_PLAYER.init("stage_canvas");
        window.PRESENTATION_PLAYER.loadPresentation(presentationData);
        window.PRESENTATION_PLAYER.isPlaying = true;
      }

      animSection.scrollIntoView({ behavior: "smooth" });
    },

    switchMode(mode) {
      // Legacy: now delegates to PROMPT_CREATOR.switchStudioTab for unified tab handling
      if (window.PROMPT_CREATOR && typeof window.PROMPT_CREATOR.switchStudioTab === "function") {
        window.PROMPT_CREATOR.switchStudioTab(mode === "law" ? "pdf" : "script");
        return;
      }
      const btnScript = document.getElementById("tab_btn_script");
      const scriptSection = document.getElementById("prompt_studio_section");
      const pdfSection = document.getElementById("pdf_prompt_section");
      if (btnScript) btnScript.classList.add("active");
      if (scriptSection) scriptSection.style.display = "flex";
      if (pdfSection) pdfSection.style.display = "none";
    },

    toggleShapeCatalog() {
      const drawer = document.getElementById("shape_catalog_drawer");
      if (!drawer) return;
      const isActive = drawer.classList.toggle("active");
      if (isActive) {
        this.initCatalogUI();
      }
    },

    insertShape(shapeName) {
      const textarea = document.getElementById("script_prompt_input");
      if (!textarea) return;

      const isOverlay = shapeName.startsWith("[");
      let insertText = "";
      if (isOverlay) {
        insertText = ` ${shapeName}`;
      } else if (shapeName.toLowerCase().includes("calculation")) {
        insertText = `shape (calculation (multiple)) (+) (Full Value of Consideration) (10,00,000) (center)\nshape (calculation (multiple)) (-) (Cost of Acquisition) (4,00,000)\nshape (calculation (multiple)) (-) (Exemption under Section 54) (3,00,000)\nshape (calculation (multiple)) (=) (Taxable Long Term Capital Gains) (3,00,000)\n`;
      } else {
        const readableLabel = shapeName.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        insertText = `shape (${shapeName}) (${readableLabel}) (center) (drop) (stay)\n`;
      }

      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const val = textarea.value;

      textarea.value = val.substring(0, start) + insertText + val.substring(end);
      textarea.focus();
      const newPos = start + insertText.length;
      textarea.setSelectionRange(newPos, newPos);
    },

    initCatalogUI() {
      const grid = document.getElementById("shape_catalog_grid");
      if (!grid || !grid.children || grid.children.length > 0) return; // already initialized

      if (!window.SHAPE_CATALOG) return;

      const { CATEGORIES, REGISTRY, OVERLAYS } = window.SHAPE_CATALOG;

      // Group registry items by category
      const byCat = {};
      Object.keys(CATEGORIES).forEach(c => { byCat[c] = new Set(); });

      Object.values(REGISTRY).forEach(entry => {
        if (byCat[entry.category]) {
          byCat[entry.category].add(entry.key);
        }
      });

      // Render cards for each category
      Object.keys(CATEGORIES).forEach(catId => {
        const catInfo = CATEGORIES[catId];
        const shapes = Array.from(byCat[catId] || []);
        if (shapes.length === 0 && catId !== "overlays") return;

        const card = document.createElement("div");
        card.className = "shape-cat-card";

        if (catId === "overlays") {
          const overlayKeys = Object.keys(OVERLAYS || {});
          card.innerHTML = `
            <div class="shape-cat-header">
              <span class="shape-cat-title" style="color:#DC2626;">✨ Status Overlays</span>
              <span style="font-size:10.5px; font-weight:700; color:var(--text-muted);">${overlayKeys.length} overlays</span>
            </div>
            <div style="font-size:10.5px; color:var(--text-muted); margin-bottom:6px;">Append to any shape: <code>Shape [overlay]</code></div>
            <div class="shape-pill-list">
              ${overlayKeys.map(ov => `<button type="button" class="shape-chip-btn" style="border-color:#FECACA; background:#FEF2F2; color:#DC2626;" onclick="SCRIPT_STUDIO.insertShape('[${ov}]')">[${ov}]</button>`).join("")}
            </div>
          `;
        } else {
          card.innerHTML = `
            <div class="shape-cat-header">
              <span class="shape-cat-title">${catInfo.title}</span>
              <span style="font-size:10.5px; font-weight:700; color:var(--text-muted);">${shapes.length} shapes</span>
            </div>
            <div class="shape-pill-list">
              ${shapes.map(s => `<button type="button" class="shape-chip-btn" onclick="SCRIPT_STUDIO.insertShape('${s}')">${s}</button>`).join("")}
            </div>
          `;
        }

        grid.appendChild(card);
      });
    },

    parseScriptPrompt: parseScriptPrompt,
    resolveShapeMeta: resolveShapeMeta,
    SHAPE_PALETTES: SHAPE_PALETTES
  };

  // Auto-init catalog UI on page load if container exists
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => SCRIPT_STUDIO.initCatalogUI());
    } else {
      setTimeout(() => SCRIPT_STUDIO.initCatalogUI(), 100);
    }
  }

  window.SCRIPT_STUDIO = SCRIPT_STUDIO;
})();