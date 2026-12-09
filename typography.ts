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
// and wins with `:root { … !important }`, so palettes keep working. Interface
// areas (sidebar, header, chat, composer, panel) get their own font by
// re-declaring `--font-sans` and `font-family` on that area's container.

export interface Typography {
  /** Interface font family (`--font-sans`), the base for every area. Empty keeps the theme font. */
  uiFont: string;
  /** Per-area interface fonts; empty inherits `uiFont`. */
  sidebarFont: string;
  headerFont: string;
  chatFont: string;
  composerFont: string;
  panelFont: string;
  /** Per-area base text sizes in px; null inherits `uiSize`. */
  sidebarSize: number | null;
  headerSize: number | null;
  chatSize: number | null;
  composerSize: number | null;
  panelSize: number | null;
  /** Code font family (`--font-mono`). Empty keeps the theme font. */
  codeFont: string;
  /** Terminal font family (`--font-terminal`). Empty keeps the theme font. */
  terminalFont: string;
  /** Interface base text size in px (bb desktop default: 13). Null keeps the theme. */
  uiSize: number | null;
  /** Code text size in px (bb default: 12 in viewers, 13 in chat). Null keeps the theme. */
  codeSize: number | null;
}

export const FONT_KEYS = [
  "uiFont",
  "sidebarFont",
  "headerFont",
  "chatFont",
  "composerFont",
  "panelFont",
  "codeFont",
  "terminalFont",
] as const;
export const SIZE_KEYS = ["uiSize", "sidebarSize", "headerSize", "chatSize", "composerSize", "panelSize", "codeSize"] as const;
export type FontKey = (typeof FONT_KEYS)[number];
export type SizeKey = (typeof SIZE_KEYS)[number];
export type TypographyKey = FontKey | SizeKey;
/** Every key, in the order the CLI prints them. */
export const TYPOGRAPHY_KEYS: readonly TypographyKey[] = [
  "uiFont",
  "uiSize",
  "sidebarFont",
  "sidebarSize",
  "headerFont",
  "headerSize",
  "chatFont",
  "chatSize",
  "composerFont",
  "composerSize",
  "panelFont",
  "panelSize",
  "codeFont",
  "codeSize",
  "terminalFont",
];

export const EMPTY_TYPOGRAPHY: Typography = {
  uiFont: "",
  sidebarFont: "",
  headerFont: "",
  chatFont: "",
  composerFont: "",
  panelFont: "",
  codeFont: "",
  terminalFont: "",
  uiSize: null,
  sidebarSize: null,
  headerSize: null,
  chatSize: null,
  composerSize: null,
  panelSize: null,
  codeSize: null,
};

/**
 * bb's plugin id for a package name: drop the npm scope and a `bb-plugin-`
 * prefix, lowercase, non-alphanumerics to `-`, trim. The frontend needs it
 * at registration time (the rail icon is `<pluginId>/<glyph>`), so it reads
 * package.json's name instead of waiting for the `experimental_usePluginId` hook.
 */
export function pluginIdFromPackageName(packageName: string): string {
  const id = packageName
    .replace(/^@[^/]+\//, "")
    .replace(/^bb-plugin-/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (id === "") throw new Error(`No plugin id in package name "${packageName}"`);
  return id;
}

/** A local development copy (see scripts/dev-name.mjs) runs beside the published plugin. */
export function isDevPluginId(pluginId: string): boolean {
  return pluginId.endsWith("-dev");
}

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

/** Sidebar row heights are rem-based layout tokens that must follow the sidebar's text size. */
export const SIDEBAR_ROW_TOKENS = ["--bb-sidebar-row-height", "--bb-sidebar-row-height-coarse"] as const;

/** Every token the frontend reads from the live theme before building CSS. */
export const THEME_TOKENS: readonly string[] = [
  ...TEXT_TOKENS,
  ...TEXT_TOKENS.map((token) => `${token}--line-height`),
  ...SIDEBAR_ROW_TOKENS,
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

// ---------------------------------------------------------------------------
// Regions: bb's layout areas, and the interface areas that take their own font.
// ---------------------------------------------------------------------------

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

/** The interface regions a font can be set for on their own. */
export type InterfaceRegion = "sidebar" | "header" | "chat" | "composer" | "panel";
export const INTERFACE_REGIONS: readonly InterfaceRegion[] = ["sidebar", "header", "chat", "composer", "panel"];

export const REGION_FONT_KEYS: Record<InterfaceRegion, FontKey> = {
  sidebar: "sidebarFont",
  header: "headerFont",
  chat: "chatFont",
  composer: "composerFont",
  panel: "panelFont",
};

export const REGION_SIZE_KEYS: Record<InterfaceRegion, SizeKey> = {
  sidebar: "sidebarSize",
  header: "headerSize",
  chat: "chatSize",
  composer: "composerSize",
  panel: "panelSize",
};

/** Attribute the Preview puts on its samples so they get the same rules as the real areas. */
export const REGION_ATTRIBUTE = "data-tiger-typography-region";

/**
 * Where each interface region lives in bb's DOM (checked against bb 0.50.1;
 * see docs/references.md). Each list ends with the Preview's own marker.
 * Code (`.font-mono`, `--diffs-font-family`) and terminals (`--font-terminal`)
 * set their own families, so an area font never reaches them.
 */
export const REGION_SELECTORS: Record<InterfaceRegion, string> = {
  sidebar: `[data-sidebar="panel"], [${REGION_ATTRIBUTE}="sidebar"]`,
  header: `header.\\@container\\/page-header, [data-thread-header-rows], [${REGION_ATTRIBUTE}="header"]`,
  chat: `[data-timeline-row-list="top-level"], [${REGION_ATTRIBUTE}="chat"]`,
  composer: `[data-promptbox-shell], form[data-promptbox], [${REGION_ATTRIBUTE}="composer"]`,
  panel: `aside[data-surface-tone="sidebar"], [${REGION_ATTRIBUTE}="panel"]`,
};

const round = (value: number) => Number(value.toFixed(5));

/**
 * The text-size declarations for one scale against the theme's tokens: every
 * `--text-*` token, and the px/rem line heights that go with them (unitless
 * ones already follow the font size). Returns [] when the scale is 1.
 */
function scaledTextTokens(scale: number, tokens: Record<string, string>, rootPx: number): string[] {
  if (scale === 1) return [];
  const declarations: string[] = [];
  for (const token of TEXT_TOKENS) {
    const value = tokens[token];
    if (value) declarations.push(`${token}:calc(${value} * ${scale})`);
    const lineHeight = tokens[`${token}--line-height`];
    if (lineHeight && toPx(lineHeight, rootPx) !== null) {
      declarations.push(`${token}--line-height:calc(${lineHeight} * ${scale})`);
    }
  }
  return declarations;
}

/** A size setting as a ratio of the theme's base text size, or null when either is unknown. */
function scaleFor(size: number | null, tokens: Record<string, string>, rootPx: number): number | null {
  const basePx = toPx(tokens[BASE_TEXT_TOKEN], rootPx);
  if (size === null || !isValidSize(size) || !basePx) return null;
  return round(size / basePx);
}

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
  const uiScale = scaleFor(settings.uiSize, tokens, rootPx);
  if (uiScale !== null) {
    root.push(...scaledTextTokens(uiScale, tokens, rootPx));
    // On phones bb sizes inputs and the composer with --text-base; iOS zooms
    // into any focused field under 16px, so never shrink below 1rem there.
    const base = tokens["--text-base"];
    if (uiScale < 1 && base) {
      rules.push(`@media ${COARSE_QUERY}{:root{--text-base:max(1rem, calc(${base} * ${uiScale}))!important}}`);
    }
  }

  // An area's font and size: re-declare the tokens on the area's container
  // (descendants inherit custom properties, so every text-* utility inside
  // follows), plus the family itself for text that only inherits. An area
  // size is absolute, against the theme's base, so it wins over uiSize there.
  for (const region of INTERFACE_REGIONS) {
    const selector = REGION_SELECTORS[region];
    const declarations: string[] = [];
    const family = familyList(settings[REGION_FONT_KEYS[region]], "sans-serif");
    if (family) declarations.push(`--font-sans:${family}`, `font-family:${family}`);
    const scale = scaleFor(settings[REGION_SIZE_KEYS[region]], tokens, rootPx);
    if (scale !== null) {
      declarations.push(...scaledTextTokens(scale, tokens, rootPx));
      if (region === "sidebar") {
        // Rows are sized by rem tokens, not by text; keep them proportional.
        for (const token of SIDEBAR_ROW_TOKENS) {
          if (tokens[token]) declarations.push(`${token}:calc(${tokens[token]} * ${scale})`);
        }
      }
    }
    if (declarations.length === 0) continue;
    rules.push(`${selector}{${declarations.map((item) => `${item}!important`).join(";")}}`);
    const base = tokens["--text-base"];
    if (scale !== null && scale < 1 && base) {
      rules.push(`@media ${COARSE_QUERY}{${selector}{--text-base:max(1rem, calc(${base} * ${scale}))!important}}`);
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
// Roles and targets: what the editor lets the user change, and where it lands.
// ---------------------------------------------------------------------------

export type RoleId = "ui" | "code" | "terminal";
export type TargetId = "all" | InterfaceRegion;

/** One thing a font can be chosen for: a whole role, or one interface area. */
export interface Target {
  id: TargetId;
  /** Short name for chips and the map caption. */
  title: string;
  /** The picker's label. */
  label: string;
  fontKey: FontKey;
  /** The size this target owns, or null when bb sets the size (terminal). */
  sizeKey: SizeKey | null;
  /** Layout regions highlighted on the app map. */
  regions: readonly Region[];
  /** What this target reaches, in one sentence. */
  note: string;
}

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
  /** Areas that can take their own font; the first is the whole role. */
  targets: readonly Target[];
}

export const INTERFACE_TARGETS: readonly Target[] = [
  {
    id: "all",
    title: "Whole interface",
    label: "Interface font",
    fontKey: "uiFont",
    sizeKey: "uiSize",
    regions: ["sidebar", "header", "chat", "composer", "panel"],
    note: "The base for every area, and the only font menus, dialogs and settings use.",
  },
  {
    id: "sidebar",
    title: "Sidebar",
    label: "Sidebar font",
    fontKey: "sidebarFont",
    sizeKey: "sidebarSize",
    regions: ["sidebar"],
    note: "The thread list, sections, navigation and the sidebar footer.",
  },
  {
    id: "header",
    title: "Thread header",
    label: "Thread header font",
    fontKey: "headerFont",
    sizeKey: "headerSize",
    regions: ["header"],
    note: "The title bar above a thread or page, and plugin rows under it.",
  },
  {
    id: "chat",
    title: "Chat",
    label: "Chat font",
    fontKey: "chatFont",
    sizeKey: "chatSize",
    regions: ["chat"],
    note: "Messages, tool rows and markdown in the thread. Code keeps the code font.",
  },
  {
    id: "composer",
    title: "Composer",
    label: "Composer font",
    fontKey: "composerFont",
    sizeKey: "composerSize",
    regions: ["composer"],
    note: "The prompt box and its controls, on threads and the new-thread screen.",
  },
  {
    id: "panel",
    title: "Panel",
    label: "Panel font",
    fontKey: "panelFont",
    sizeKey: "panelSize",
    regions: ["panel"],
    note: "The right panel: tabs, file preview chrome and plugin tabs. Code and terminals keep their fonts.",
  },
];

export const ROLES: readonly Role[] = [
  {
    id: "ui",
    title: "Interface",
    fontKey: "uiFont",
    sizeKey: "uiSize",
    token: "--font-sans",
    generic: "sans-serif",
    preferMonospace: false,
    summary: "Everything that is not code. Set one font and size for all of it, or pick an area on the map to give it its own.",
    affects: ["Sidebar and navigation", "Thread header and menus", "Chat messages", "Composer", "Settings and dialogs"],
    regions: ["sidebar", "header", "chat", "composer", "panel"],
    sizeNote: "Base text size for the whole interface. bb's desktop default is 13 px; every other text size scales with it.",
    specimen: "Sphinx of black quartz, judge my vow. 0123456789",
    targets: INTERFACE_TARGETS,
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
    targets: [
      {
        id: "all",
        title: "Code",
        label: "Code font",
        fontKey: "codeFont",
        sizeKey: "codeSize",
        regions: ["chat-code", "panel-code"],
        note: "Inline code and code blocks in chat, file previews, diffs and file paths.",
      },
    ],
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
    targets: [
      {
        id: "all",
        title: "Terminal",
        label: "Terminal font",
        fontKey: "terminalFont",
        sizeKey: null,
        regions: ["panel-terminal"],
        note: "Every integrated terminal tab.",
      },
    ],
  },
];

export function roleById(id: RoleId): Role {
  const role = ROLES.find((candidate) => candidate.id === id);
  if (role === undefined) throw new Error(`Unknown role ${id}`);
  return role;
}

/** Every font key a role owns: the role's own plus one per area. */
export function roleFontKeys(role: Role): FontKey[] {
  return role.targets.map((target) => target.fontKey);
}

/** The family a target shows: its own, else the role's, else "" (the theme's). */
export function effectiveFamily(settings: Typography, role: Role, target: Target): string {
  return settings[target.fontKey] || settings[role.fontKey];
}

/** The size a target shows: its own, else the role's, else null (the theme's). */
export function effectiveSize(settings: Typography, role: Role, target: Target): number | null {
  const own = target.sizeKey === null ? null : settings[target.sizeKey];
  if (own !== null) return own;
  return role.sizeKey === null ? null : settings[role.sizeKey];
}

/** Interface areas with a font or size of their own. */
export function customizedRegions(settings: Typography): InterfaceRegion[] {
  return INTERFACE_REGIONS.filter(
    (region) => settings[REGION_FONT_KEYS[region]] !== "" || settings[REGION_SIZE_KEYS[region]] !== null,
  );
}
