# bb-plugin-tiger-typography

A [bb](https://getbb.app) plugin that sets the interface, code and terminal
fonts and text sizes independently of the active color theme.
Plugin id: `tiger-typography`.

## Layout

- `package.json` — the plugin manifest (`bb.*`), SDK pin, scripts.
- `server.ts` — backend entry: declares the five settings with validation
  (`bb.settings.define`); nothing else runs on the server.
- `app.tsx` — frontend entry: `experimental_appOverlay` keeps one `<style>` per
  window from `useSettings()`; `settingsSection` adds a live Preview.
- `typography.ts` — pure logic shared by both: family parsing, size limits,
  and `buildTypographyCss()`. Unit-tested without bb.
- `*.test.ts(x)` — tests through `@get-bb/plugin-sdk/testing` (fake plugin
  host for settings) and `@get-bb/plugin-sdk/testing/app` (`renderSlot`).
- `skills/typography/SKILL.md` — tells agents how to change fonts with
  `bb plugin config tiger-typography`.
- `components/ui/`, `lib/`, `hooks/` — vendored shadcn-style components you
  own (`npx shadcn add @bb/<item>` adds more; see `components.json`). Unused
  so far; keep or prune.
- `docs/references.md` — how bb's typography works, the extension points, and
  the reference plugins this setup was modelled on.

## Develop

```sh
npm install
npm run typecheck      # tsc --noEmit
npm test               # vitest via the SDK test harness
npm run build          # bb plugin build → dist/ (no running bb needed)

bb plugin install .    # register this directory in place (once)
npm run dev            # bb plugin dev: rebuild + reload on every save
```

Then open Settings → Installed plugins → **Tiger Typography**, or from a shell:

```sh
bb plugin config tiger-typography set uiFont "Inter Display"
bb plugin config tiger-typography set codeFont "Berkeley Mono"
bb plugin config tiger-typography set uiSize 14
bb plugin config tiger-typography unset uiSize
```

`npm run types:check` fails when the pinned `@get-bb/plugin-sdk` no longer
matches the bb you run; `bb plugin types` repins it.

## Conventions

- Frontend imports come from `@get-bb/plugin-sdk/app`. React, the portal radix
  families and `sonner` are shimmed by the host: keep them type-only in
  `devDependencies`.
- The overlay overrides bb's tokens with `:root { … !important }` so it wins
  over the theme stylesheet, which is the last one in `<head>`. Never set
  colors here; palettes stay the theme's job.
- Read the theme's token values with the plugin's own `<style>` emptied, so a
  re-apply never scales the plugin's previous output.
- Keep logic in `typography.ts`; `app.tsx` only wires React to the DOM.
- Style plugin UI with host token classes (`text-foreground`, `border-border`,
  `text-muted-foreground`), never hardcoded colors.
