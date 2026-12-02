# Typography plugin references

What was reviewed on 2026-11-26 to set this folder up, and where to look next.
Installed bb: **0.50.1**, plugin SDK **0.6.157** (repo tag `desktop-v0.50.1`).
Companion setup: `~/coding/bb-tiger-sidebar` (same scaffold, same conventions).

## Documentation

| Source | Where | Use it for |
| --- | --- | --- |
| `bb-plugin-authoring` skill | loads in any bb agent thread; `references/*.md` cover every surface | the API contract for this bb version |
| `bb-theme-authoring` skill + `bb-cli` skill `references/theming.md` | same place | every CSS token bb exposes, including the four font tokens |
| `bb guide customization` / `bb guide plugins` | CLI | `bb theme …`, server-backed settings, install, build, dev loop |
| bb source checkout | `~/coding/bb` (HEAD is ahead of 0.50.1; use `git show desktop-v0.50.1:<path>`) | how the app consumes the tokens, reference plugins, SDK types |
| SDK types | `node_modules/@get-bb/plugin-sdk/bundled-types/bb-plugin-sdk-app.d.ts` | exact signatures (`useSettings`, `experimental_appOverlay`, `PluginContentScriptContext`) |
| Plugin Guide | https://getbb.app/plugin-guide | the map of extension points (client-rendered; the skill references hold the same content) |

Skill references that matter here: `frontend-core-slots.md` (content scripts,
`experimental_appOverlay`, `settingsSection`), `frontend-hooks-and-ui.md`
(`useSettings`, `experimental_usePluginId`, shims, styling),
`frontend-components.md` (`Markdown`, `experimental_SourceCode`),
`backend-foundation.md` (`bb.settings.define`, `experimental_schema`),
`testing.md`, `quickstart.md` (manifest, `bb.themes`, branding SVG rules),
`distribution.md`.

## How bb's typography works today

Everything is CSS custom properties, defined in
`apps/app/src/components/ui/theme.css` and consumed app-wide:

| Token | Drives | Where it is read |
| --- | --- | --- |
| `--font-sans` | the whole interface (`body { font-family: var(--font-sans) }`, Tailwind `font-sans`) | CSS only |
| `--font-mono` | code blocks, inline code, diffs, file paths, `.font-mono` | CSS only |
| `--font-serif` | serif prose (rarely used) | CSS only |
| `--font-terminal` | the integrated terminal's xterm renderer | `ThreadTerminalView.tsx`: `getComputedStyle(documentElement)` on mount and whenever bb's theme epoch changes |
| `--text-2xs … --text-2xl` (+ `--text-*--line-height`) | Tailwind text sizes; bb pins desktop copy to 13px `text-sm` / 15px `text-base` and bumps them back up under `(max-width: 767px) and (pointer: coarse)` | CSS only |
| `--diffs-font-size: 12px`, `--diffs-line-height: 18px` | the source and diff viewers (`BbSourceCode.tsx`, `BbDiff.tsx`) set these **inline** on their wrapper; the 18px line height also feeds list virtualization | Pierre `@pierre/diffs` CSS (`font-family: var(--diffs-font-family)`) |

Defaults (desktop): `--font-sans: "Inter Variable", Inter, sans-serif` (Inter is
bundled), `--font-mono: ui-monospace, SFMono-Regular, Menlo, …`,
`--font-terminal: "JetBrainsMono Nerd Font Mono", "MesloLGS NF", …`.

The active palette is a `<style id="bb-app-theme">` that bb appends to
`<head>` as the **last** stylesheet (`apps/app/src/lib/themes/index.ts`) and
rewrites in place (`textContent`) when the palette changes. Theme CSS declares
tokens with normal specificity in `:root, .light` and `.dark`, so a plugin
wins with `:root { --token: value !important }` whatever the order. Watching
that element's text with a `MutationObserver` is how this plugin follows a
palette switch.

Nothing in bb's own settings sets fonts or text size: typography is a theme
concern (`bb theme` CSS), and the desktop app only has window-level zoom
(`apps/desktop/src/desktop-zoom.ts`, persisted `zoomFactor`). That gap is what
the community typography plugins fill.

## Extension points for typography

| Slot / API | Kind | What it owns | Used here |
| --- | --- | --- | --- |
| `bb.themes` (manifest) | static | palettes listed in Settings → Appearance and `bb theme list`; one CSS file can set fonts too, but it replaces the palette | no (fonts must layer on any palette) |
| `app.slots.experimental_appOverlay` | React, once per window | a no-props component with app-level hooks (`useSettings`, `experimental_usePluginId`); the pattern bb's own Git / Push notifications plugins use as an invisible host | **yes** — `TypographyStyles` owns the `<style>` |
| `app.contentScripts.register` | DOM, no React | `mount({ pluginId, generation, signal })`; may create `<style>` nodes but has no settings access, so settings need a bridge (Pinch Zoom's `SettingsBridge` overlay) | no |
| `bb.settings.define` + `useSettings()` | server + frontend | the declarative form on the plugin page, `bb plugin config`, live values in every window; `experimental_schema` (zod) validates on the server | **yes** — five string settings |
| `app.slots.settingsSection` | React | extra UI under the host-rendered form | **yes** — Preview with `Markdown` + `experimental_SourceCode` |
| `skills/<name>/SKILL.md` | agent | how an agent changes the settings for the user | **yes** |
| `bb.cli.register` | CLI | a `bb tiger-typography …` command; unnecessary while `bb plugin config` covers every setting | no |

Why an overlay and not a content script: the script context deliberately
carries no settings or route snapshot, and a `<style>` driven by settings
needs `useSettings()`. The overlay audit (`docs/api_to_audit.md`
"experimental_appOverlay") lists ~128 community plugins on the slot and notes
three bundled plugins use it exactly this way, as an invisible host.

Why a second `<style>` and not `bb.sdk.theme.set`: the SDK theme area is
read-and-activate only, and writing a theme file would tie the fonts to one
palette and fight the user's own `bb theme` choice.

## Reference setups, ranked for "modern and simple"

1. **`bb plugin new <name>`** (this folder's base). Pins the SDK to the
   running bb, vendors shadcn components under `components/ui/` with a `@/`
   alias, writes `components.json` pinned to the matching release tag. Its
   todo example (navPanel, RPC, CLI, kv) was replaced with the two
   registrations above.
2. **Typography** — https://github.com/n30g30/bb-plugin-typography (community
   store id `typography`, SDK 0.6.79, 399 lines). The closest model: ten
   string settings on the server, an `experimental_appOverlay` that reads
   `useSettings()`, empties its own `<style>`, reads the theme's `--text-*`
   and `--leading-*` tokens with `getComputedStyle`, then writes
   `:root{…!important}` plus a few element rules; a `settingsSection` Preview
   with `Markdown` and `experimental_SourceCode`; `node --test` tests on the
   pure `css.ts`. This folder copies its architecture and its guards (unsafe
   family characters, iOS 16px composer floor, `[style*="--diffs-font-size"]`
   for the viewers). Read `css.ts` for the follow-ups listed below: line
   height, bold weight, OpenType `font-feature-settings`, `--diffs-font-family`.
3. **Fonts** — https://github.com/gtramontina/bb-plugin-fonts (store id
   `fonts`, 203 installs, SDK 0.4.87). The richest: three roles (interface,
   code, serif) × family, size, weight, style, line height, letter spacing;
   a searchable local-font picker over Chromium's Local Font Access API;
   explicit Save/Discard with live specimens. State is **client-local**
   (`localStorage`, versioned, synced across windows with `storage` events),
   applied from a content script, so it is per browser profile and never
   reaches the server. Good for the picker and the `TypographyController`
   (measure theme defaults with hidden probe elements); too much to copy.
   Has a pinned GitHub Actions CI (`npm ci`, test, typecheck, `bb plugin
   build` with `bb-app` as a devDependency) worth borrowing.
4. **UI Scale** — https://github.com/m9tdev/bb-plugin-ui-scale (store id
   `ui-scale`, 53 installs). The smallest useful appearance plugin: a content
   script sets `document.documentElement.style.fontSize = "<percent>%"` from
   `localStorage` (bb sizes spacing in rem, so the whole layout scales), a
   `settingsSection` with a slider and presets, and an iOS
   `maximum-scale=1` viewport guard. Headless server. Per device by design.
5. **Pinch Zoom** — https://github.com/gsxdsm/bb-plugin-pinch-zoom (store id
   `pinch-zoom`, SDK 0.6.132). Combines all three surfaces: a content script
   for gestures, an `experimental_appOverlay` `SettingsBridge` that copies
   `useSettings()` into a module store for the script, and a
   `settingsSection`. Its `lib/terminal-bridge.ts` documents the one thing CSS
   cannot reach: xterm's `options.fontSize` (bb hard-codes 12) has no SDK, so
   it walks the DOM to the Terminal instance. Also uses CSS `zoom` to scale
   only chat, composer and terminal.
6. **Theme plugins** (Endless, Codex Theme, Notion Theme, Herdr Theme, …) —
   e.g. https://github.com/brsbl/bb-plugins/tree/main/plugins/endless. A
   manifest `bb.themes` entry plus a one-line server. Fonts set in theme CSS
   (`--font-sans`, `--font-mono`, `--font-terminal`) are the static
   alternative when a palette and a type choice belong together.
7. **Theme Preview** (bundled, `plugins/theme-preview` in the bb repo).
   Reads the theme catalog over `bb.sdk.theme.catalog()`, watches the active
   theme file, and publishes `theme-preview:changed` over realtime; its
   `TYPE_SPECIMENS` in `taxonomy.ts` are a ready-made type-scale sample set.
   Install it to check a font against bb's Thread / Split / Settings mocks.
8. **`examples/plugins/content-script`** (bb repo). The cleanup-safe content
   script: `signal.addEventListener("abort", clear)`, idempotent disposer,
   static rules in `app.css`. Read once if a script is ever added here.

Other store entries in Themes & Appearance that touch type: `chat-width`,
`compact-panes` (Compact UI), `minus` (same author as Typography),
`typewriter`, `beautiful-chat`. Marketplace catalog:
https://getbb.app/marketplace/v2/marketplace.json (`.plugins[].source.git.url`).

## Decisions and known limits in this setup

- Settings are **strings**, including sizes, so the host form can clear a
  field back to "theme default"; zod schemas run on the server
  (`experimental_schema`) and the same predicates guard `buildTypographyCss`.
- The overlay empties its `<style>` before reading theme tokens, caches the
  last applied settings in `localStorage` under `<pluginId>:typography` so a
  new window does not flash, and re-applies on the coarse-pointer media query
  and on theme `<style>` mutations.
- **Terminal font**: bb re-reads `--font-terminal` only on terminal mount or
  a theme epoch change, so open terminals keep their font until reopened.
  Terminal *size* is not CSS at all (see Pinch Zoom's bridge).
- **Code size in viewers**: only `--diffs-font-size` is overridden; the 18px
  `--diffs-line-height` stays because virtualization metrics assume it, so
  sizes above ~14px look cramped there. Typography's `css.ts` shows how to
  scale `--diffs-line-height` if that trade-off changes.
- Fonts must be installed on the viewing device; a `@font-face` or Google
  Fonts `@import` would belong in theme CSS or a later `assets/` feature.
- Mobile (Expo) native screens are React Native and cannot be styled; the
  WebView content is.
- Tests: Node 22.4+ ships an experimental `localStorage` global that shadows
  jsdom's, so `vitest.config.ts` passes `--no-experimental-webstorage` to the
  workers (`test.execArgv`). vitest 4.1.12 and vite 8.3.8 are pinned to the
  sidebar's versions because vite 8.4.0's rolldown 1.3.4 tarball was missing
  from the registry on 2026-11-26; relax the pins when `npm install` is happy.

## Conventions worth keeping

- `dependencies` = only what the bundle must inline (zod, non-portal radix).
  Shimmed packages (react, portal radix, sonner, vaul, `@pierre/diffs`, clsx,
  tailwind-merge, cva) stay type-only in `devDependencies`; `bb plugin types`
  repins them.
- Tailwind classes resolve against host theme tokens; no custom `@theme`
  colors or literal grays in plugin UI.
- Keep pure logic in `typography.ts`; register surfaces in `app.tsx`; test
  with `createFakePluginHost` (settings) and `loadPluginApp` + `renderSlot`
  (overlay, section).
- Run `bb plugin build` before install, release or marketplace submission;
  `bb plugin dev` for the live loop after `bb plugin install .`.
- Experimental names stay as-is until bb's public API audit renames them.

## Next steps (not done)

1. Line height, bold weight and OpenType features per role (port from
   Typography's `css.ts`; it also sets `--diffs-font-family`).
2. A font picker from installed fonts (Fonts' `font-discovery.ts`, Local Font
   Access API; desktop Chromium only, needs a user gesture).
3. Optional `bb.themes` entry pairing a palette with a type scale.
4. CI: copy Fonts' `.github/workflows/ci.yml`; add `bb-app` to
   `devDependencies` so `bb plugin build` runs without a local bb.
5. Marketplace submission (`bb-global-skills:submit-a-plugin` skill;
   category Themes & Appearance).
