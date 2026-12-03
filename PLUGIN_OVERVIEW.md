Pick the fonts and text sizes bb uses, see where each one lands before you save, and keep them when you switch color themes.

## What you get

- **A Typography page in the sidebar**, behind the plugin's icon, so fonts are
  one click away.
- **One tab per role**: Interface, Code and Terminal. Each has a font picker,
  a map of the bb window with the affected areas highlighted, the list of what
  changes, and a specimen in the chosen font.
- **Interface broken down by area.** Click the sidebar, thread header, chat,
  composer or panel on the map to give that area its own font; the rest keeps
  the interface font. A dot on the map marks areas that have one.
- **A real picker**: search the fonts installed on this device, pick from
  suggestions that say whether they are installed, choose a portable generic
  family, or type any family name.
- **Live preview**: a change previews in the window the moment you make it,
  including bb's own chat, file preview and terminal renderers below the
  editor. Save keeps it; Discard reverts.
- **Sizes** for the interface and for code. The interface size scales every
  bb text size by the same ratio, so headings and labels keep their proportions.

## How it works

Every value starts empty and keeps the theme value until you set it. Saved
values apply live in every open bb window and stay in place when you pick
another palette in Settings → Appearance. The same values work from the
command line with `bb tiger-typography`, and a bundled skill lets an agent
change them for you.

## Requirements

The fonts must be installed on the device that displays bb; the plugin
downloads nothing. Listing installed fonts uses the browser's Local Font
Access API (desktop bb and Chromium browsers); elsewhere the suggestions,
generic families and typed names still work. Terminals pick up a new terminal
font when they open.
