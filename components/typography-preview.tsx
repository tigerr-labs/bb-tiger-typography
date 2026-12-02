// bb's own renderers under the live typography (draft or saved), so the
// user sees a chat message, a source file and a terminal line exactly as the
// app will draw them.
import { Markdown, experimental_SourceCode as SourceCode } from "@get-bb/plugin-sdk/app";
import type { ReactNode } from "react";

const MARKDOWN_SAMPLE = `### Sphinx of black quartz, judge my vow

Pack my box with five dozen **liquor jugs**. The quick brown fox jumps over the lazy dog; *waltz, bad nymph,* for quick jigs vex. Call \`buildTypographyCss()\` with **\`inline code\`** too.

- Numerals 0123456789 and punctuation (a) [b] {c} "d" 'e'
- Ambiguous shapes: Il1| O0o rn m

\`\`\`ts
const ratio = width / height; // => != === <= >= ->
\`\`\`
`;

const CODE_SAMPLE = `export function scale(tokens: Record<string, string>, factor = 1.1) {
  // ligatures: => != !== <= >= -> |> :: ...
  const ambiguous = ["Il1|", "O0o", "{[()]}"];
  return Object.entries(tokens).map(([name, value]) => \`\${name}: calc(\${value} * \${factor})\`);
}
`;

const TERMINAL_SAMPLE = `❯ git status --short
 M app.tsx
?? components/font-picker.tsx
❯ npm test  ✔ 24 passed  ▸ 0.6s`;

function Sample({ label, uses, children }: { label: string; uses: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{uses}</p>
      </div>
      {children}
    </div>
  );
}

export function TypographyPreview() {
  return (
    <div className="space-y-5 rounded-md border border-border bg-surface-recessed/70 p-3">
      <Sample label="Chat message" uses="Interface font and size · code font for inline code and blocks">
        <div className="rounded-md border border-border bg-background px-3 py-2">
          <Markdown content={MARKDOWN_SAMPLE} />
        </div>
      </Sample>
      <Sample label="File preview" uses="Code font and size, as in file previews and diffs">
        <div className="overflow-hidden rounded-md border border-border">
          <SourceCode content={CODE_SAMPLE} path="sample.ts" />
        </div>
      </Sample>
      <Sample label="Terminal" uses="Terminal font · size is bb's 12 px">
        <pre
          className="overflow-x-auto rounded-md border border-border bg-sidebar px-3 py-2 text-sidebar-foreground"
          style={{ fontFamily: "var(--font-terminal)", fontSize: 12, lineHeight: "18px" }}
        >
          {TERMINAL_SAMPLE}
        </pre>
      </Sample>
      <p className="text-xs text-muted-foreground">
        Open terminals keep their font until they are reopened. Fonts must be installed on the device that shows bb.
      </p>
    </div>
  );
}
