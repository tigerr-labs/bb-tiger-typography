# Typography plugin references

What was reviewed on 2026-11-26 to set this folder up (editor added 2026-12-02), and where to look next.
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

### Where each interface area lives (bb 0.50.1)

Area fonts need a container per area. These are the markers bb's own code
puts on them (`apps/app/src`), chosen over Tailwind classes wherever an
attribute exists; the header has none, so it uses the class AppPageHeader
always emits. Re-check after a bb upgrade (`REGION_SELECTORS` in
`typography.ts`; the typography tests pin the selectors).

| Area | Selector | Source |
| --- | --- | --- |
| Sidebar | `[data-sidebar="panel"]` | `components/ui/sidebar.tsx` (the fixed panel; the mobile drawer carries the same attribute) |
| Thread header | `header.\@container\/page-header`, `[data-thread-header-rows]` | `components/layout/AppPageHeader.tsx` (`@container/page-header` is unconditional; `bg-surface-scrim` is not, the macOS title-bar variant drops it), `components/plugin/PluginThreadHeaderRows.tsx` |
| Chat | `[data-timeline-row-list="top-level"]` | `components/thread/timeline/ThreadTimelineRows.tsx`; the same marker Pinch Zoom scales |
| Composer | `[data-promptbox-shell]`, `form[data-promptbox]` | `components/promptbox/FollowUpPromptBox.tsx` and `NewThreadPromptBox.tsx` |
| Panel | `aside[data-surface-tone="sidebar"]` | `components/secondary-panel/ThreadSecondaryPanel.tsx` (tabs, file preview chrome, plugin tabs, terminals) |

Each rule sets both `--font-sans` (for descendants using the `font-sans`
utility) and `font-family` (for text that only inherits). Code keeps
`--font-mono` / `--diffs-font-family` and terminals `--font-terminal`, so an
area font never reaches them. Menus, popovers, dialogs and the Settings route
are portaled or routed outside every area and take the base interface font.
The Preview section marks its samples with
`data-tiger-typography-region="<area>"`, which every selector list includes,
so a sample shows exactly what the real area gets.

Nothing in bb's own settings sets fonts or text size: typography is a theme
concern (`bb theme` CSS), and the desktop app only has window-level zoom
(`apps/desktop/src/desktop-zoom.ts`, persisted `zoomFactor`). That gap is what
the community typography plugins fill.

## Extension points for typography

| Slot / API | Kind | What it owns | Used here |
| --- | --- | --- | --- |
| `bb.themes` (manifest) | static | palettes listed in Settings → Appearance and `bb theme list`; one CSS file can set fonts too, but it replaces the palette | no (fonts must layer on any palette) |
| `app.slots.experimental_appOverlay` | React, once per window | a no-props component with app-level hooks (`useRpc`, `useRealtime`, `experimental_usePluginId`); the pattern bb's own Git / Push notifications plugins use as an invisible host | **yes** — `TypographyStyles` owns the `<style>` |
| `app.contentScripts.register` | DOM, no React | `mount({ pluginId, generation, signal })`; may create `<style>` nodes but has no settings or RPC access, so state needs a bridge (Pinch Zoom's `SettingsBridge` overlay) | no |
| `bb.settings.define` + `useSettings()` | server + frontend | the host-rendered form on the plugin page, `bb plugin config`, live values in every window | **no** — the form would sit above the editor and duplicate it (see Decisions) |
| `bb.storage.kv` + `bb.rpc` + `bb.realtime` | server + frontend | plugin-owned record, typed RPC (`defineRpcContract` + zod), an ephemeral signal every window follows | **yes** — `typography_get` / `typography_set`, `typography-changed` |
| `useSdk().plugins.updateSettings` | frontend | writes declared settings from plugin UI (what the host form calls) | no (no declared settings) |
| `app.slots.navPanel` | React, routed | a page at `/plugins/<id>/<path>` with its own rail destination; bb draws the title bar from `icon` + `title`; the body is the component's, no host padding | **yes** — `typography`: editor + preview |
| `bb.branding.experimental_icons` (manifest) | static | the plugin's own SVG glyphs, referenced as `<pluginId>/<name>` wherever a BB icon name is accepted; a resolved name beats plugin branding in navigation | **yes** — `tiger-typography/type` is the rail icon |
| `app.slots.settingsSection` | React | sections under the (here absent) host form; a plugin with sections gets a Settings page | **yes** — `overview`: current values + "Open Typography" |
| `useBbNavigate().toPluginPanel(path)` | frontend | navigate to a nav panel from plugin UI | **yes** — the overview button |
| `bb.cli.register` | CLI | `bb tiger-typography show|set|unset|reset`, what the skill and agents use | **yes** |
| `skills/<name>/SKILL.md` | agent | how an agent changes the values for the user | **yes** |
| `window.queryLocalFonts()` | browser | Chromium's Local Font Access API; needs a user gesture and a secure context; desktop bb's main window has no permission handler, so Electron grants it | **yes** — "Load installed fonts" |

Why an overlay and not a content script: the script context deliberately
carries no settings, RPC or route snapshot, and a `<style>` driven by stored
values needs the SDK hooks. The overlay audit (`docs/api_to_audit.md`
"experimental_appOverlay") lists ~128 community plugins on the slot and notes
three bundled plugins use it exactly this way, as an invisible host.

Why plugin-owned storage and not `bb.settings.define`: declared settings
always render the host's generic form (five text inputs) at the top of the
plugin page, above any `settingsSection`, and nothing hides it. The brief
asked for a picker with options and a preview of what changes, so the editor
is the only UI, state lives in kv, and the CLI replaces `bb plugin config`.
The cost: the overlay loads over RPC and follows a realtime signal instead of
`useSettings()`, and the server validates with zod in the RPC schema instead
of `experimental_schema`.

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

- **Sidebar page over settings page.** The editor and preview live on a
  `navPanel` ("Typography" in the left navigation, plugin glyph). The plugin's
  settings page keeps a summary and a button, so bb's convention (every plugin
  has a settings page) still holds. Theme Preview, Tasks and Docs use the same
  page shape: outer scroll region, `max-w-3xl` column, `px-4 md:px-5`.
- **Interface by area.** The Interface tab is one role with six targets:
  the whole interface plus sidebar, thread header, chat, composer and panel.
  The chip row and the window map are the same radio group; a dot marks
  areas with their own font. An area inherits the interface font when empty
  (the picker says "Interface font · <family>"). Code and Terminal keep a
  single target; the map is not selectable there.
- **Per-area size.** Each area target also owns a size (`sidebarSize` …).
  The rule re-declares every `--text-*` token (and px/rem line heights) on
  the area's container, scaled against the theme's base `--text-sm`, so the
  value is absolute in px and wins over `uiSize` inside that area; descendants
  inherit the custom properties, so every `text-*` utility follows. Text with
  no size utility keeps inheriting the body size, same as `uiSize`. The
  sidebar also scales `--bb-sidebar-row-height(-coarse)`, the rem tokens its
  rows are sized by, so rows grow with their text; header rows and the
  composer keep bb's fixed chrome heights, so very large sizes there can
  clip. The coarse-pointer 16 px guard applies per area when shrinking. Code
  in an area keeps `codeSize`; terminals keep bb's 12 px.
- **Dev identity.** One plugin id installs once, and the id is the package
  name minus `bb-plugin-`. `scripts/dev-name.mjs on|off|check` renames the
  checkout to `bb-plugin-tiger-typography-dev` (id `tiger-typography-dev`)
  and back, keeping the originals under `bbDevOriginal`. Everything that
  carries the id derives it: the rail icon reads package.json's name at build
  time (`pluginIdFromPackageName`, the same algorithm bb uses, because the
  app builder has no plugin id at registration time), the CLI registers as
  `bb.pluginId`, storage and localStorage keys already used the id. The dev
  manifest declares `skills: []` so the published skill is not injected
  twice. `npm run check` and `prepublishOnly` fail while the dev identity
  is on.
- **Editor over form.** Three tabs (Interface, Code, Terminal), each with a
  combobox (installed fonts, suggestions with an installed/not-installed
  badge, generic families, free text), a size slider where bb exposes a size,
  an app map with the affected regions lit, chips naming what changes, and a
  specimen. Modelled on Fonts (picker, Save/Discard, per-device catalog) and
  Typography (overlay + bb renderers in the preview).
- **Draft previews app-wide.** The editor writes a `draft` into `store.ts`;
  the overlay applies `draft ?? saved`. Settings replaces the whole window,
  so the visible effect while editing is the settings page itself plus the
  Preview section (bb's `Markdown` and `experimental_SourceCode`, and a
  terminal-styled `<pre>`). Discard, Save or leaving the page clears the draft.
- **Installed fonts** come from `queryLocalFonts()` after a click, deduped to
  family names and cached per device in `localStorage` under
  `<pluginId>:fonts`. Availability of suggestions and typed names is measured
  with a canvas (width against the bare generic fallback); monospace is
  detected by comparing `i` and `m` advances. Both report "unknown" where a
  canvas is missing (jsdom), so the UI hides the badges instead of guessing.
  Verified 2026-12-02 in headless Chromium against `system_profiler
  SPFontsDataType`: 18 of 18 names agreed (Helvetica Neue, Menlo, Monaco,
  Georgia, Arial, Courier New installed; Inter, Geist, JetBrains Mono, SF Pro
  Text, SF Mono, a fake name absent). `document.fonts.check()` returned true
  for every name, including the fake one, so it is not used. Apple's San
  Francisco faces are only reachable as `system-ui` / `ui-monospace`, never
  by name, so they are not suggested; bb's bundled Inter is the web font
  "Inter Variable" (`@fontsource-variable/inter`), listed as "bundled with bb".
- **Theme default label** reads the token with the overlay's `<style>` emptied
  for the read (same frame, no repaint), so a value this plugin set never
  shows up as the theme's own font.
- **Storage** is one kv row; the overlay seeds from a per-window cache
  (`<pluginId>:typography`), loads over RPC, re-fetches after a realtime
  reconnect, and re-applies on the coarse-pointer media query and on theme
  `<style>` mutations.
- **Terminal font**: bb re-reads `--font-terminal` only on terminal mount or
  a theme epoch change, so open terminals keep their font until reopened.
  Terminal *size* is not CSS at all (see Pinch Zoom's bridge); the Terminal
  tab says so instead of offering a slider.
- **Code size in viewers**: `--diffs-font-family` and `--diffs-font-size` are
  overridden; the 18px `--diffs-line-height` stays because virtualization
  metrics assume it, so sizes above ~14px look cramped there. Typography's
  `css.ts` shows how to scale `--diffs-line-height` if that trade-off changes.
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
- Keep pure logic in `typography.ts` and `fonts.ts`; register surfaces in
  `app.tsx`; `app.tsx` imports only types from `server.ts` (shared constants
  live in `typography.ts`) so the server bundle never lands in the app bundle.
  Test with `createFakePluginHost` (rpc, realtime, CLI) and `loadPluginApp` +
  `renderSlot` (overlay, editor, preview).
- Run `bb plugin build` before install, release or marketplace submission;
  `bb plugin dev` for the live loop after `bb plugin install .`.
- Experimental names stay as-is until bb's public API audit renames them.

## Next steps (not done)

1. Line height, bold weight and OpenType features per role (port from
   Typography's `css.ts`).
1. A Code breakdown (chat code vs panel code) on the same target model, and
   scaling bb's fixed chrome row heights (`--bb-app-chrome-row-height`) when
   a header or composer size is set.
2. Font previews drawn with the real family in the picker already work for
   installed fonts; add a "sample sentence" setting and weight/style previews
   like Fonts' `PreviewSelect`.
3. A "newer values saved in another window" notice while a draft is open
   (Fonts' `externalSave`); today the saved base updates silently under the
   draft.
4. Optional `bb.themes` entry pairing a palette with a type scale.
5. CI: copy Fonts' `.github/workflows/ci.yml`; add `bb-app` to
   `devDependencies` so `bb plugin build` runs without a local bb.
6. Marketplace listing. The BB Community marketplace self-publishes since
   late 2026 (https://getbb.app/marketplace/publish): no pull request, and the
   bundled `submit-a-plugin` skill's PR flow is retired. Everything the
   listing shows is read from the newest `vX.Y.Z` tag: `bb.name`,
   `bb.description`, `bb.branding.icon`, `keywords` (tags),
   `bbMarketplace.category` + `screenshots` (relative, at least 1200 px
   wide, at most 2 MiB, at most six), and `PLUGIN_OVERVIEW.md` (at most 4000
   characters; no HTML, images or tables). All of that is in place as of
   2026-12-03; the screenshots were captured through bb's browser automation
   against the running app at
   `http://127.0.0.1:38886/plugins/tiger-typography/typography` with the
   thread list collapsed. Remaining: make the repo public, add the GitHub
   topic `bb-plugin` (`gh repo edit tigerr-labs/bb-tiger-typography
   --add-topic bb-plugin`), tag `v0.1.0` and push the tag, then read the
   verdict at https://getbb.app/marketplace/v1/index/v1/report.json.
   `bb plugin publish --check` is not in bb 0.50.1.
   npm route (chosen 2026-12-03, account `rev0lts`, name
   `bb-plugin-tiger-typography` free): npm requires 2FA or a granular token
   with "bypass 2FA" to publish. Without a `files` list npm fell back to
   `.gitignore` and dropped `dist/`, which bb needs from an npm package
   (`dist/app.js` + `app.meta.json`), so `files` now whitelists dist, the
   listing assets, the skill and the sources. Always `bb plugin build` then
   `npm pack --dry-run --ignore-scripts` before `npm publish`. When both an
   npm package and a GitHub tag exist and `repository` names the repo, the
   marketplace lists the npm one.
