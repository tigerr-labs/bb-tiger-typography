// Tiger Typography — backend entry.
//
// The plugin is frontend-driven: app.tsx reads the settings declared here
// through `useSettings()` and writes one <style> per window. The server owns
// the settings (their form in Settings → Tiger Typography, validation, and
// `bb plugin config tiger-typography`) and nothing else. A saved setting
// reaches every open window live, so no reload is needed after a change.
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { SIZE_LIMITS, isValidFamily, isValidSize } from "./typography";

const FAMILY_HINT = "A font installed on the device that shows bb, or a CSS family list. Empty keeps the theme font.";
const SIZE_HINT = `${SIZE_LIMITS.min} to ${SIZE_LIMITS.max} px. Empty keeps the theme size.`;

const family = z
  .string()
  .refine(isValidFamily, "Use a font name or a CSS family list without ; { } < > or \\");
// Sizes are string settings so the form can clear them back to the theme default.
const size = z
  .string()
  .refine(isValidSize, `Use a number from ${SIZE_LIMITS.min} to ${SIZE_LIMITS.max}`);

export default function tigerTypography(bb: BbPluginApi) {
  bb.settings.define({
    uiFont: {
      type: "string",
      label: "Interface font",
      description: `Font for the whole interface (--font-sans). ${FAMILY_HINT}`,
      default: "",
      experimental_schema: family,
    },
    uiSize: {
      type: "string",
      label: "Interface text size",
      description: `Base text size in px; bb's desktop default is 13. Other text sizes scale with it. ${SIZE_HINT}`,
      default: "",
      experimental_schema: size,
    },
    codeFont: {
      type: "string",
      label: "Code font",
      description: `Font for code, diffs and file paths (--font-mono). ${FAMILY_HINT}`,
      default: "",
      experimental_schema: family,
    },
    codeSize: {
      type: "string",
      label: "Code text size",
      description: `Size of inline code, code blocks, and the source and diff viewers in px. ${SIZE_HINT}`,
      default: "",
      experimental_schema: size,
    },
    terminalFont: {
      type: "string",
      label: "Terminal font",
      description: `Font for the integrated terminal (--font-terminal). Applies to terminals opened after the change. ${FAMILY_HINT}`,
      default: "",
      experimental_schema: family,
    },
  });

  bb.log.info("loaded");
  bb.onDispose(() => {
    bb.log.info("disposed");
  });
}
