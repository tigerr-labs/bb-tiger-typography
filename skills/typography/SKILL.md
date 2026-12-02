---
name: tiger-typography
description: Change bb's interface, code and terminal font families and text sizes through the Tiger Typography plugin's settings. Use when the user asks to change bb fonts, the UI font, the code or terminal font, or text size in the bb app.
---

# Tiger Typography

The plugin layers typography settings on top of whatever color theme is
active. Settings live in Settings → Installed plugins → Tiger Typography and in
the CLI. A saved value applies in every open bb window at once; an empty value
keeps the theme's own typography.

```sh
bb plugin config tiger-typography                              # show current values
bb plugin config tiger-typography set uiFont "Inter Display"   # interface font (--font-sans)
bb plugin config tiger-typography set uiSize 14                # interface base text size in px (theme: 13)
bb plugin config tiger-typography set codeFont "Berkeley Mono" # code, diffs, file paths (--font-mono)
bb plugin config tiger-typography set codeSize 12.5            # inline code, code blocks, source and diff viewers
bb plugin config tiger-typography set terminalFont "MesloLGS NF"
bb plugin config tiger-typography unset codeSize               # back to the theme size
```

## Rules

- A font is one family name (quoted automatically, generic fallback added) or
  a complete CSS family list containing a comma, used as written. Names with
  `; { } < > \` are rejected.
- Sizes are 8 to 32 px. The interface size scales every bb text token by the
  same ratio, so headings and labels keep their proportions. On phones the
  composer never drops below 16px, because iOS zooms into smaller fields.
- The font must be installed on the device that displays bb; the plugin
  downloads nothing. Themes can set fonts in their own CSS as well; this
  plugin wins over the theme while a value is set.
- Terminals read the terminal font when they open. Reopen a terminal tab
  after changing `terminalFont`.
- Do not edit theme files or bb.db to change fonts; use these settings so the
  change survives palette switches and is reversible with `unset`.
