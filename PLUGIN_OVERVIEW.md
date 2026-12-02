Pick the fonts and text sizes bb uses, and keep them when you switch color themes.

## What you get

- **Interface font and size** for the whole app: sidebar, chat, composer,
  settings. The size scales every bb text token by the same ratio, so
  headings, labels and chrome keep their proportions.
- **Code font and size** for inline code, code blocks, file previews and diffs.
- **Terminal font** for the integrated terminal.
- A **Preview** under the settings that renders a chat message and a source
  file with bb's own renderers, so you see the result before leaving the page.

## How it works

Every field starts empty and keeps the theme value until you fill it. Saved
values apply live in every open bb window and stay in place when you pick
another palette in Settings → Appearance. The same values work from the
command line with `bb plugin config tiger-typography`, and a bundled skill lets
an agent change them for you.

## Requirements

The fonts must be installed on the device that displays bb; the plugin has no
font picker and downloads nothing. Terminals pick up a new terminal font when
they open.
