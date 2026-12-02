import { defineConfig } from "vitest/config";

// Same shape as bb's own forkable plugins and bb-tiger-sidebar:
// tsconfigPaths maps the `@/` alias for vendored components in tests.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    silent: "passed-only",
    name: "bb-plugin-tiger-typography",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "dist/**"],
    // Node 22.4+ defines its own experimental `localStorage` global, which
    // shadows jsdom's in the app tests. Drop it so `window.localStorage` is
    // jsdom's real Storage (the Fonts plugin does the same via NODE_OPTIONS).
    execArgv: ["--no-experimental-webstorage"],
  },
});
