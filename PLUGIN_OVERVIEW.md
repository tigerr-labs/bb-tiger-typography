Choose the fonts and text sizes bb draws with, see where each one lands before you save, and keep them when you switch color themes.

## What you get

- **A Typography page in the sidebar.** Click the plugin icon in bb's left navigation and the editor opens with a live preview under it.
- **One tab per role.** Interface, Code and Terminal each have a font picker, a map of the bb window with the affected areas highlighted, and a specimen in the chosen font.
- **The interface broken down by area.** Click the sidebar, thread header, chat, composer or panel on the map to give that area its own font and text size. Areas you leave alone follow the interface values, and a dot on the map marks the ones with their own.
- **A picker with real options.** Search the fonts installed on this device, pick a suggestion that says whether it is installed, choose a portable generic family such as `system-ui`, or type any family name.
- **Preview before you save.** A pick applies to the window as a draft at once, and the preview shows a chat message, a file preview and a terminal line with bb's own renderers. Save keeps it; Discard reverts.
- **Text sizes** for the interface, for each area, and for code. A size scales every bb text size in its scope by the same ratio, so headings and labels keep their proportions; sidebar rows grow with the sidebar's text.

## How it works

Every value starts empty and keeps the theme's font until you set it. Saved values apply at once in every open bb window and stay in place when you pick another palette in the Appearance settings. The plugin writes one stylesheet on top of the theme and changes no theme file.

The same values work from the command line:

```
bb tiger-typography show
bb tiger-typography set uiFont "Inter Display"
bb tiger-typography set sidebarFont "Geist"
bb tiger-typography set chatSize 15
bb tiger-typography unset sidebarFont
```

A bundled skill tells agents how to change them for you.

## Requirements

- The fonts must be installed on the device that displays bb. The plugin downloads nothing and sends nothing anywhere.
- Listing installed fonts uses the browser's Local Font Access API, available in desktop bb and Chromium browsers after one click. Elsewhere, suggestions, generic families and typed names still work.
- Terminals pick up a new terminal font when they open; bb sets the terminal text size itself.
- Area fonts rely on bb's page structure, so a bb update can need a plugin update.
