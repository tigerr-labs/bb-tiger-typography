// Tiger Typography — frontend entry.
//
// Two registrations:
// - `experimental_appOverlay` mounts TypographyStyles once per app window. It
//   renders nothing; it reads the plugin settings with `useSettings()` and
//   keeps one <style> in <head> whose rules override bb's typography tokens.
//   An overlay is used instead of a content script because content scripts
//   have no React context, so they cannot read settings (see docs/references.md).
// - `settingsSection` adds a Preview under the settings form, drawn with bb's
//   own Markdown and source renderers, so a change is visible before leaving
//   the page.
import { useEffect, useMemo, useRef } from "react";
import {
  Markdown,
  definePluginApp,
  experimental_SourceCode as SourceCode,
  experimental_usePluginId,
  useSettings,
} from "@get-bb/plugin-sdk/app";
import {
  COARSE_QUERY,
  THEME_TOKENS,
  buildTypographyCss,
  pickSettings,
  type TypographySettings,
} from "./typography";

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
  const { values, isLoading } = useSettings();
  const styleRef = useRef<HTMLStyleElement | null>(null);

  // While settings load, reuse the last applied values so a new window does
  // not flash the theme typography first. Keyed by plugin id so a copy of
  // this plugin under another package name keeps its own cache.
  const cacheKey = `${pluginId}:typography`;
  const settingsJson = isLoading ? readCache(cacheKey) : JSON.stringify(pickSettings(values ?? {}));
  const settings = useMemo<TypographySettings | null>(() => {
    if (settingsJson === null) return null;
    try {
      return JSON.parse(settingsJson) as TypographySettings;
    } catch {
      return null;
    }
  }, [settingsJson]);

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

  useEffect(() => {
    const style = styleRef.current;
    if (style === null || settings === null) return;
    if (!isLoading && settingsJson !== null) writeCache(cacheKey, settingsJson);

    const apply = () => {
      const { tokens, rootPx } = readThemeTokens(style);
      style.textContent = buildTypographyCss(settings, tokens, rootPx);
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
  }, [settings, settingsJson, isLoading, cacheKey]);

  return null;
}

const MARKDOWN_SAMPLE = `### Sphinx of black quartz, judge my vow

Pack my box with five dozen **liquor jugs**. The quick brown fox jumps over the lazy dog; *waltz, bad nymph,* for quick jigs vex. Call \`buildTypographyCss()\` with **\`inline code\`** too.

- Numerals 0123456789 and punctuation (a) [b] {c} "d" 'e'
- Ambiguous shapes: Il1| O0o rn m

\`\`\`ts
const ratio = width / height; // => != === <= >= ->
\`\`\`
`;

const CODE_SAMPLE = `export function scale(tokens: Record<string, string>, factor = 1.1) {
  // ligatures: => != !== <= >= -> |> :: ...
  const ambiguous = ["Il1|", "O0o", "{[()]}"];
  return Object.entries(tokens).map(([name, value]) => \`\${name}: calc(\${value} * \${factor})\`);
}
`;

function Sample({ label, description, children }: { label: string; description: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm text-foreground">{label}</p>
        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

function Preview() {
  return (
    <div className="space-y-4 rounded-md border border-border bg-surface-recessed/70 p-3">
      <Sample label="Chat message" description="Interface font and size; inline code and code blocks use the code font and size.">
        <div className="rounded-md border border-border bg-background px-3 py-2">
          <Markdown content={MARKDOWN_SAMPLE} />
        </div>
      </Sample>
      <Sample label="Source viewer" description="Code font and size as used in file previews and diffs.">
        <div className="overflow-hidden rounded-md border border-border">
          <SourceCode content={CODE_SAMPLE} path="sample.ts" />
        </div>
      </Sample>
      <p className="text-xs text-muted-foreground">
        Terminals pick up the terminal font when they open. Fonts must be installed on the device that shows bb.
      </p>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.experimental_appOverlay({ id: "styles", component: TypographyStyles });
  app.slots.settingsSection({
    id: "preview",
    title: "Preview",
    description: "Samples update after each saved change.",
    component: Preview,
  });
});
