// bb's own renderers under the live typography (draft or saved), so the
// user sees each area exactly as the app will draw it. Every sample carries
// the plugin's region attribute, which the overlay's area rules target
// alongside bb's real containers, so an area font shows up here too.
import { Markdown, experimental_SourceCode as SourceCode } from "@get-bb/plugin-sdk/app";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { REGION_ATTRIBUTE, type InterfaceRegion } from "../typography";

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

const SIDEBAR_ROWS = ["Set up the typography plugin", "Fix the composer overlap", "Review marketplace entries", "Release notes for 0.2"];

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

/** A box styled like one of bb's areas, carrying the region marker. */
function Area({ region, className, children }: { region: InterfaceRegion; className?: string; children: ReactNode }) {
  return (
    <div {...{ [REGION_ATTRIBUTE]: region }} className={cn("rounded-md border border-border", className)}>
      {children}
    </div>
  );
}

export function TypographyPreview() {
  return (
    <div className="space-y-5 rounded-md border border-border bg-surface-recessed/70 p-3">
      <Sample label="Sidebar and thread header" uses="Sidebar font · thread header font">
        <div className="grid gap-2 md:grid-cols-[minmax(0,180px)_1fr]">
          <Area region="sidebar" className="bg-sidebar px-2 py-2 text-sidebar-foreground">
            <p className="px-1 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Today</p>
            <ul className="space-y-0.5">
              {SIDEBAR_ROWS.map((row, index) => (
                <li key={row} className={cn("truncate rounded px-1 py-0.5 text-sm", index === 0 && "bg-state-active")}>
                  {row}
                </li>
              ))}
            </ul>
          </Area>
          <Area region="header" className="flex items-center justify-between bg-surface-scrim px-3 py-2">
            <span className="truncate text-sm font-medium text-foreground">Set up the typography plugin</span>
            <span className="text-xs text-muted-foreground">main · 2 files changed</span>
          </Area>
        </div>
      </Sample>
      <Sample label="Chat message" uses="Chat font · code font for inline code and blocks">
        <Area region="chat" className="bg-background px-3 py-2">
          <Markdown content={MARKDOWN_SAMPLE} />
        </Area>
      </Sample>
      <Sample label="Composer" uses="Composer font">
        <Area region="composer" className="bg-background px-3 py-2">
          <p className="text-sm text-muted-foreground">Ask anything, or describe the change you want…</p>
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded border border-border px-1.5 py-0.5">Claude</span>
            <span className="rounded border border-border px-1.5 py-0.5">Default</span>
            <span className="ml-auto rounded bg-foreground px-2 py-0.5 text-background">Send</span>
          </div>
        </Area>
      </Sample>
      <Sample label="Panel and file preview" uses="Panel font for the tabs · code font and size in the file">
        <Area region="panel" className="overflow-hidden bg-sidebar">
          <div className="flex items-center gap-3 border-b border-border px-3 py-1.5 text-xs text-sidebar-foreground">
            <span className="font-medium text-foreground">sample.ts</span>
            <span className="text-muted-foreground">Terminal</span>
            <span className="text-muted-foreground">Browser</span>
          </div>
          <SourceCode content={CODE_SAMPLE} path="sample.ts" />
        </Area>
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
