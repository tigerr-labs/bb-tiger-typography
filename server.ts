// Tiger Typography — backend entry.
//
// The plugin keeps one Typography record in bb.storage.kv. Three surfaces
// read and write it: the editor in Settings (app.tsx, over RPC), the
// `bb tiger-typography` CLI (below, what agents and the bundled skill use),
// and the style overlay in every window, which follows writes through the
// realtime signal published here. Validation lives in typography.ts so the
// editor, the RPC schema and the CLI reject the same values.
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  EMPTY_TYPOGRAPHY,
  FONT_KEYS,
  SIZE_KEYS,
  SIZE_LIMITS,
  TYPOGRAPHY_CHANNEL,
  TYPOGRAPHY_KEYS,
  isValidFamily,
  isValidSize,
  normalizeTypography,
  parseSize,
  type Typography,
  type TypographyKey,
} from "./typography";

export const FAMILY_MESSAGE = "Use a font name or a CSS family list without ; { } < > or \\";
export const SIZE_MESSAGE = `Use a number from ${SIZE_LIMITS.min} to ${SIZE_LIMITS.max}`;

const family = z.string().max(300, FAMILY_MESSAGE).refine(isValidFamily, FAMILY_MESSAGE);
const size = z.number().refine((value) => isValidSize(value), SIZE_MESSAGE).nullable();

export const typographySchema = z.object({
  uiFont: family,
  sidebarFont: family,
  headerFont: family,
  chatFont: family,
  composerFont: family,
  panelFont: family,
  codeFont: family,
  terminalFont: family,
  uiSize: size,
  sidebarSize: size,
  headerSize: size,
  chatSize: size,
  composerSize: size,
  panelSize: size,
  codeSize: size,
});

// Both schemas run at the wire boundary. Handler input/output are inferred
// from the shared contract; app.tsx imports only its type.
export const rpcContract = defineRpcContract({
  typography_get: { input: z.null(), output: typographySchema },
  typography_set: { input: typographySchema, output: typographySchema },
});

const KV_KEY = "typography";

const LABELS: Record<TypographyKey, string> = {
  uiFont: "Interface font",
  uiSize: "Interface size",
  sidebarFont: "Sidebar font",
  sidebarSize: "Sidebar size",
  headerFont: "Thread header font",
  headerSize: "Thread header size",
  chatFont: "Chat font",
  chatSize: "Chat size",
  composerFont: "Composer font",
  composerSize: "Composer size",
  panelFont: "Panel font",
  panelSize: "Panel size",
  codeFont: "Code font",
  codeSize: "Code size",
  terminalFont: "Terminal font",
};

/** The CLI is named after the plugin id, so a dev checkout gets `bb tiger-typography-dev`. */
function usageFor(command: string): string {
  return [
    "Usage:",
    `  ${command} show [--json]`,
    `  ${command} set <key> <value>`,
    `  ${command} unset <key>`,
    `  ${command} reset`,
    "",
    `Keys: ${TYPOGRAPHY_KEYS.join(", ")}`,
    "Fonts take a family name or a CSS family list; sizes are px, 8 to 32.",
    "Area fonts and sizes (sidebar, header, chat, composer, panel) inherit uiFont and uiSize when empty.",
  ].join("\n");
}

function isTypographyKey(value: string): value is TypographyKey {
  return (TYPOGRAPHY_KEYS as readonly string[]).includes(value);
}

function formatValue(key: TypographyKey, value: Typography): string {
  const current = value[key];
  if (current === "" || current === null) return "(theme)";
  return typeof current === "number" ? `${current} px` : current;
}

export function formatTypography(value: Typography): string {
  const width = Math.max(...Object.values(LABELS).map((label) => label.length));
  return TYPOGRAPHY_KEYS.map((key) => `${LABELS[key].padEnd(width)}  ${formatValue(key, value)}`).join("\n");
}

export default function tigerTypography(bb: BbPluginApi) {
  const command = `bb ${bb.pluginId}`;
  const USAGE = usageFor(command);

  async function read(): Promise<Typography> {
    return normalizeTypography(await bb.storage.kv.get<Typography>(KV_KEY));
  }
  async function write(next: Typography): Promise<Typography> {
    await bb.storage.kv.set(KV_KEY, next);
    // Ephemeral broadcast; the overlay in every open window re-applies.
    bb.realtime.publish(TYPOGRAPHY_CHANNEL, next);
    return next;
  }

  bb.rpc.register(rpcContract, {
    typography_get: () => read(),
    typography_set: (input) => write(normalizeTypography(input)),
  });

  bb.cli.register({
    name: bb.pluginId,
    summary: "Show or change bb's interface, code and terminal fonts and sizes",
    commands: [
      { name: "show", summary: "Print the current values", usage: `${command} show [--json]` },
      { name: "set", summary: "Set a font or size", usage: `${command} set <key> <value>` },
      { name: "unset", summary: "Back to the theme value for one key", usage: `${command} unset <key>` },
      { name: "reset", summary: "Back to the theme for everything", usage: `${command} reset` },
    ],
    async run(argv) {
      const json = argv.includes("--json");
      const [command, key, ...rest] = argv.filter((arg) => arg !== "--json");
      switch (command) {
        case undefined:
        case "help":
        case "--help":
          return { exitCode: 0, stdout: USAGE };
        case "show": {
          const current = await read();
          return { exitCode: 0, stdout: json ? JSON.stringify(current) : formatTypography(current) };
        }
        case "set": {
          if (key === undefined || rest.length === 0) break;
          if (!isTypographyKey(key)) return { exitCode: 1, stderr: `Unknown key "${key}".\n${USAGE}` };
          const raw = rest.join(" ").trim();
          const current = await read();
          if ((FONT_KEYS as readonly string[]).includes(key)) {
            if (!isValidFamily(raw)) return { exitCode: 1, stderr: FAMILY_MESSAGE };
            current[key as (typeof FONT_KEYS)[number]] = raw;
          } else {
            const parsed = parseSize(raw);
            if (parsed === null || !isValidSize(parsed)) return { exitCode: 1, stderr: SIZE_MESSAGE };
            current[key as (typeof SIZE_KEYS)[number]] = parsed;
          }
          const next = await write(normalizeTypography(current));
          return { exitCode: 0, stdout: json ? JSON.stringify(next) : formatTypography(next) };
        }
        case "unset": {
          if (key === undefined || rest.length !== 0) break;
          if (!isTypographyKey(key)) return { exitCode: 1, stderr: `Unknown key "${key}".\n${USAGE}` };
          const current = await read();
          const next = await write(normalizeTypography({ ...current, [key]: EMPTY_TYPOGRAPHY[key] }));
          return { exitCode: 0, stdout: json ? JSON.stringify(next) : formatTypography(next) };
        }
        case "reset": {
          const next = await write({ ...EMPTY_TYPOGRAPHY });
          return { exitCode: 0, stdout: json ? JSON.stringify(next) : "Back to the theme typography." };
        }
      }
      return { exitCode: 1, stderr: USAGE };
    },
  });

  bb.log.info("loaded");
  bb.onDispose(() => {
    bb.log.info("disposed");
  });
}
