import { afterEach, describe, expect, it } from "vitest";
import { createFakePluginHost } from "@get-bb/plugin-sdk/testing";
import plugin, { FAMILY_MESSAGE, SIZE_MESSAGE } from "./server";
import { EMPTY_TYPOGRAPHY, TYPOGRAPHY_CHANNEL } from "./typography";

type Host = ReturnType<typeof createFakePluginHost>;
let host: Host | null = null;

async function load(): Promise<Host> {
  host = createFakePluginHost({ pluginId: "tiger-typography" });
  await plugin(host.bb);
  return host;
}

afterEach(async () => {
  await host?.harness.lifecycle.dispose();
  host = null;
});

describe("rpc", () => {
  it("starts with the theme typography", async () => {
    const { harness } = await load();
    await expect(harness.behavior.callRpc("typography_get", null)).resolves.toEqual(EMPTY_TYPOGRAPHY);
  });

  it("stores valid values, returns them normalized, and signals every window", async () => {
    const { harness } = await load();
    const stored = await harness.behavior.callRpc("typography_set", {
      ...EMPTY_TYPOGRAPHY,
      uiFont: " Inter Display ",
      sidebarFont: "Geist",
      sidebarSize: 12,
      codeFont: '"Berkeley Mono", Menlo, monospace',
      uiSize: 14,
    });
    expect(stored).toEqual({ ...EMPTY_TYPOGRAPHY, uiFont: "Inter Display", sidebarFont: "Geist", sidebarSize: 12, codeFont: '"Berkeley Mono", Menlo, monospace', uiSize: 14 });
    await expect(harness.behavior.callRpc("typography_get", null)).resolves.toEqual(stored);
    expect(harness.inspection.realtimeSignals.map((signal) => signal.channel)).toEqual([TYPOGRAPHY_CHANNEL]);
    expect(harness.inspection.realtimeSignals[0]?.payload).toEqual(stored);
  });

  it("rejects families that could break out of the stylesheet and sizes out of range", async () => {
    const { harness } = await load();
    // The wire error is generic; the field messages travel in `issues`, which the editor shows.
    await expect(harness.behavior.callRpc("typography_set", { ...EMPTY_TYPOGRAPHY, uiFont: "x}body{color:red" })).rejects.toMatchObject({
      message: expect.stringMatching(/validation/i),
      issues: expect.arrayContaining([expect.objectContaining({ message: FAMILY_MESSAGE })]),
    });
    await expect(harness.behavior.callRpc("typography_set", { ...EMPTY_TYPOGRAPHY, codeSize: 40 })).rejects.toMatchObject({
      issues: expect.arrayContaining([expect.objectContaining({ message: SIZE_MESSAGE })]),
    });
    await expect(harness.behavior.callRpc("typography_set", { ...EMPTY_TYPOGRAPHY, chatSize: 7 })).rejects.toMatchObject({
      issues: expect.arrayContaining([expect.objectContaining({ message: SIZE_MESSAGE })]),
    });
    await expect(harness.behavior.callRpc("typography_get", null)).resolves.toEqual(EMPTY_TYPOGRAPHY);
  });
});

describe("cli", () => {
  it("registers under the plugin id, so a dev checkout gets its own command", async () => {
    const { harness } = await load();
    expect(harness.inspection.registrations.cli).toMatchObject({ name: "tiger-typography" });
    expect((await harness.behavior.runCli([])).stdout).toContain("bb tiger-typography show");
  });

  it("shows, sets, unsets and resets", async () => {
    const { harness } = await load();
    const run = (argv: string[]) => harness.behavior.runCli(argv);

    expect((await run(["show"])).stdout).toMatch(/^Interface font\s+\(theme\)$/m);

    const set = await run(["set", "codeFont", "JetBrains", "Mono"]);
    expect(set.exitCode).toBe(0);
    expect(set.stdout).toMatch(/^Code font\s+JetBrains Mono$/m);

    const size = await run(["set", "uiSize", "14", "--json"]);
    expect(JSON.parse(size.stdout ?? "")).toMatchObject({ codeFont: "JetBrains Mono", uiSize: 14 });

    const area = await run(["set", "chatFont", "Atkinson Hyperlegible"]);
    expect(area.exitCode).toBe(0);
    expect(area.stdout).toMatch(/^Chat font\s+Atkinson Hyperlegible$/m);
    expect(area.stdout).toMatch(/^Sidebar font\s+\(theme\)$/m);

    const areaSize = await run(["set", "chatSize", "15"]);
    expect(areaSize.exitCode).toBe(0);
    expect(areaSize.stdout).toMatch(/^Chat size\s+15 px$/m);
    expect((await run(["set", "panelSize", "40"])).stderr).toBe(SIZE_MESSAGE);

    expect((await run(["set", "uiSize", "99"])).exitCode).toBe(1);
    expect((await run(["set", "uiFont", "x}body{"])).stderr).toBe(FAMILY_MESSAGE);
    expect((await run(["set", "nope", "x"])).stderr).toContain('Unknown key "nope"');

    const unset = await run(["unset", "codeFont", "--json"]);
    expect(JSON.parse(unset.stdout ?? "")).toMatchObject({ codeFont: "", uiSize: 14 });

    const reset = await run(["reset", "--json"]);
    expect(JSON.parse(reset.stdout ?? "")).toEqual(EMPTY_TYPOGRAPHY);
    expect((await run([])).stdout).toContain("Usage:");
  });
});
