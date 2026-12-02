// Tiger Typography — pure typography logic shared by server.ts (setting
// validation) and app.tsx (CSS generation). No DOM, no React, no bb imports,
// so it is unit-tested without a bb server (typography.test.ts).
//
// bb's typography flows through CSS custom properties (see docs/references.md):
//   --font-sans      the whole interface (`body { font-family: var(--font-sans) }`)
//   --font-mono      code, diffs, file paths, `.font-mono`
//   --font-terminal  the integrated terminal (xterm), read on terminal mount
//   --text-*         Tailwind text-size tokens bb overrides for its dense desktop copy
// The active theme sets these in `:root, .light` / `.dark` from a <style> that
// is the last stylesheet in <head>. This plugin layers a second <style> on top
// and wins with `:root { … !important }`, so palettes keep working.

export interface TypographySettings {
  /** Interface font family (`--font-sans`). Empty keeps the theme font. */
  uiFont?: string;
  /** Code font family (`--font-mono`). Empty keeps the theme font. */
  codeFont?: string;
  /** Terminal font family (`--font-terminal`). Empty keeps the theme font. */
  terminalFont?: string;
  /** Interface base text size in px (bb desktop default: 13). Empty keeps the theme. */
  uiSize?: string | number;
  /** Code text size in px (bb default: 12 in viewers, 13 in chat). Empty keeps the theme. */
  codeSize?: string | number;
}

export const SETTING_KEYS = [
  "uiFont",
  "codeFont",
  "terminalFont",
  "uiSize",
  "codeSize",
] as const satisfies ReadonlyArray<keyof TypographySettings>;

export const SIZE_LIMITS = { min: 8, max: 32 } as const;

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

/**
 * Turn a setting value into a CSS font-family list, or null when empty or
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

/** Setting validation: empty is allowed (keeps the theme), otherwise it must be a usable family. */
export function isValidFamily(input: string): boolean {
  return input.trim() === "" || familyList(input, "sans-serif") !== null;
}

/** Parse a px size setting; null when empty, NaN when not a number. */
export function parseSize(input: string | number | undefined): number | null {
  if (input === undefined) return null;
  const text = String(input).trim();
  if (text === "") return null;
  return Number(text);
}

export function isValidSize(input: string | number): boolean {
  const size = parseSize(input);
  if (size === null) return true;
  return Number.isFinite(size) && size >= SIZE_LIMITS.min && size <= SIZE_LIMITS.max;
}

/** Keep only this plugin's keys from the untyped `useSettings()` record. */
export function pickSettings(values: Record<string, unknown>): TypographySettings {
  const settings: TypographySettings = {};
  for (const key of SETTING_KEYS) {
    const value = values[key];
    if (typeof value === "string" || typeof value === "number") settings[key] = String(value);
  }
  return settings;
}

function toPx(raw: string | undefined, rootPx: number): number | null {
  if (!raw) return null;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  if (raw.endsWith("rem")) return value * rootPx;
  if (raw.endsWith("px")) return value;
  return null;
}

const round = (value: number) => Number(value.toFixed(5));

/**
 * Build the stylesheet for a set of settings.
 *
 * `tokens` holds the theme's own values for THEME_TOKENS (read from
 * `getComputedStyle(document.documentElement)` while this plugin's style is
 * empty, so the plugin never scales its own output). `rootPx` is the root
 * font size, needed to compare rem tokens with px settings. Returns "" when
 * nothing is set.
 */
export function buildTypographyCss(
  settings: TypographySettings,
  tokens: Record<string, string> = {},
  rootPx = 16,
): string {
  const root: string[] = [];
  const rules: string[] = [];

  const uiFamily = familyList(settings.uiFont, "sans-serif");
  if (uiFamily) root.push(`--font-sans:${uiFamily}`);

  const codeFamily = familyList(settings.codeFont, "monospace");
  if (codeFamily) root.push(`--font-mono:${codeFamily}`);

  const terminalFamily = familyList(settings.terminalFont, "monospace");
  if (terminalFamily) root.push(`--font-terminal:${terminalFamily}`);

  // Interface size: scale every text token by the same ratio so headings,
  // labels and chrome keep their proportions relative to the body size.
  const uiSize = parseSize(settings.uiSize);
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
  const codeSize = parseSize(settings.codeSize);
  if (codeSize !== null && isValidSize(codeSize)) {
    rules.push(`code,pre,kbd,samp,.font-mono{font-size:${codeSize}px!important}`);
    rules.push(`[style*="--diffs-font-size"]{--diffs-font-size:${codeSize}px!important}`);
  }

  if (root.length > 0) rules.unshift(`:root{${root.map((item) => `${item}!important`).join(";")}}`);
  return rules.join("\n");
}
