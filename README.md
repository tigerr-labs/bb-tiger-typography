# bb-plugin-tiger-typography

A [bb](https://getbb.app) plugin that sets the interface, code and terminal
fonts and text sizes independently of the active color theme, from an editor
that shows where each change lands before it is saved.
Plugin id: `tiger-typography`.

## Layout

- `package.json` — the plugin manifest (`bb.*`), SDK pin, scripts.
- `typography.ts` — the pure model shared by both sides: the `Typography`
  record (a font and size per role plus one per interface area), validation,
  `buildTypographyCss()`, `ROLES` and their `targets` (what each font
  reaches), and `REGION_SELECTORS` (where each area lives in bb's DOM).
  Unit-tested without bb.
- `fonts.ts` — font choices: installed fonts (Local Font Access API), curated
  suggestions, generic families, canvas-based "is it installed" detection.
- `store.ts` — per-window `saved` / `draft` store shared by the overlay and
  the editor, so an edit previews app-wide before it is saved.
- `server.ts` — backend entry: the record in `bb.storage.kv`, RPC
  (`typography_get` / `typography_set`), a realtime signal after every write,
  and the `bb tiger-typography` CLI.
- `app.tsx` — frontend entry: `experimental_appOverlay` keeps one `<style>` per
  window; `navPanel` puts the Typography page behind the plugin's icon in the
  left navigation; a `settingsSection` on the plugin's settings page shows the
  current values and opens that page.
- `components/typography-page.tsx` — the Typography page: editor + preview.
- `components/typography-overview.tsx` — the settings-page summary and button.
- `components/typography-settings.tsx` — the editor (tabs per role, area
  chips, picker, size slider, selectable app map, specimen, save bar).
- `components/font-picker.tsx`, `components/app-map.tsx`,
  `components/typography-preview.tsx` — the picker combobox, the window map,
  and bb's own renderers under the live values.
- `*.test.ts(x)` — tests through `@get-bb/plugin-sdk/testing` (fake plugin
  host: rpc, realtime, CLI) and `@get-bb/plugin-sdk/testing/app` (`renderSlot`).
- `skills/typography/SKILL.md` — tells agents how to change fonts with the CLI.
- `components/ui/`, `lib/`, `hooks/` — vendored shadcn-style components you
  own (`npx shadcn add @bb/<item>` adds more; see `components.json`).
- `docs/references.md` — how bb's typography works, the extension points, and
  the reference plugins this setup was modelled on.

## Install

From the BB Community marketplace once it is listed, or straight from this
repository:

```sh
bb plugin install npm:bb-plugin-tiger-typography@^0.1.0
# or, straight from this repository (bb builds it on install):
bb plugin install git:https://github.com/tigerr-labs/bb-tiger-typography.git@^0.1.0
```

`bb plugin update` follows later releases in the range. Then click
**Typography** in the left navigation.

To publish a release: bump `version`, commit and tag, then run a plain
`npm publish`. Its `prepublishOnly` hook runs `npm run check`, which refuses
the dev identity, typechecks, tests, rebuilds `dist/`, and verifies that the
bundles' `*.meta.json` carry this package's id and version. Never pass
`--ignore-scripts`: it skips that hook, and 0.2.0 shipped stale bundles that
way. `npm pack --dry-run` shows the tarball; it must contain `dist/`,
`assets/`, `screenshots/` and `PLUGIN_OVERVIEW.md`.

## Develop

```sh
npm install
npm run typecheck      # tsc --noEmit
npm test               # vitest via the SDK test harness
npm run build          # bb plugin build → dist/ (no running bb needed)

bb plugin install .    # register this directory in place (once)
npm run dev            # bb plugin dev: rebuild + reload on every save
```

Then click **Typography** in the left navigation (or Settings → Installed
plugins → **Tiger Typography** → Open Typography), or from a shell:

```sh
bb tiger-typography show
bb tiger-typography set uiFont "Inter Display"
bb tiger-typography set codeFont "Berkeley Mono"
bb tiger-typography set uiSize 14
bb tiger-typography set sidebarFont "Geist"     # one area; headerFont, chatFont, composerFont, panelFont too
bb tiger-typography set chatSize 15             # one area's size; sidebarSize, headerSize, composerSize, panelSize too
bb tiger-typography unset uiSize
```

`npm run types:check` fails when the pinned `@get-bb/plugin-sdk` no longer
matches the bb you run; `bb plugin types` repins it.

### Developing beside the published plugin

bb derives the plugin id from the package name and installs one id once, so a
checkout cannot be installed while `npm:bb-plugin-tiger-typography` is. Give
the checkout its own identity instead:

```sh
npm run dev:on         # package name → bb-plugin-tiger-typography-dev, id tiger-typography-dev,
                       # title "Tiger Typography (dev)", no skill, private
bb plugin install .    # once; the published plugin stays installed from npm
npm run dev            # rebuild + reload on every save
npm run dev:off        # restore the published identity before committing or publishing
```

The rail icon, the CLI (`bb tiger-typography-dev`), storage and settings all
follow the id, so the two copies never share state. They do write the same
CSS tokens, so disable one while you look at the other:
`bb plugin disable tiger-typography`. `npm run check` and `npm publish`
refuse to run while the dev identity is on; `git status` shows it as a
package.json change.

To move your own bb from the path install to the npm one, save the values
first, since removing a plugin deletes its storage:

```sh
bb tiger-typography show --json > typography.json
bb plugin remove tiger-typography
bb plugin install npm:bb-plugin-tiger-typography@^0.1.0
bb tiger-typography set uiFont "…"   # re-apply what typography.json held
```

## How the pieces fit

1. The overlay loads the saved record over RPC (seeded from a per-window
   `localStorage` cache so a new window does not flash), follows
   `typography-changed` realtime signals, and re-reads the theme's tokens when
   the palette changes or the viewport crosses bb's coarse-pointer breakpoint.
2. The editor writes to `draft` in `store.ts`; the overlay applies
   `draft ?? saved`, so the whole window previews the change. Save sends the
   draft to `typography_set`; Discard or leaving the page clears it.
3. The server validates with the same predicates the editor uses, stores the
   record, and publishes the signal every window listens to.

## Conventions

- The nav panel's `icon` is the plugin's own glyph, declared once in
  `package.json` under `bb.branding.experimental_icons` and referenced as
  `tiger-typography/type`; the plugin id is part of the name.
- Frontend imports come from `@get-bb/plugin-sdk/app`. React, the portal radix
  families and `sonner` are shimmed by the host: keep them type-only in
  `devDependencies`. Non-portal radix (`tabs`, `slider`, `label`) bundles, so
  it lives in `dependencies`.
- `app.tsx` imports only types from `server.ts`; shared constants live in
  `typography.ts` so the server bundle never lands in the app bundle.
- The overlay overrides bb's tokens with `:root { … !important }` so it wins
  over the theme stylesheet, which is the last one in `<head>`. An area font
  re-declares `--font-sans` and `font-family` on that area's container
  (`REGION_SELECTORS`); those selectors are the one place this plugin depends
  on bb's DOM, so re-check them after a bb upgrade. Never set colors here;
  palettes stay the theme's job.
- Read the theme's token values with the plugin's own `<style>` emptied, so a
  re-apply never scales the plugin's previous output.
- Style plugin UI with host token classes (`text-foreground`, `border-border`,
  `text-muted-foreground`, `bg-primary/15`), never hardcoded colors.
