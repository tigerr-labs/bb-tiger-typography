import { describe, expect, it } from "vitest";
import {
  EMPTY_TYPOGRAPHY,
  ROLES,
  buildTypographyCss,
  familyList,
  isEmptyTypography,
  isValidFamily,
  isValidSize,
  normalizeTypography,
  parseSize,
  typographyEquals,
} from "./typography";

describe("familyList", () => {
  it("quotes a single name and adds the generic fallback", () => {
    expect(familyList("JetBrains Mono", "monospace")).toBe('"JetBrains Mono", monospace');
    expect(familyList(" Inter Display ", "sans-serif")).toBe('"Inter Display", sans-serif');
  });
  it("passes generic families and complete lists through", () => {
    expect(familyList("ui-monospace", "monospace")).toBe("ui-monospace");
    expect(familyList('"Berkeley Mono", Menlo, monospace', "monospace")).toBe('"Berkeley Mono", Menlo, monospace');
  });
  it("rejects empty and unsafe values", () => {
    expect(familyList("", "monospace")).toBeNull();
    expect(familyList(undefined, "monospace")).toBeNull();
    expect(familyList("x}body{color:red", "monospace")).toBeNull();
    expect(familyList("a".repeat(301), "monospace")).toBeNull();
  });
});

describe("validation", () => {
  it("accepts empty values as 'keep the theme'", () => {
    expect(isValidFamily("")).toBe(true);
    expect(isValidSize("")).toBe(true);
    expect(isValidSize(null)).toBe(true);
    expect(parseSize("  ")).toBeNull();
  });
  it("bounds sizes to 8..32 px", () => {
    expect(isValidSize("13")).toBe(true);
    expect(isValidSize(32)).toBe(true);
    expect(isValidSize("7.9")).toBe(false);
    expect(isValidSize("33")).toBe(false);
    expect(isValidSize("big")).toBe(false);
  });
});

describe("normalizeTypography", () => {
  it("fills every key and coerces numeric strings", () => {
    expect(normalizeTypography({ uiFont: " Inter ", codeSize: "12.5", other: "x" })).toEqual({
      ...EMPTY_TYPOGRAPHY,
      uiFont: "Inter",
      codeSize: 12.5,
    });
  });
  it("drops unsafe families and out-of-range sizes", () => {
    expect(normalizeTypography({ uiFont: "x}body{", uiSize: 99, codeSize: "nope", terminalFont: 3 })).toEqual(EMPTY_TYPOGRAPHY);
    expect(normalizeTypography(null)).toEqual(EMPTY_TYPOGRAPHY);
    expect(normalizeTypography("junk")).toEqual(EMPTY_TYPOGRAPHY);
  });
  it("compares by value", () => {
    const a = normalizeTypography({ uiFont: "Geist", uiSize: 14 });
    expect(typographyEquals(a, { ...EMPTY_TYPOGRAPHY, uiFont: "Geist", uiSize: 14 })).toBe(true);
    expect(typographyEquals(a, EMPTY_TYPOGRAPHY)).toBe(false);
    expect(isEmptyTypography(EMPTY_TYPOGRAPHY)).toBe(true);
  });
});

describe("ROLES", () => {
  it("covers every font key once and names where each applies", () => {
    expect(ROLES.map((role) => role.fontKey)).toEqual(["uiFont", "codeFont", "terminalFont"]);
    expect(ROLES.map((role) => role.sizeKey)).toEqual(["uiSize", "codeSize", null]);
    for (const role of ROLES) {
      expect(role.affects.length).toBeGreaterThan(0);
      expect(role.regions.length).toBeGreaterThan(0);
    }
  });
});

describe("buildTypographyCss", () => {
  const THEME = {
    "--text-2xs": "0.625rem",
    "--text-2xs--line-height": "0.875rem",
    "--text-xs": ".75rem",
    "--text-xs--line-height": "calc(1 / .75)",
    "--text-sm": "0.8125rem",
    "--text-base": "0.9375rem",
    "--text-base--line-height": "1.375rem",
  };
  const t = (patch: Partial<typeof EMPTY_TYPOGRAPHY>) => ({ ...EMPTY_TYPOGRAPHY, ...patch });

  it("is empty when nothing is set", () => {
    expect(buildTypographyCss(EMPTY_TYPOGRAPHY)).toBe("");
    expect(buildTypographyCss(EMPTY_TYPOGRAPHY, THEME)).toBe("");
  });

  it("overrides the font tokens on :root with !important, including the diff viewer's", () => {
    const css = buildTypographyCss(t({ uiFont: "Inter Display", codeFont: "Berkeley Mono", terminalFont: "MesloLGS NF" }));
    expect(css).toBe(
      ':root{--font-sans:"Inter Display", sans-serif!important;--font-mono:"Berkeley Mono", monospace!important;--diffs-font-family:"Berkeley Mono", monospace!important;--font-terminal:"MesloLGS NF", monospace!important}',
    );
  });

  it("scales every text token from the theme's base size", () => {
    // 13px → 14.3px is a 1.1 ratio against --text-sm = 0.8125rem at 16px root.
    const css = buildTypographyCss(t({ uiSize: 14.3 }), THEME, 16);
    expect(css).toContain("--text-sm:calc(0.8125rem * 1.1)!important");
    expect(css).toContain("--text-base:calc(0.9375rem * 1.1)!important");
    expect(css).toContain("--text-base--line-height:calc(1.375rem * 1.1)!important");
    expect(css).not.toContain("--text-xs--line-height");
    expect(css).not.toContain("@media");
  });

  it("keeps phone inputs at 16px when shrinking text", () => {
    const css = buildTypographyCss(t({ uiSize: 11 }), THEME, 16);
    expect(css).toContain("@media (max-width: 767px) and (pointer: coarse){:root{--text-base:max(1rem, calc(0.9375rem * 0.84615))!important}}");
  });

  it("leaves sizes alone when the theme base token is unknown or the size is invalid", () => {
    expect(buildTypographyCss(t({ uiSize: 14 }))).toBe("");
    expect(buildTypographyCss(t({ uiSize: 99 }), THEME)).toBe("");
  });

  it("sizes code in chat and in the source and diff viewers", () => {
    const css = buildTypographyCss(t({ codeSize: 12.5 }));
    expect(css).toBe(
      'code,pre,kbd,samp,.font-mono{font-size:12.5px!important}\n[style*="--diffs-font-size"]{--diffs-font-size:12.5px!important}',
    );
  });
});
