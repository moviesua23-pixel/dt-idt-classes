// -*- coding: utf-8 -*-
// static/js/theme.js
// Statutory Kinetic Studio - Upgraded Colorful & Professional Design System
// High-clarity semantic color architecture for CA Direct Tax & Indirect Tax classes.

(function() {
  const THEME = {
    // 1. Stage Dimensions (Strictly locked to 1280x720 16:9 everywhere)
    STAGE_WIDTH: 1280,
    STAGE_HEIGHT: 720,
    SAFE_MARGIN_X: 48,
    SAFE_MARGIN_Y: 32,
    GRID_UNIT: 8,

    // 2. Palette: Luminous Neutrals + Persistent Semantic Accents (60-30-10 System)
    colors: {
      // Light Mode (Default — Luminous Cool-White Stage)
      light: {
        bg: "#F6F8FC",              // Luminous cool-white canvas
        bgCard: "#FFFFFF",          // Pure white elevated card
        bgMuted: "#EFF3FA",         // Soft cool container
        bgSubtle: "#E2E8F0",        // Slate-200 subtle fill
        border: "#CBD5E1",          // Slate-300 clean outline
        borderStrong: "#94A3B8",    // Slate-400
        textPrimary: "#0F172A",     // Slate-900 high contrast (AAA)
        textSecondary: "#334155",   // Slate-700 crisp body
        textMuted: "#64748B",       // Slate-500 secondary meta
        headerBg: "#312E81",        // Deep Royal Indigo header
        headerGradStart: "#1E1B4B",
        headerGradEnd: "#4338CA",
        captionBg: "#FFFFFF",
      },
      // Dark Mode Variant
      dark: {
        bg: "#0B0F19",              // Deep slate black
        bgCard: "#131B2E",          // Dark slate card
        bgMuted: "#1E293B",         // Slate-800
        bgSubtle: "#334155",        // Slate-700
        border: "#334155",          // Slate-700 outline
        borderStrong: "#475569",    // Slate-600
        textPrimary: "#F8FAFC",     // Slate-50
        textSecondary: "#CBD5E1",   // Slate-300
        textMuted: "#94A3B8",       // Slate-400
        headerBg: "#1E1B4B",
        headerGradStart: "#0F172A",
        headerGradEnd: "#312E81",
        captionBg: "#131B2E",
      },
      // Semantic Accents with Persistent Pastel Surface Tints
      accent: {
        indigo: {
          main: "#4F46E5",
          dark: "#312E81",
          light: "#EEF2FF",
          tint: "#F5F7FF",
          border: "#C7D2FE",
          label: "Direct Tax, Main Provisions & Parties"
        },
        emerald: {
          main: "#059669",
          dark: "#065F46",
          light: "#ECFDF5",
          tint: "#F2FBF7",
          border: "#A7F3D0",
          label: "Indirect Tax, YES Paths, Valid & Additions"
        },
        amber: {
          main: "#D97706",
          dark: "#92400E",
          light: "#FFFBEB",
          tint: "#FFFDF2",
          border: "#FDE68A",
          label: "Timelines, Provisos, Amendments & Limits"
        },
        crimson: {
          main: "#E11D48",
          dark: "#9F1239",
          light: "#FFF1F2",
          tint: "#FFF5F6",
          border: "#FECDD3",
          label: "Exam Traps, NO Paths, Exceptions & Deductions"
        },
        violet: {
          main: "#7C3AED",
          dark: "#5B21B6",
          light: "#F5F3FF",
          tint: "#FAF8FF",
          border: "#DDD6FE",
          label: "Case Law, Formulas & Special Rates"
        }
      }
    },

    // Current Mode ('light' | 'dark')
    mode: "light",

    // 3. Soft Layered Shadows (Elevated Ed-Tech Depth)
    shadows: {
      card: [
        { x: 0, y: 2, blur: 6, color: "rgba(30, 27, 75, 0.05)" },
        { x: 0, y: 6, blur: 18, color: "rgba(30, 27, 75, 0.08)" }
      ],
      hover: [
        { x: 0, y: 4, blur: 10, color: "rgba(79, 70, 229, 0.10)" },
        { x: 0, y: 10, blur: 24, color: "rgba(30, 27, 75, 0.14)" }
      ],
      modal: [
        { x: 0, y: 6, blur: 20, color: "rgba(15, 23, 42, 0.10)" },
        { x: 0, y: 18, blur: 36, color: "rgba(15, 23, 42, 0.18)" }
      ]
    },

    // 4. Unified Corner Radius Scale: 6 / 10 / 14px
    radii: {
      sm: 6,
      md: 10,
      lg: 14
    },

    // 5. Consistent Vector Stroke Width: 2px
    strokeWidth: 2.0,

    // 6. Unified Typography Scale (13px Minimum Floor + Malayalam Support)
    typography: {
      caption: "600 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      captionBold: "700 13px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      body: "500 16px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      bodyBold: "700 16px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      title: "700 18px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      titleBold: "800 18px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      headline: "800 24px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      hero: "800 34px 'Plus Jakarta Sans', 'Noto Sans Malayalam', sans-serif",
      monoBadge: "700 12.5px 'JetBrains Mono', monospace",
      monoStat: "700 17px 'JetBrains Mono', monospace",
      monoHero: "800 28px 'JetBrains Mono', monospace"
    },

    getThemeColors() {
      return this.colors[this.mode];
    },

    getSemanticPalette(name) {
      return this.colors.accent[name] || this.colors.accent.indigo;
    },

    setMode(mode) {
      if (mode === "dark" || mode === "light") {
        this.mode = mode;
      }
    },
    setTheme(mode) {
      this.setMode(mode);
    },

    prefersReducedMotion() {
      if (typeof window !== "undefined" && window.matchMedia) {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      }
      return false;
    },

    async ensureFontsLoaded() {
      if (typeof document !== "undefined" && document.fonts && document.fonts.load) {
        try {
          await Promise.all([
            document.fonts.load("600 16px 'Plus Jakarta Sans'"),
            document.fonts.load("800 22px 'Plus Jakarta Sans'"),
            document.fonts.load("700 16px 'JetBrains Mono'"),
            document.fonts.load("500 16px 'Noto Sans Malayalam'")
          ]);
          return true;
        } catch (e) {
          console.warn("[THEME] Font load warning, falling back to system fonts:", e);
          return false;
        }
      }
      return true;
    }
  };

  window.THEME = THEME;
})();
