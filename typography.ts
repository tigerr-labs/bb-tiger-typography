// Tiger Typography — pure typography model shared by server.ts (validation,
// storage, CLI) and app.tsx (CSS generation, editor). No DOM, no React, no bb
// imports, so it is unit-tested without a bb server (typography.test.ts).
//
// bb's typography flows through CSS custom properties (see docs/references.md):
//   --font-sans      the whole interface (`body { font-family: var(--font-sans) }`)
//   --font-mono      code, diffs, file paths, `.font-mono`
//   --font-terminal  the integrated terminal (xterm), read on terminal mount
//   --text-*         Tailwind text-size tokens bb overrides for its dense desktop copy
// The active theme sets these in `:root, .light` / `.dark` from a <style> that
// is the last stylesheet in <head>. This plugin layers a second <style> on top
// and wins with `:root { … !important }`, so palettes keep working.

export interface Typography {
  /** Interface font family (`--font-sans`). Empty keeps the theme font. */
  uiFont: string;
  /** Code font family (`--font-mono`). Empty keeps the theme font. */
  codeFont: string;
  /** Terminal font family (`--font-terminal`). Empty keeps the theme font. */
  terminalFont: string;
  /** Interface base text size in px (bb desktop default: 13). Null keeps the theme. */
  uiSize: number | null;
  /** Code text size in px (bb default: 12 in viewers, 13 in chat). Null keeps the theme. */
  codeSize: number | null;
}

export const FONT_KEYS = ["uiFont", "codeFont", "terminalFont"] as const;
export const SIZE_KEYS = ["uiSize", "codeSize"] as const;
export type FontKey = (typeof FONT_KEYS)[number];
export type SizeKey = (typeof SIZE_KEYS)[number];
export type TypographyKey = FontKey | SizeKey;
export const TYPOGRAPHY_KEYS: readonly TypographyKey[] = [...FONT_KEYS, ...SIZE_KEYS];

export const EMPTY_TYPOGRAPHY: Typography = {
  uiFont: "",
  codeFont: "",
  terminalFont: "",
  uiSize: null,
  codeSize: null,
};

/** Realtime channel the server publishes after every write; the payload is the stored Typography. */
export const TYPOGRAPHY_CHANNEL = "typography-changed";

/** URL segment of the Typography page: /plugins/tiger-typography/typography. */
export const PANEL_PATH = "typography";

export const SIZE_LIMITS = { min: 8, max: 32, step: 0.5 } as const;

/** bb's text-size tokens; `--text-sm` is the desktop body size the others scale against. */
export const TEXT_TOKENS = [
  "--text-2xs",
  "--text-xs",
  "--text-sm",
  "--text-base",
  "--text-lg",
  "--text-xl",
  "--text-2xl",
] as const;
export const BASE_TEXT_TOKEN = "--text-sm";

/** Every token the frontend reads from the live theme before building CSS. */
export const THEME_TOKENS: readonly string[] = [
  ...TEXT_TOKENS,
  ...TEXT_TOKENS.map((token) => `${token}--line-height`),
];

/** Narrow touch viewports, where bb bumps its text tokens back up (theme.css). */
export const COARSE_QUERY = "(max-width: 767px) and (pointer: coarse)";

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "math",
  "emoji",
  "fangsong",
]);
const UNSAFE_FAMILY = /[;{}<>\\\n\r]/;
const MAX_FAMILY_LENGTH = 300;

export function isGenericFamily(name: string): boolean {
  return GENERIC_FAMILIES.has(name.trim());
}

/**
 * Turn a stored family into a CSS font-family list, or null when empty or
 * unsafe. One name is quoted and given a generic fallback; a value containing
 * a comma is taken as a complete list and used as written.
 */
export function familyList(input: string | undefined, generic: string): string | null {
  const value = input?.trim();
  if (!value || value.length > MAX_FAMILY_LENGTH || UNSAFE_FAMILY.test(value)) return null;
  if (value.includes(",")) return value;
  if (GENERIC_FAMILIES.has(value)) return value;
  return `"${value.replace(/["']/g, "")}", ${generic}`;
}

/** Validation: empty is allowed (keeps the theme), otherwise it must be a usable family. */
export function isValidFamily(input: string): boolean {
  return input.trim() === "" || familyList(input, "sans-serif") !== null;
}

/** Parse a px size; null when empty, NaN when not a number. */
export function parseSize(input: string | number | null | undefined): number | null {
  if (input === undefined || input === null) return null;
  const text = String(input).trim();
  if (text === "") return null;
  return Number(text);
}

export function isValidSize(input: unknown): boolean {
  if (input === null || input === undefined || input === "") return true;
  const size = typeof input === "number" ? input : parseSize(String(input));
  if (size === null) return true;
  return Number.isFinite(size) && size >= SIZE_LIMITS.min && size <= SIZE_LIMITS.max;
}

/** Convert a rem or px token value to px; null for anything else. */
export function toPx(raw: string | undefined, rootPx: number): number | null {
  if (!raw) return null;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  if (raw.endsWith("rem")) return value * rootPx;
  if (raw.endsWith("px")) return value;
  return null;
}

/**
 * Coerce anything (kv rows, RPC input, realtime payloads, CLI values) into a
 * complete Typography. Unsafe families become "", out-of-range sizes null.
 */
export function normalizeTypography(input: unknown): Typography {
  const source = (input !== null && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const result: Typography = { ...EMPTY_TYPOGRAPHY };
  for (const key of FONT_KEYS) {
    const value = source[key];
    result[key] = typeof value === "string" && isValidFamily(value) ? value.trim() : "";
  }
  for (const key of SIZE_KEYS) {
    const value = source[key];
    const size = typeof value === "number" ? value : typeof value === "string" ? parseSize(value) : null;
    result[key] = size !== null && isValidSize(size) ? Number(size.toFixed(2)) : null;
  }
  return result;
}

export function typographyEquals(left: Typography, right: Typography): boolean {
  return TYPOGRAPHY_KEYS.every((key) => left[key] === right[key]);
}

export function isEmptyTypography(value: Typography): boolean {
  return typographyEquals(value, EMPTY_TYPOGRAPHY);
}

const round = (value: number) => Number(value.toFixed(5));

/**
 * Build the stylesheet for a Typography.
 *
 * `tokens` holds the theme's own values for THEME_TOKENS (read from
 * `getComputedStyle(document.documentElement)` while this plugin's style is
 * empty, so the plugin never scales its own output). `rootPx` is the root
 * font size, needed to compare rem tokens with px settings. Returns "" when
 * nothing is set.
 */
export function buildTypographyCss(
  settings: Typography,
  tokens: Record<string, string> = {},
  rootPx = 16,
): string {
  const root: string[] = [];
  const rules: string[] = [];

  const uiFamily = familyList(settings.uiFont, "sans-serif");
  if (uiFamily) root.push(`--font-sans:${uiFamily}`);

  // Pierre's diff and source viewers read --diffs-font-family, not --font-mono.
  const codeFamily = familyList(settings.codeFont, "monospace");
  if (codeFamily) root.push(`--font-mono:${codeFamily}`, `--diffs-font-family:${codeFamily}`);

  const terminalFamily = familyList(settings.terminalFont, "monospace");
  if (terminalFamily) root.push(`--font-terminal:${terminalFamily}`);

  // Interface size: scale every text token by the same ratio so headings,
  // labels and chrome keep their proportions relative to the body size.
  const uiSize = settings.uiSize;
  const basePx = toPx(tokens[BASE_TEXT_TOKEN], rootPx);
  if (uiSize !== null && isValidSize(uiSize) && basePx) {
    const scale = round(uiSize / basePx);
    if (scale !== 1) {
      for (const token of TEXT_TOKENS) {
        const value = tokens[token];
        if (value) root.push(`${token}:calc(${value} * ${scale})`);
        // Unitless line heights already follow the font size; px/rem ones must scale too.
        const lineHeight = tokens[`${token}--line-height`];
        if (lineHeight && toPx(lineHeight, rootPx) !== null) {
          root.push(`${token}--line-height:calc(${lineHeight} * ${scale})`);
        }
      }
      // On phones bb sizes inputs and the composer with --text-base; iOS zooms
      // into any focused field under 16px, so never shrink below 1rem there.
      const base = tokens["--text-base"];
      if (scale < 1 && base) {
        rules.push(`@media ${COARSE_QUERY}{:root{--text-base:max(1rem, calc(${base} * ${scale}))!important}}`);
      }
    }
  }

  // Code size: inline code and code blocks in chat, `.font-mono` text, and
  // the source/diff viewers, which set `--diffs-font-size` inline on their
  // wrapper (bb keeps their 18px line height for virtualization).
  const codeSize = settings.codeSize;
  if (codeSize !== null && isValidSize(codeSize)) {
    rules.push(`code,pre,kbd,samp,.font-mono{font-size:${codeSize}px!important}`);
    rules.push(`[style*="--diffs-font-size"]{--diffs-font-size:${codeSize}px!important}`);
  }

  if (root.length > 0) rules.unshift(`:root{${root.map((item) => `${item}!important`).join(";")}}`);
  return rules.join("\n");
}

// ---------------------------------------------------------------------------
// Roles: what the editor lets the user change, and where each change lands.
// ---------------------------------------------------------------------------

export type RoleId = "ui" | "code" | "terminal";

/** Regions of bb's layout, drawn by the editor's app map. */
export type Region =
  | "sidebar"
  | "header"
  | "chat"
  | "chat-code"
  | "composer"
  | "panel"
  | "panel-code"
  | "panel-terminal";

export interface Role {
  id: RoleId;
  title: string;
  fontKey: FontKey;
  sizeKey: SizeKey | null;
  /** The CSS token this role overrides. */
  token: string;
  /** Generic fallback appended to a single family name. */
  generic: "sans-serif" | "monospace";
  /** Rank monospace fonts first in the picker. */
  preferMonospace: boolean;
  summary: string;
  /** Human list of what the font reaches, shown as chips. */
  affects: readonly string[];
  /** Layout regions highlighted on the app map. */
  regions: readonly Region[];
  /** Why there is or is not a size control. */
  sizeNote: string;
  /** Sample text drawn in the chosen font. */
  specimen: string;
}

export const ROLES: readonly Role[] = [
  {
    id: "ui",
    title: "Interface",
    fontKey: "uiFont",
    sizeKey: "uiSize",
    token: "--font-sans",
    generic: "sans-serif",
    preferMonospace: false,
    summary: "Everything that is not code: the sidebar, chat text, the composer, menus and settings.",
    affects: ["Sidebar and navigation", "Thread header and menus", "Chat messages", "Composer", "Settings and dialogs"],
    regions: ["sidebar", "header", "chat", "composer", "panel"],
    sizeNote: "Base text size. bb's desktop default is 13 px; every other text size scales with it.",
    specimen: "Sphinx of black quartz, judge my vow. 0123456789",
  },
  {
    id: "code",
    title: "Code",
    fontKey: "codeFont",
    sizeKey: "codeSize",
    token: "--font-mono",
    generic: "monospace",
    preferMonospace: true,
    summary: "Monospace text: inline code and code blocks in chat, file previews, diffs and file paths.",
    affects: ["Inline code", "Code blocks", "File previews", "Diffs", "File paths"],
    regions: ["chat-code", "panel-code"],
    sizeNote: "Size of inline code, code blocks and the source and diff viewers. bb's viewers default to 12 px.",
    specimen: "const ratio = width / height; // => != <= Il1| O0o",
  },
  {
    id: "terminal",
    title: "Terminal",
    fontKey: "terminalFont",
    sizeKey: null,
    token: "--font-terminal",
    generic: "monospace",
    preferMonospace: true,
    summary: "The integrated terminal. Pick a Nerd Font to keep prompt glyphs and icons.",
    affects: ["Integrated terminal tabs"],
    regions: ["panel-terminal"],
    sizeNote: "Terminals read the font when they open, so reopen a terminal tab after saving. bb sets the terminal size (12 px); it is not CSS.",
    specimen: "❯ git status  ✔ main  ~/coding › ls -la  ▸ 0123456789",
  },
];

export function roleById(id: RoleId): Role {
  const role = ROLES.find((candidate) => candidate.id === id);
  if (role === undefined) throw new Error(`Unknown role ${id}`);
  return role;
}
