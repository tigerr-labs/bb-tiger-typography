// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";

const app = await loadPluginApp(() => import("./app"));
const styles = app.appOverlays[0];
const preview = app.settingsSections[0];
if (!styles || !preview) throw new Error("registrations missing");

const PLUGIN_ID = "tiger-typography";
const styleElement = () => document.head.querySelector<HTMLStyleElement>(`style[data-bb-plugin="${PLUGIN_ID}"]`);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("registration", () => {
  it("registers the style overlay and the preview section under stable ids", () => {
    expect(styles.id).toBe("styles");
    expect(preview.id).toBe("preview");
    expect(preview.title).toBe("Preview");
  });
});

describe("TypographyStyles", () => {
  it("writes the settings as one <style> in <head> and removes it on unmount", () => {
    const slot = renderSlot(styles, {}, {
      pluginId: PLUGIN_ID,
      settings: { uiFont: "Inter Display", codeFont: "Berkeley Mono", terminalFont: "", uiSize: "", codeSize: "12" },
    });
    const style = styleElement();
    expect(style).not.toBeNull();
    expect(style!.textContent).toContain('--font-sans:"Inter Display", sans-serif!important');
    expect(style!.textContent).toContain('--font-mono:"Berkeley Mono", monospace!important');
    expect(style!.textContent).not.toContain("--font-terminal");
    expect(style!.textContent).toContain("code,pre,kbd,samp,.font-mono{font-size:12px!important}");
    // The last applied values are cached per plugin id for the next window.
    expect(window.localStorage.getItem(`${PLUGIN_ID}:typography`)).toContain("Inter Display");

    slot.lifecycle.unmount();
    expect(styleElement()).toBeNull();
  });

  it("leaves an empty <style> when every setting keeps the theme", () => {
    const slot = renderSlot(styles, {}, { pluginId: PLUGIN_ID, settings: { uiFont: "", codeFont: "" } });
    expect(styleElement()!.textContent).toBe("");
    slot.lifecycle.unmount();
  });
});
