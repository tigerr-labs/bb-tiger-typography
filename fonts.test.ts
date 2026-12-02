import { describe, expect, it } from "vitest";
import {
  BUNDLED_FAMILIES,
  GENERIC_NOTES,
  GENERIC_OPTIONS,
  SUGGESTED_FAMILIES,
  buildOptions,
  classifyFontAccessError,
  dedupeFamilies,
  detectAvailability,
  detectMonospace,
  fontAccessState,
  matchesQuery,
} from "./fonts";

describe("matchesQuery", () => {
  it("is a case-insensitive substring match and accepts an empty query", () => {
    expect(matchesQuery("JetBrains Mono", "brains")).toBe(true);
    expect(matchesQuery("JetBrains Mono", "  ")).toBe(true);
    expect(matchesQuery("JetBrains Mono", "fira")).toBe(false);
  });
});

describe("buildOptions", () => {
  const base = {
    query: "",
    installed: ["Menlo", "Inter", "Fira Code"],
    suggested: ["Fira Code", "JetBrains Mono"],
    generic: ["ui-monospace", "monospace"],
    preferMonospace: true,
    monospace: (family: string) => family !== "Inter",
    availability: (family: string) => (family === "JetBrains Mono" ? ("missing" as const) : ("unknown" as const)),
  };

  it("lists the theme default, installed fonts (monospace first), new suggestions, then generic families", () => {
    const options = buildOptions(base);
    expect(options.map((option) => `${option.kind}:${option.family}`)).toEqual([
      "theme:",
      "installed:Fira Code",
      "installed:Menlo",
      "installed:Inter",
      "suggested:JetBrains Mono",
      "generic:ui-monospace",
      "generic:monospace",
    ]);
    expect(options.find((option) => option.family === "JetBrains Mono")?.availability).toBe("missing");
  });

  it("filters by the query and offers the typed name when nothing matches it exactly", () => {
    expect(buildOptions({ ...base, query: "mono" }).map((option) => option.family)).toEqual([
      "JetBrains Mono",
      "ui-monospace",
      "monospace",
      "mono",
    ]);
    expect(buildOptions({ ...base, query: "mono" }).at(-1)?.kind).toBe("manual");
    // An exact match (any case) needs no manual entry, and the theme row hides while typing.
    expect(buildOptions({ ...base, query: "menlo" }).map((option) => `${option.kind}:${option.family}`)).toEqual(["installed:Menlo"]);
  });

  it("works before any scan and caps the installed list", () => {
    const many = Array.from({ length: 50 }, (_, index) => `Font ${String(index).padStart(2, "0")}`);
    expect(buildOptions({ ...base, installed: null }).map((option) => option.kind)).toEqual(["theme", "suggested", "suggested", "generic", "generic"]);
    expect(buildOptions({ ...base, installed: many, preferMonospace: false, limit: 10 }).filter((option) => option.kind === "installed")).toHaveLength(10);
  });
});

describe("curated lists", () => {
  it("offer generic families per role and keep suggestions free of duplicates", () => {
    expect(GENERIC_OPTIONS["sans-serif"]).toContain("system-ui");
    expect(GENERIC_OPTIONS.monospace).toContain("monospace");
    for (const families of Object.values(SUGGESTED_FAMILIES)) {
      expect(new Set(families.map((f) => f.toLowerCase())).size).toBe(families.length);
    }
    expect(dedupeFamilies(["Menlo", " menlo", "", "Inter"])).toEqual(["Inter", "Menlo"]);
  });
});

describe("measurement without a canvas", () => {
  it("reports unknown instead of guessing, except for fonts bb bundles", () => {
    expect(detectAvailability("Inter")).toBe("unknown");
    expect(detectAvailability("")).toBe("unknown");
    expect(detectMonospace("Inter")).toBeNull();
    expect(detectAvailability("inter variable")).toBe("bundled");
    expect(BUNDLED_FAMILIES).toEqual(["Inter Variable"]);
  });
});

describe("suggestions", () => {
  it("lead with bb's bundled font, skip Apple-only names, and explain every generic family", () => {
    expect(SUGGESTED_FAMILIES.ui[0]).toBe("Inter Variable");
    for (const families of Object.values(SUGGESTED_FAMILIES)) {
      expect(families).not.toContain("SF Pro Text");
      expect(families).not.toContain("SF Mono");
    }
    for (const families of Object.values(GENERIC_OPTIONS)) {
      for (const family of families) expect(GENERIC_NOTES[family]).toBeTruthy();
    }
  });
});

describe("Local Font Access state", () => {
  it("classifies the environment and errors", () => {
    expect(fontAccessState(null)).toBe("unsupported");
    expect(fontAccessState({ isSecureContext: false })).toBe("insecure");
    expect(fontAccessState({ isSecureContext: true })).toBe("unsupported");
    expect(fontAccessState({ isSecureContext: true, queryLocalFonts: () => Promise.resolve([]) })).toBe("available");
    expect(classifyFontAccessError(new DOMException("no", "NotAllowedError"))).toBe("denied");
    expect(classifyFontAccessError(new DOMException("no", "SecurityError"))).toBe("blocked");
    expect(classifyFontAccessError(new Error("boom"))).toBe("failed");
  });
});
