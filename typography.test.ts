import { describe, expect, it } from "vitest";
import {
  buildTypographyCss,
  familyList,
  isValidFamily,
  isValidSize,
  parseSize,
  pickSettings,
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

describe("setting validation", () => {
  it("accepts empty values as 'keep the theme'", () => {
    expect(isValidFamily("")).toBe(true);
    expect(isValidSize("")).toBe(true);
    expect(parseSize("  ")).toBeNull();
  });
  it("bounds sizes to 8..32 px", () => {
    expect(isValidSize("13")).toBe(true);
    expect(isValidSize(32)).toBe(true);
    expect(isValidSize("7.9")).toBe(false);
    expect(isValidSize("33")).toBe(false);
    expect(isValidSize("big")).toBe(false);
  });
  it("picks only this plugin's keys from the settings record", () => {
    expect(pickSettings({ uiFont: "Inter", codeSize: 12, other: "x", uiSize: true })).toEqual({
      uiFont: "Inter",
      codeSize: "12",
    });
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

  it("is empty when nothing is set", () => {
    expect(buildTypographyCss({})).toBe("");
    expect(buildTypographyCss({ uiFont: "", codeSize: "" }, THEME)).toBe("");
  });

  it("overrides the font tokens on :root with !important", () => {
    const css = buildTypographyCss({ uiFont: "Inter Display", codeFont: "Berkeley Mono", terminalFont: "MesloLGS NF" });
    expect(css).toBe(
      ':root{--font-sans:"Inter Display", sans-serif!important;--font-mono:"Berkeley Mono", monospace!important;--font-terminal:"MesloLGS NF", monospace!important}',
    );
  });

  it("scales every text token from the theme's base size", () => {
    // 13px → 14.3px is a 1.1 ratio against --text-sm = 0.8125rem at 16px root.
    const css = buildTypographyCss({ uiSize: "14.3" }, THEME, 16);
    expect(css).toContain("--text-sm:calc(0.8125rem * 1.1)!important");
    expect(css).toContain("--text-base:calc(0.9375rem * 1.1)!important");
    expect(css).toContain("--text-base--line-height:calc(1.375rem * 1.1)!important");
    // Unitless line heights already follow the font size.
    expect(css).not.toContain("--text-xs--line-height");
    // Growing text never needs the iOS 16px guard.
    expect(css).not.toContain("@media");
  });

  it("keeps phone inputs at 16px when shrinking text", () => {
    const css = buildTypographyCss({ uiSize: "11" }, THEME, 16);
    expect(css).toContain("@media (max-width: 767px) and (pointer: coarse){:root{--text-base:max(1rem, calc(0.9375rem * 0.84615))!important}}");
  });

  it("leaves sizes alone when the theme base token is unknown or the size is invalid", () => {
    expect(buildTypographyCss({ uiSize: "14" })).toBe("");
    expect(buildTypographyCss({ uiSize: "99" }, THEME)).toBe("");
  });

  it("sizes code in chat and in the source and diff viewers", () => {
    const css = buildTypographyCss({ codeSize: "12.5" });
    expect(css).toBe(
      'code,pre,kbd,samp,.font-mono{font-size:12.5px!important}\n[style*="--diffs-font-size"]{--diffs-font-size:12.5px!important}',
    );
  });
});
