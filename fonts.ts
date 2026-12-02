// Tiger Typography — font choices for the picker.
//
// Three sources, in the order the list shows them: fonts installed on this
// device (Chromium's Local Font Access API, after a user gesture), a curated
// list of common families per role, and portable CSS generic families. Any
// typed name is accepted too. Availability is measured with a canvas so the
// picker can say whether a suggestion is actually installed here.
//
// Pure helpers (buildOptions, matchesQuery, fontAccessState, …) are tested in
// fonts.test.ts; the canvas and Local Font Access calls degrade to "unknown"
// where the browser lacks them (jsdom included).

import type { RoleId } from "./typography";

export const GENERIC_OPTIONS: Record<"sans-serif" | "monospace", readonly string[]> = {
  "sans-serif": ["system-ui", "ui-sans-serif", "sans-serif"],
  monospace: ["ui-monospace", "monospace"],
};

const CODE_SUGGESTIONS = [
  "Menlo",
  "Monaco",
  "JetBrains Mono",
  "Fira Code",
  "Cascadia Code",
  "IBM Plex Mono",
  "Source Code Pro",
  "Berkeley Mono",
  "Geist Mono",
  "Iosevka",
  "Hack",
  "Consolas",
  "Ubuntu Mono",
] as const;

/** Web fonts bb ships and loads itself (apps/app/src/app.css imports @fontsource-variable/inter). */
export const BUNDLED_FAMILIES: readonly string[] = ["Inter Variable"];

/** Why a generic family is worth picking; shown under the option. */
export const GENERIC_NOTES: Record<string, string> = {
  "system-ui": "The operating system's interface font (San Francisco on macOS, Segoe UI on Windows)",
  "ui-sans-serif": "The operating system's sans-serif font",
  "sans-serif": "The browser's default sans-serif font",
  "ui-monospace": "The operating system's monospace font (SF Mono on macOS, Cascadia on Windows)",
  monospace: "The browser's default monospace font",
};

// Apple's San Francisco faces are reachable only through system-ui /
// ui-monospace, never by name, so they are not suggested here.
export const SUGGESTED_FAMILIES: Record<RoleId, readonly string[]> = {
  ui: [
    "Inter Variable",
    "Inter",
    "Helvetica Neue",
    "Geist",
    "IBM Plex Sans",
    "Source Sans 3",
    "Roboto",
    "Segoe UI",
    "Ubuntu",
    "Avenir Next",
    "Atkinson Hyperlegible",
  ],
  code: CODE_SUGGESTIONS,
  terminal: [
    "MesloLGS NF",
    "JetBrainsMono Nerd Font Mono",
    "FiraCode Nerd Font Mono",
    "Hack Nerd Font Mono",
    ...CODE_SUGGESTIONS,
  ],
};

export type Availability = "installed" | "bundled" | "missing" | "unknown";

export interface FontOption {
  family: string;
  kind: "theme" | "installed" | "suggested" | "generic" | "manual";
  availability: Availability;
  monospace: boolean | null;
}

export function matchesQuery(family: string, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  return needle === "" || family.toLocaleLowerCase().includes(needle);
}

function sameFamily(left: string, right: string): boolean {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

export interface BuildOptionsInput {
  query: string;
  /** Families from Local Font Access, or null before a scan. */
  installed: readonly string[] | null;
  suggested: readonly string[];
  generic: readonly string[];
  preferMonospace: boolean;
  availability?: (family: string) => Availability;
  monospace?: (family: string) => boolean | null;
  /** Most installed families listed at once. */
  limit?: number;
}

/**
 * The picker's option list for a query. Order: the theme default (only
 * without a query), installed fonts (monospace first for code roles),
 * suggestions not already installed, generic families, and finally a
 * "use what you typed" entry when nothing matches the query exactly.
 */
export function buildOptions(input: BuildOptionsInput): FontOption[] {
  const availability = input.availability ?? (() => "unknown" as const);
  const monospace = input.monospace ?? (() => null);
  const limit = input.limit ?? 40;
  const query = input.query.trim();
  const options: FontOption[] = [];

  if (query === "") options.push({ family: "", kind: "theme", availability: "unknown", monospace: null });

  const installed = (input.installed ?? [])
    .filter((family) => matchesQuery(family, query))
    .map((family) => ({ family, kind: "installed" as const, availability: "installed" as const, monospace: monospace(family) }));
  if (input.preferMonospace) {
    installed.sort((a, b) => Number(b.monospace === true) - Number(a.monospace === true) || a.family.localeCompare(b.family));
  }
  options.push(...installed.slice(0, limit));

  for (const family of input.suggested) {
    if (!matchesQuery(family, query)) continue;
    if (installed.some((option) => sameFamily(option.family, family))) continue;
    options.push({ family, kind: "suggested", availability: availability(family), monospace: input.preferMonospace ? true : null });
  }

  for (const family of input.generic) {
    if (!matchesQuery(family, query)) continue;
    options.push({ family, kind: "generic", availability: "unknown", monospace: null });
  }

  if (query !== "" && !options.some((option) => sameFamily(option.family, query))) {
    options.push({ family: query, kind: "manual", availability: availability(query), monospace: monospace(query) });
  }
  return options;
}

// ---------------------------------------------------------------------------
// Availability, measured with a canvas: a family that changes the width of a
// sample compared with the bare generic fallback is installed.
// ---------------------------------------------------------------------------

const SAMPLE = "mmmmmmmmmmlli1Il|WwQq@#";
const availabilityCache = new Map<string, Availability>();
const monospaceCache = new Map<string, boolean | null>();
let context: CanvasRenderingContext2D | null | undefined;

function canvasContext(): CanvasRenderingContext2D | null {
  if (context !== undefined) return context;
  try {
    context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  } catch {
    context = null;
  }
  return context ?? null;
}

function measure(font: string, text: string): number | null {
  const ctx = canvasContext();
  if (ctx === null) return null;
  ctx.font = `48px ${font}`;
  const width = ctx.measureText(text).width;
  return Number.isFinite(width) && width > 0 ? width : null;
}

export function isBundledFamily(family: string): boolean {
  return BUNDLED_FAMILIES.some((bundled) => sameFamily(bundled, family));
}

export function detectAvailability(family: string): Availability {
  const name = family.trim();
  if (name === "" || name.includes(",")) return "unknown";
  if (isBundledFamily(name)) return "bundled";
  const cached = availabilityCache.get(name);
  if (cached !== undefined) return cached;
  const probe = `"${name.replace(/"/g, "")}"`;
  const withMono = measure(`${probe}, monospace`, SAMPLE);
  const mono = measure("monospace", SAMPLE);
  const withSerif = measure(`${probe}, serif`, SAMPLE);
  const serif = measure("serif", SAMPLE);
  const result: Availability =
    withMono === null || mono === null || withSerif === null || serif === null
      ? "unknown"
      : withMono !== mono || withSerif !== serif
        ? "installed"
        : "missing";
  availabilityCache.set(name, result);
  return result;
}

/** True when every glyph has the same advance; null when it cannot be measured. */
export function detectMonospace(family: string): boolean | null {
  const name = family.trim();
  if (name === "") return null;
  const cached = monospaceCache.get(name);
  if (cached !== undefined) return cached;
  const probe = `"${name.replace(/"/g, "")}"`;
  const narrow = measure(probe, "iiiiiiiiii");
  const wide = measure(probe, "mmmmmmmmmm");
  const result = narrow === null || wide === null ? null : Math.abs(narrow - wide) < 0.5;
  monospaceCache.set(name, result);
  return result;
}

/** Test hook: forget measured results. */
export function resetFontMeasurements(): void {
  availabilityCache.clear();
  monospaceCache.clear();
  context = undefined;
}

// ---------------------------------------------------------------------------
// Installed fonts: Chromium's Local Font Access API. Desktop bb (Electron)
// grants it; browsers ask once; Safari and Firefox do not implement it.
// ---------------------------------------------------------------------------

export type FontAccessState = "available" | "unsupported" | "insecure" | "denied" | "blocked" | "failed";

interface LocalFontData {
  family: string;
}

interface FontAccessEnvironment {
  isSecureContext: boolean;
  queryLocalFonts?: unknown;
}

declare global {
  interface Window {
    queryLocalFonts?: () => Promise<LocalFontData[]>;
  }
}

export function fontAccessState(target: FontAccessEnvironment | null = typeof window === "undefined" ? null : window): FontAccessState {
  if (target === null) return "unsupported";
  if (!target.isSecureContext) return "insecure";
  return typeof target.queryLocalFonts === "function" ? "available" : "unsupported";
}

export function classifyFontAccessError(error: unknown): FontAccessState {
  if (error instanceof DOMException && error.name === "NotAllowedError") return "denied";
  if (error instanceof DOMException && error.name === "SecurityError") return "blocked";
  return "failed";
}

/** Distinct family names, sorted, from the device's installed fonts. */
export async function queryInstalledFamilies(): Promise<string[]> {
  if (typeof window === "undefined" || typeof window.queryLocalFonts !== "function") {
    throw new Error("Local font discovery is not available in this client.");
  }
  const fonts = await window.queryLocalFonts();
  return dedupeFamilies(fonts.map((font) => font.family));
}

export function dedupeFamilies(families: readonly string[]): string[] {
  const seen = new Map<string, string>();
  for (const family of families) {
    const name = family.trim();
    if (name === "") continue;
    const key = name.toLocaleLowerCase();
    if (!seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export interface FontCatalog {
  families: string[];
  scannedAt: number;
}

/** The catalog is per device, so it lives in this browser's localStorage. */
export function loadCatalog(key: string): FontCatalog | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<FontCatalog>;
    if (!Array.isArray(parsed.families)) return null;
    return { families: dedupeFamilies(parsed.families.filter((f): f is string => typeof f === "string")), scannedAt: Number(parsed.scannedAt) || 0 };
  } catch {
    return null;
  }
}

export function saveCatalog(key: string, families: readonly string[]): FontCatalog {
  const catalog: FontCatalog = { families: dedupeFamilies(families), scannedAt: Date.now() };
  try {
    window.localStorage.setItem(key, JSON.stringify(catalog));
  } catch {
    // Private mode or full storage: keep the catalog for this session only.
  }
  return catalog;
}

export function clearCatalog(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}
