// A schematic of bb's window. The regions a role's font reaches are lit, so
// the editor answers "what is this going to change?" at a glance.
import type { ReactNode } from "react";
import type { Region } from "../typography";
import { cn } from "@/lib/utils";

interface ZoneProps {
  id: Region;
  label: string;
  active: ReadonlySet<Region>;
  className?: string;
  children?: ReactNode;
}

function Zone({ id, label, active, className, children }: ZoneProps) {
  const lit = active.has(id);
  return (
    <div
      data-region={id}
      data-active={lit}
      aria-label={`${label}${lit ? " (affected)" : ""}`}
      className={cn(
        "flex min-h-0 flex-col gap-1 rounded-sm border px-1.5 py-1 transition-colors",
        lit
          ? "border-primary/60 bg-primary/15 text-foreground"
          : "border-border/60 bg-background text-muted-foreground",
        className,
      )}
    >
      <span className="truncate text-[9px] font-medium leading-none">{label}</span>
      {children}
    </div>
  );
}

function Line({ width, dim }: { width: string; dim?: boolean }) {
  return <span aria-hidden className={cn("block h-1 rounded-full bg-current", dim ? "opacity-25" : "opacity-50")} style={{ width }} />;
}

export function AppMap({ regions, roleTitle }: { regions: readonly Region[]; roleTitle: string }) {
  const active = new Set(regions);
  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label={`Map of the bb window; highlighted areas use the ${roleTitle.toLowerCase()} font`}
        className="grid h-40 grid-cols-[24%_1fr_30%] gap-1 rounded-md border border-border bg-surface-recessed/60 p-1.5 text-muted-foreground"
      >
        <Zone id="sidebar" label="Sidebar" active={active}>
          <Line width="70%" />
          <Line width="90%" dim />
          <Line width="80%" dim />
          <Line width="60%" dim />
        </Zone>
        <div className="flex min-h-0 flex-col gap-1">
          <Zone id="header" label="Thread header" active={active} className="shrink-0" />
          <Zone id="chat" label="Chat" active={active} className="min-h-0 flex-1">
            <Line width="85%" />
            <Line width="60%" dim />
            <Zone id="chat-code" label="code block" active={active} className="mt-0.5 py-0.5 font-mono">
              <Line width="55%" dim />
            </Zone>
          </Zone>
          <Zone id="composer" label="Composer" active={active} className="shrink-0" />
        </div>
        <div className="flex min-h-0 flex-col gap-1">
          <Zone id="panel" label="Panel tabs" active={active} className="shrink-0" />
          <Zone id="panel-code" label="File preview / diff" active={active} className="min-h-0 flex-1 font-mono">
            <Line width="75%" dim />
            <Line width="50%" dim />
          </Zone>
          <Zone id="panel-terminal" label="Terminal" active={active} className="min-h-0 flex-1 font-mono">
            <Line width="40%" dim />
          </Zone>
        </div>
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        Highlighted: where the {roleTitle.toLowerCase()} font applies.
      </figcaption>
    </figure>
  );
}
