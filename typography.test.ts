import { describe, expect, it } from "vitest";
import {
  EMPTY_TYPOGRAPHY,
  FONT_KEYS,
  INTERFACE_REGIONS,
  INTERFACE_TARGETS,
  REGION_FONT_KEYS,
  REGION_SELECTORS,
  REGION_SIZE_KEYS,
  ROLES,
  TYPOGRAPHY_KEYS,
  buildTypographyCss,
  customizedRegions,
  effectiveFamily,
  effectiveSize,
  isDevPluginId,
  pluginIdFromPackageName,
  roleFontKeys,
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

describe("pluginIdFromPackageName", () => {
  it("derives the id the way bb does", () => {
    expect(pluginIdFromPackageName("bb-plugin-tiger-typography")).toBe("tiger-typography");
    expect(pluginIdFromPackageName("@acme/bb-plugin-Notes_v2")).toBe("notes-v2");
    expect(pluginIdFromPackageName("bb-plugin-tiger-typography-dev")).toBe("tiger-typography-dev");
    expect(() => pluginIdFromPackageName("bb-plugin-")).toThrow(/No plugin id/);
  });
  it("recognizes a local development copy", () => {
    expect(isDevPluginId("tiger-typography-dev")).toBe(true);
    expect(isDevPluginId("tiger-typography")).toBe(false);
  });
});

describe("ROLES and targets", () => {
  it("covers every font key once across roles and areas, and names where each applies", () => {
    expect(ROLES.map((role) => role.fontKey)).toEqual(["uiFont", "codeFont", "terminalFont"]);
    expect(ROLES.map((role) => role.sizeKey)).toEqual(["uiSize", "codeSize", null]);
    expect(ROLES.flatMap(roleFontKeys).sort()).toEqual([...FONT_KEYS].sort());
    expect(TYPOGRAPHY_KEYS).toHaveLength(FONT_KEYS.length + 7);
    for (const role of ROLES) {
      expect(role.affects.length).toBeGreaterThan(0);
      expect(role.regions.length).toBeGreaterThan(0);
      expect(role.targets[0]?.id).toBe("all");
      expect(role.targets[0]?.fontKey).toBe(role.fontKey);
    }
  });
  it("breaks the interface into one target per area, each with a selector", () => {
    expect(INTERFACE_TARGETS.map((target) => target.id)).toEqual(["all", ...INTERFACE_REGIONS]);
    for (const region of INTERFACE_REGIONS) {
      expect(REGION_SELECTORS[region]).toContain(`[data-tiger-typography-region="${region}"]`);
      expect(INTERFACE_TARGETS.find((target) => target.id === region)?.fontKey).toBe(REGION_FONT_KEYS[region]);
      expect(INTERFACE_TARGETS.find((target) => target.id === region)?.sizeKey).toBe(REGION_SIZE_KEYS[region]);
    }
    expect(ROLES.find((role) => role.id === "terminal")?.targets[0]?.sizeKey).toBeNull();
  });
  it("resolves an area to its own font, then the interface font", () => {
    const ui = ROLES[0]!;
    const sidebar = INTERFACE_TARGETS.find((target) => target.id === "sidebar")!;
    const settings = { ...EMPTY_TYPOGRAPHY, uiFont: "Inter", chatFont: "Geist" };
    expect(effectiveFamily(settings, ui, sidebar)).toBe("Inter");
    expect(effectiveFamily(settings, ui, INTERFACE_TARGETS.find((target) => target.id === "chat")!)).toBe("Geist");
    expect(customizedRegions(settings)).toEqual(["chat"]);
  });
  it("resolves an area's size to its own, then the interface size, and counts it as customized", () => {
    const ui = ROLES[0]!;
    const sidebar = INTERFACE_TARGETS.find((target) => target.id === "sidebar")!;
    const chat = INTERFACE_TARGETS.find((target) => target.id === "chat")!;
    const settings = { ...EMPTY_TYPOGRAPHY, uiSize: 14, sidebarSize: 12 };
    expect(effectiveSize(settings, ui, sidebar)).toBe(12);
    expect(effectiveSize(settings, ui, chat)).toBe(14);
    expect(effectiveSize(EMPTY_TYPOGRAPHY, ui, chat)).toBeNull();
    expect(customizedRegions(settings)).toEqual(["sidebar"]);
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

  it("gives an area its own size by re-declaring the text tokens on its container, absolute against the theme", () => {
    // uiSize 14.3 scales :root by 1.1; the sidebar at 11.7 px is 0.9 of the theme's 13 px, not of 14.3.
    const css = buildTypographyCss(t({ uiSize: 14.3, sidebarSize: 11.7, chatSize: 13 }), { ...THEME, "--bb-sidebar-row-height": "1.75rem", "--bb-sidebar-row-height-coarse": "2.5rem" }, 16);
    const lines = css.split("\n");
    expect(lines[0]).toContain("--text-sm:calc(0.8125rem * 1.1)!important");
    const sidebar = lines.find((line) => line.startsWith(REGION_SELECTORS.sidebar))!;
    expect(sidebar).toContain("--text-sm:calc(0.8125rem * 0.9)!important");
    expect(sidebar).toContain("--text-base--line-height:calc(1.375rem * 0.9)!important");
    expect(sidebar).toContain("--bb-sidebar-row-height:calc(1.75rem * 0.9)!important");
    expect(sidebar).toContain("--bb-sidebar-row-height-coarse:calc(2.5rem * 0.9)!important");
    expect(sidebar).not.toContain("font-family");
    // Shrinking an area keeps its inputs at 16px on phones.
    expect(css).toContain(`@media (max-width: 767px) and (pointer: coarse){${REGION_SELECTORS.sidebar}{--text-base:max(1rem, calc(0.9375rem * 0.9))!important}}`);
    // A size equal to the theme's base writes nothing for that area.
    expect(css).not.toContain(REGION_SELECTORS.chat);
  });

  it("combines an area's font and size in one rule", () => {
    const css = buildTypographyCss(t({ composerFont: "Geist", composerSize: 15.6 }), THEME, 16);
    expect(css).toBe(
      `${REGION_SELECTORS.composer}{--font-sans:"Geist", sans-serif!important;font-family:"Geist", sans-serif!important;--text-2xs:calc(0.625rem * 1.2)!important;--text-2xs--line-height:calc(0.875rem * 1.2)!important;--text-xs:calc(.75rem * 1.2)!important;--text-sm:calc(0.8125rem * 1.2)!important;--text-base:calc(0.9375rem * 1.2)!important;--text-base--line-height:calc(1.375rem * 1.2)!important}`,
    );
  });

  it("gives an area its own font by re-declaring the token and the family on its container", () => {
    const css = buildTypographyCss(t({ uiFont: "Inter", sidebarFont: "Geist", composerFont: "system-ui" }));
    expect(css.split("\n")).toEqual([
      ':root{--font-sans:"Inter", sans-serif!important}',
      `${REGION_SELECTORS.sidebar}{--font-sans:"Geist", sans-serif!important;font-family:"Geist", sans-serif!important}`,
      `${REGION_SELECTORS.composer}{--font-sans:system-ui!important;font-family:system-ui!important}`,
    ]);
    expect(REGION_SELECTORS.sidebar).toContain('[data-sidebar="panel"]');
    expect(REGION_SELECTORS.chat).toContain('[data-timeline-row-list="top-level"]');
  });

  it("sizes code in chat and in the source and diff viewers", () => {
    const css = buildTypographyCss(t({ codeSize: 12.5 }));
    expect(css).toBe(
      'code,pre,kbd,samp,.font-mono{font-size:12.5px!important}\n[style*="--diffs-font-size"]{--diffs-font-size:12.5px!important}',
    );
  });
});
