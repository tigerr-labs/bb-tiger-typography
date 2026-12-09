// @vitest-environment jsdom
import { cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadPluginApp, renderSlot, type RenderedSlot } from "@get-bb/plugin-sdk/testing/app";
import { resetTypographyStore } from "./store";
import { EMPTY_TYPOGRAPHY, TYPOGRAPHY_CHANNEL } from "./typography";

const app = await loadPluginApp(() => import("./app"));
const overlay = app.appOverlays[0];
const panel = app.navPanels[0];
const overview = app.settingsSections.find((section) => section.id === "overview");
if (!overlay || !panel || !overview) throw new Error("registrations missing");

const PLUGIN_ID = "tiger-typography";
const SAVED = { ...EMPTY_TYPOGRAPHY, uiFont: "Inter Display", codeSize: 12 };
const styleElement = () => document.head.querySelector<HTMLStyleElement>(`style[data-bb-plugin="${PLUGIN_ID}"]`);
const styleText = () => styleElement()?.textContent ?? "";

function mount(registration: Parameters<typeof renderSlot>[0], saved = SAVED): RenderedSlot {
  return renderSlot(registration, {}, {
    pluginId: PLUGIN_ID,
    rpc: {
      typography_get: () => saved,
      typography_set: (input: unknown) => input,
    },
  });
}

/** The Typography page, rendered at its route root. */
function mountPage(saved = SAVED): RenderedSlot {
  return renderSlot(panel, { subPath: "" }, {
    pluginId: PLUGIN_ID,
    rpc: {
      typography_get: () => saved,
      typography_set: (input: unknown) => input,
    },
  });
}

// jsdom gaps: Radix Slider measures with ResizeObserver, the picker scrolls
// options into view, the canvas has no 2d context (availability reports
// "unknown"), and isSecureContext is undefined.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });

beforeEach(() => {
  resetTypographyStore();
  window.localStorage.clear();
});
afterEach(cleanup);

describe("registration", () => {
  it("registers the style overlay, the Typography page, and the settings overview under stable ids", () => {
    expect(overlay.id).toBe("styles");
    expect(panel).toMatchObject({ id: "typography", title: "Typography", path: "typography", icon: "tiger-typography/type" });
    expect(overview.title).toBe("Typography");
  });
});

describe("TypographyStyles overlay", () => {
  it("loads the saved values over rpc, writes one <style>, caches them, and removes the style on unmount", async () => {
    const slot = mount(overlay);
    await waitFor(() => expect(styleText()).toContain('--font-sans:"Inter Display", sans-serif!important'));
    expect(styleText()).toContain("code,pre,kbd,samp,.font-mono{font-size:12px!important}");
    expect(slot.inspection.rpcCalls.map((call) => call.method)).toEqual(["typography_get"]);
    expect(window.localStorage.getItem(`${PLUGIN_ID}:typography`)).toContain("Inter Display");

    slot.lifecycle.unmount();
    expect(styleElement()).toBeNull();
  });

  it("follows writes from other windows through the realtime signal", async () => {
    const slot = mount(overlay);
    await waitFor(() => expect(styleText()).toContain("Inter Display"));
    await slot.behavior.emitRealtime(TYPOGRAPHY_CHANNEL, { ...EMPTY_TYPOGRAPHY, codeFont: "Geist Mono" });
    await waitFor(() => expect(styleText()).toContain('--font-mono:"Geist Mono", monospace!important'));
    expect(styleText()).not.toContain("Inter Display");
    slot.lifecycle.unmount();
  });

  it("starts from the per-window cache before the server answers", async () => {
    window.localStorage.setItem(`${PLUGIN_ID}:typography`, JSON.stringify({ ...EMPTY_TYPOGRAPHY, terminalFont: "MesloLGS NF" }));
    const slot = renderSlot(overlay, {}, { pluginId: PLUGIN_ID, rpc: { typography_get: () => new Promise(() => {}) } });
    await waitFor(() => expect(styleText()).toContain('--font-terminal:"MesloLGS NF", monospace!important'));
    slot.lifecycle.unmount();
  });
});

describe("Typography page", () => {
  it("shows the editor and the preview, with what each role affects and customized roles marked", async () => {
    const slot = mountPage();
    expect(slot.getByRole("heading", { name: "Fonts and sizes" })).toBeTruthy();
    expect(slot.getByRole("heading", { name: "Preview" })).toBeTruthy();
    await slot.findByText("All changes saved");
    const tabs = slot.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Interface", "Code", "Terminal"]);
    // Interface has a font and Code a size in SAVED; Terminal is untouched.
    expect(tabs.map((tab) => within(tab).queryByLabelText("customized") !== null)).toEqual([true, true, false]);
    expect(slot.getByText("Sidebar and navigation")).toBeTruthy();
    const map = slot.getByRole("radiogroup", { name: /highlighted areas use the whole interface font/i });
    expect(within(map).getByRole("radio", { name: "Sidebar (affected)" })).toBeTruthy();
    expect(within(map).getByLabelText("Terminal")).toBeTruthy();
    expect(slot.getByRole("radiogroup", { name: "Interface areas" })).toBeTruthy();
    slot.lifecycle.unmount();
  });

  it("previews a picked font in the window at once, then saves it over rpc", async () => {
    const styles = mount(overlay);
    await waitFor(() => expect(styleText()).toContain("Inter Display"));
    const slot = mountPage();
    await slot.findByText("All changes saved");

    const input = slot.getByRole("combobox", { name: "Interface font" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Geist" } });
    const option = await slot.findByRole("option", { name: /^Geist/ });
    expect(option.textContent).toContain("Geist");
    fireEvent.keyDown(input, { key: "Enter" });

    // The draft is applied app-wide before saving.
    await waitFor(() => expect(styleText()).toContain('--font-sans:"Geist", sans-serif!important'));
    expect(slot.getByText("Unsaved changes preview in this window")).toBeTruthy();

    fireEvent.click(slot.getByRole("button", { name: "Save" }));
    await slot.findByText("Saved");
    const setCall = slot.inspection.rpcCalls.find((call) => call.method === "typography_set");
    expect(setCall?.input).toEqual({ ...SAVED, uiFont: "Geist" });
    expect(styleText()).toContain("Geist");

    slot.lifecycle.unmount();
    styles.lifecycle.unmount();
  });

  it("discards a draft and reverts the window, and clears the draft on unmount", async () => {
    const styles = mount(overlay);
    await waitFor(() => expect(styleText()).toContain("Inter Display"));
    const slot = mountPage();
    await slot.findByText("All changes saved");

    // Radix tabs activate on mouse down, not click.
    fireEvent.mouseDown(slot.getByRole("tab", { name: /Code/ }), { button: 0 });
    const input = await slot.findByRole("combobox", { name: "Code font" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Berkeley Mono" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(styleText()).toContain("Berkeley Mono"));

    fireEvent.click(slot.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(styleText()).not.toContain("Berkeley Mono"));
    expect(slot.getByText("Changes discarded")).toBeTruthy();

    fireEvent.change(input, { target: { value: "Fira Code" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(styleText()).toContain("Fira Code"));
    slot.lifecycle.unmount();
    await waitFor(() => expect(styleText()).not.toContain("Fira Code"));
    expect(slot.inspection.rpcCalls.map((call) => call.method)).not.toContain("typography_set");
    styles.lifecycle.unmount();
  });

  it("targets one interface area from the map, inherits the interface font, and writes the area rule", async () => {
    const styles = mount(overlay);
    await waitFor(() => expect(styleText()).toContain("Inter Display"));
    const slot = mountPage();
    await slot.findByText("All changes saved");

    // Pick the sidebar on the map; the picker, note and specimen follow.
    const map = slot.getByRole("radiogroup", { name: /map of the bb window/i });
    fireEvent.click(within(map).getByRole("radio", { name: "Sidebar (affected)" }));
    const input = slot.getByRole("combobox", { name: "Sidebar font" });
    expect((input as HTMLInputElement).placeholder).toBe("Interface font");
    expect(slot.getByText("Interface font · Inter Display")).toBeTruthy();
    expect(within(map).getByRole("radio", { name: "Sidebar (affected)" }).getAttribute("aria-checked")).toBe("true");
    expect(within(map).getByRole("radio", { name: "Chat" }).getAttribute("aria-checked")).toBe("false");

    // The area has its own size control, inheriting the interface size; a
    // value marks the area on the map and the chip.
    const sizeInput = slot.getByLabelText("Sidebar text size", { selector: "input" }) as HTMLInputElement;
    expect(slot.getByText(/^Interface size/)).toBeTruthy();
    fireEvent.change(sizeInput, { target: { value: "12" } });
    fireEvent.blur(sizeInput);
    expect(slot.getAllByText("12 px").length).toBeGreaterThan(0);
    expect(within(map).getByRole("radio", { name: "Sidebar (affected), customized" })).toBeTruthy();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Geist" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(styleText()).toContain('[data-sidebar="panel"]'));
    expect(styleText()).toContain('--font-sans:"Geist", sans-serif!important;font-family:"Geist", sans-serif!important');
    expect(styleText()).toContain(':root{--font-sans:"Inter Display", sans-serif!important}');
    // The chip row and the map both mark the area as having its own font.
    expect(within(slot.getByRole("radiogroup", { name: "Interface areas" })).getByRole("radio", { name: /Sidebar/ }).textContent).toContain("Geist");
    expect(within(map).getByRole("radio", { name: "Sidebar (affected), customized" })).toBeTruthy();

    fireEvent.click(slot.getByRole("button", { name: "Save" }));
    await slot.findByText("Saved");
    expect(slot.inspection.rpcCalls.find((call) => call.method === "typography_set")?.input).toEqual({ ...SAVED, sidebarFont: "Geist", sidebarSize: 12 });
    slot.lifecycle.unmount();
    styles.lifecycle.unmount();
  });

  it("explains when installed fonts cannot be listed", async () => {
    const slot = mountPage();
    await slot.findByText(/cannot list installed fonts/i);
    expect(slot.queryByRole("button", { name: /installed fonts/i })).toBeNull();
    slot.lifecycle.unmount();
  });
});

describe("settings overview", () => {
  it("lists the saved values per role and opens the Typography page", async () => {
    const slot = mount(overview);
    await slot.findByText("Inter Display");
    expect(slot.getAllByRole("term").map((term) => term.textContent)).toEqual(["Interface", "Code", "Terminal"]);
    expect(slot.getByText("· 12 px")).toBeTruthy();
    expect(slot.getAllByText("Theme default")).toHaveLength(2);

    fireEvent.click(slot.getByRole("button", { name: "Open Typography" }));
    expect(slot.inspection.navigateCalls).toEqual([{ method: "toPluginPanel", path: "typography", options: undefined }]);
    slot.lifecycle.unmount();
  });
});
