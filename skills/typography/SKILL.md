---
name: tiger-typography
description: Change bb's interface, code and terminal font families and text sizes through the Tiger Typography plugin, with the `bb tiger-typography` CLI. Use when the user asks to change bb fonts, the UI font, the code or terminal font, or text size in the bb app.
---

# Tiger Typography

The plugin layers typography on top of whatever color theme is active. People
edit it on the Typography page behind the plugin's icon in bb's left navigation
(a picker per role with a live preview); agents use the CLI. A saved value applies in every open
bb window at once; an empty value keeps the theme's own typography.

```sh
bb tiger-typography show                              # current values (add --json for code)
bb tiger-typography set uiFont "Inter Display"        # interface font (--font-sans)
bb tiger-typography set uiSize 14                     # interface base text size in px (theme: 13)
bb tiger-typography set sidebarFont "Geist"           # one area only; also headerFont, chatFont, composerFont, panelFont
bb tiger-typography set chatSize 15                   # one area's size; also sidebarSize, headerSize, composerSize, panelSize
bb tiger-typography set codeFont "Berkeley Mono"      # code, diffs, file paths (--font-mono)
bb tiger-typography set codeSize 12.5                 # inline code, code blocks, source and diff viewers
bb tiger-typography set terminalFont "MesloLGS NF"    # integrated terminal (--font-terminal)
bb tiger-typography unset codeSize                    # back to the theme size for one key
bb tiger-typography reset                             # back to the theme for everything
```

Keys: `uiFont`, `uiSize`, then per area `sidebarFont`/`sidebarSize`,
`headerFont`/`headerSize`, `chatFont`/`chatSize`, `composerFont`/`composerSize`,
`panelFont`/`panelSize`, then `codeFont`, `codeSize`, `terminalFont`.

## Rules

- A font is one family name (quoted automatically, generic fallback added) or
  a complete CSS family list containing a comma, used as written. Names with
  `; { } < > \` are rejected.
- Area fonts and sizes (`sidebarFont`/`sidebarSize`, `headerFont`/`headerSize`,
  `chatFont`/`chatSize`, `composerFont`/`composerSize`, `panelFont`/`panelSize`)
  override `uiFont` and `uiSize` for that part of the window only and inherit
  them when empty. An area size is absolute, in px, against the theme's base. Menus, dialogs and settings always use `uiFont`. Code and
  terminals inside an area keep `codeFont` / `terminalFont`.
- Sizes are 8 to 32 px. The interface size scales every bb text token by the
  same ratio, so headings and labels keep their proportions. On phones the
  composer never drops below 16px, because iOS zooms into smaller fields.
- The font must be installed on the device that displays bb; the plugin
  downloads nothing. Run `show` first and prefer a font the user named.
- Terminals read the terminal font when they open. Tell the user to reopen a
  terminal tab after changing `terminalFont`.
- Do not edit theme files or bb.db to change fonts; use this CLI so the change
  survives palette switches and is reversible with `unset` or `reset`.
