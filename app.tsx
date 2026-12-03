// Tiger Typography — frontend entry.
//
// Three registrations:
// - `experimental_appOverlay` mounts TypographyStyles once per app window. It
//   renders nothing; it loads the saved Typography over RPC, follows writes
//   through the realtime signal, and keeps one <style> in <head> whose rules
//   override bb's typography tokens with `draft ?? saved` from store.ts, so an
//   edit on the Typography page previews everywhere in this window before it
//   is saved.
// - `navPanel` "typography": the Typography page behind the plugin's icon in
//   the left navigation (components/typography-page.tsx: editor + preview).
// - `settingsSection` "overview": the plugin's settings page shows the current
//   values and a button to that page.
import { useCallback, useEffect, useRef } from "react";
import {
  definePluginApp,
  experimental_usePluginId,
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import { name as packageName } from "./package.json";
import type { rpcContract } from "./server";
import { TypographyOverview } from "./components/typography-overview";
import { TypographyPage } from "./components/typography-page";
import { getTypographySnapshot, setSavedTypography, useTypographySnapshot } from "./store";
import {
  COARSE_QUERY,
  PANEL_PATH,
  THEME_TOKENS,
  TYPOGRAPHY_CHANNEL,
  buildTypographyCss,
  isDevPluginId,
  normalizeTypography,
  pluginIdFromPackageName,
} from "./typography";

/** This plugin's id, as bb derives it from package.json; a dev checkout has its own. */
const PLUGIN_ID = pluginIdFromPackageName(packageName);

/** bb's own theme <style>; its content changes when the palette changes. */
const APP_THEME_STYLE_ID = "bb-app-theme";

function readCache(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeCache(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: the style still applies for this window.
  }
}

/** Theme token values as the theme defines them, read while our style is empty. */
function readThemeTokens(style: HTMLStyleElement): { tokens: Record<string, string>; rootPx: number } {
  style.textContent = "";
  const computed = getComputedStyle(document.documentElement);
  const tokens: Record<string, string> = {};
  for (const token of THEME_TOKENS) tokens[token] = computed.getPropertyValue(token).trim();
  return { tokens, rootPx: Number.parseFloat(computed.fontSize) || 16 };
}

function TypographyStyles() {
  const pluginId = experimental_usePluginId();
  const rpc = useRpc<typeof rpcContract>();
  const connection = useRealtimeConnectionState();
  const { saved, draft } = useTypographySnapshot();
  const cacheKey = `${pluginId}:typography`;
  const styleRef = useRef<HTMLStyleElement | null>(null);

  // Seed from the last values this window applied so a new window does not
  // flash the theme typography while the server answers.
  useEffect(() => {
    if (getTypographySnapshot().saved !== null) return;
    const cached = readCache(cacheKey);
    if (cached === null) return;
    try {
      setSavedTypography(normalizeTypography(JSON.parse(cached)));
    } catch {
      // Ignore a corrupt cache; the RPC result replaces it.
    }
  }, [cacheKey]);

  const refetch = useCallback(() => {
    rpc.call("typography_get").then(
      (value) => setSavedTypography(normalizeTypography(value)),
      () => {
        // Keep the cached or current values; the next signal or reconnect retries.
      },
    );
  }, [rpc]);
  useEffect(refetch, [refetch]);

  // Signals are not replayed, so reconcile after every reconnect (not the first connection).
  const wasConnected = useRef(false);
  useEffect(() => {
    if (connection !== "connected") return;
    if (wasConnected.current) refetch();
    wasConnected.current = true;
  }, [connection, refetch]);
  useRealtime(TYPOGRAPHY_CHANNEL, (payload) => setSavedTypography(normalizeTypography(payload)));

  useEffect(() => {
    if (saved !== null) writeCache(cacheKey, JSON.stringify(saved));
  }, [saved, cacheKey]);

  useEffect(() => {
    const style = document.createElement("style");
    style.dataset.bbPlugin = pluginId;
    document.head.append(style);
    styleRef.current = style;
    return () => {
      style.remove();
      styleRef.current = null;
    };
  }, [pluginId]);

  const effective = draft ?? saved;
  useEffect(() => {
    const style = styleRef.current;
    if (style === null || effective === null) return;

    const apply = () => {
      const { tokens, rootPx } = readThemeTokens(style);
      style.textContent = buildTypographyCss(effective, tokens, rootPx);
    };
    apply();

    // Re-read the theme tokens when they can change underneath us: the
    // viewport crosses bb's coarse-pointer breakpoint, or the user picks
    // another palette (bb rewrites the text of its theme <style>).
    const media = typeof matchMedia === "function" ? matchMedia(COARSE_QUERY) : null;
    media?.addEventListener("change", apply);
    const themeStyle = document.getElementById(APP_THEME_STYLE_ID);
    let observer: MutationObserver | null = null;
    if (themeStyle !== null) {
      observer = new MutationObserver(apply);
      observer.observe(themeStyle, { childList: true, characterData: true, subtree: true });
    }
    return () => {
      media?.removeEventListener("change", apply);
      observer?.disconnect();
    };
  }, [effective]);

  return null;
}

export default definePluginApp((app) => {
  app.slots.experimental_appOverlay({ id: "styles", component: TypographyStyles });
  app.slots.navPanel({
    id: "typography",
    title: isDevPluginId(PLUGIN_ID) ? "Typography (dev)" : "Typography",
    // The plugin's own glyph, declared in package.json under
    // bb.branding.experimental_icons and namespaced by the plugin id; a
    // built-in name such as "TextWrap" works too.
    icon: `${PLUGIN_ID}/type`,
    path: PANEL_PATH,
    component: TypographyPage,
  });
  app.slots.settingsSection({
    id: "overview",
    title: "Typography",
    description: "Fonts and sizes are edited on the Typography page in the sidebar.",
    component: TypographyOverview,
  });
});
