import { afterEach, describe, expect, it } from "vitest";
import { createFakePluginHost } from "@get-bb/plugin-sdk/testing";
import plugin from "./server";

async function load() {
  const host = createFakePluginHost({ pluginId: "tiger-typography" });
  await plugin(host.bb);
  return host;
}

describe("settings", () => {
  let dispose: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await dispose?.();
    dispose = null;
  });

  it("accepts font names, family lists, sizes in range, and empty values", async () => {
    const { harness } = await load();
    dispose = () => harness.lifecycle.dispose();
    await expect(
      harness.behavior.setSettings({
        uiFont: "Inter Display",
        codeFont: '"Berkeley Mono", Menlo, monospace',
        terminalFont: "",
        uiSize: "14",
        codeSize: "",
      }),
    ).resolves.toBeUndefined();
  });

  it("rejects families that could break out of the stylesheet", async () => {
    const { harness } = await load();
    dispose = () => harness.lifecycle.dispose();
    await expect(harness.behavior.setSettings({ uiFont: "x}body{color:red" })).rejects.toThrow(/font name/i);
  });

  it("rejects sizes outside 8..32 px", async () => {
    const { harness } = await load();
    dispose = () => harness.lifecycle.dispose();
    await expect(harness.behavior.setSettings({ uiSize: "40" })).rejects.toThrow(/8 to 32/);
    await expect(harness.behavior.setSettings({ codeSize: "huge" })).rejects.toThrow(/8 to 32/);
  });
});
