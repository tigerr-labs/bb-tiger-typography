// A schematic of bb's window. The regions a font reaches are lit, so the
// editor answers "what is this going to change?" at a glance. With
// `selectable`, the interface areas become a radio group: click one to give
// it its own font.
import type { KeyboardEvent, ReactNode } from "react";
import type { InterfaceRegion, Region, TargetId } from "../typography";
import { cn } from "@/lib/utils";

export interface MapSelection {
  /** The selected target; "all" lights every interface area. */
  selected: TargetId;
  /** Areas that have a font or size of their own, marked with a dot. */
  customized: ReadonlySet<InterfaceRegion>;
  onSelect(target: TargetId): void;
}

const SELECTABLE: ReadonlySet<Region> = new Set<Region>(["sidebar", "header", "chat", "composer", "panel"]);

interface ZoneProps {
  id: Region;
  label: string;
  active: ReadonlySet<Region>;
  selection?: MapSelection;
  className?: string;
  children?: ReactNode;
}

function Zone({ id, label, active, selection, className, children }: ZoneProps) {
  const lit = active.has(id);
  const selectable = selection !== undefined && SELECTABLE.has(id);
  const region = id as InterfaceRegion;
  const checked = selectable && selection.selected === region;
  const custom = selectable && selection.customized.has(region);
  const choose = () => selection?.onSelect(region);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose();
    }
  };
  return (
    <div
      data-region={id}
      data-active={lit}
      role={selectable ? "radio" : undefined}
      aria-checked={selectable ? checked : undefined}
      tabIndex={selectable ? 0 : undefined}
      aria-label={`${label}${lit ? " (affected)" : ""}${custom ? ", customized" : ""}`}
      onClick={selectable ? choose : undefined}
      onKeyDown={selectable ? onKeyDown : undefined}
      className={cn(
        "flex min-h-0 flex-col gap-1 rounded-sm border px-1.5 py-1 transition-colors",
        lit
          ? "border-primary/60 bg-primary/15 text-foreground"
          : "border-border/60 bg-background text-muted-foreground",
        selectable && "cursor-pointer hover:border-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        checked && "ring-2 ring-primary",
        className,
      )}
    >
      <span className="flex items-center gap-1 truncate text-[9px] font-medium leading-none">
        <span className="truncate">{label}</span>
        {custom ? <span aria-hidden className="inline-block size-1.5 shrink-0 rounded-full bg-primary" /> : null}
      </span>
      {children}
    </div>
  );
}

function Line({ width, dim }: { width: string; dim?: boolean }) {
  return <span aria-hidden className={cn("block h-1 rounded-full bg-current", dim ? "opacity-25" : "opacity-50")} style={{ width }} />;
}

export function AppMap({ regions, title, selection }: { regions: readonly Region[]; title: string; selection?: MapSelection }) {
  const active = new Set(regions);
  const label = selection
    ? `Map of the bb window; highlighted areas use the ${title.toLowerCase()} font. Choose an area to give it its own font.`
    : `Map of the bb window; highlighted areas use the ${title.toLowerCase()} font`;
  return (
    <figure className="m-0">
      <div
        role={selection ? "radiogroup" : "img"}
        aria-label={label}
        className="grid h-40 grid-cols-[24%_1fr_30%] gap-1 rounded-md border border-border bg-surface-recessed/60 p-1.5 text-muted-foreground"
      >
        <Zone id="sidebar" label="Sidebar" active={active} selection={selection}>
          <Line width="70%" />
          <Line width="90%" dim />
          <Line width="80%" dim />
          <Line width="60%" dim />
        </Zone>
        <div className="flex min-h-0 flex-col gap-1">
          <Zone id="header" label="Thread header" active={active} selection={selection} className="shrink-0" />
          <Zone id="chat" label="Chat" active={active} selection={selection} className="min-h-0 flex-1">
            <Line width="85%" />
            <Line width="60%" dim />
            <Zone id="chat-code" label="code block" active={active} className="mt-0.5 py-0.5 font-mono">
              <Line width="55%" dim />
            </Zone>
          </Zone>
          <Zone id="composer" label="Composer" active={active} selection={selection} className="shrink-0" />
        </div>
        <div className="flex min-h-0 flex-col gap-1">
          <Zone id="panel" label="Panel tabs" active={active} selection={selection} className="shrink-0" />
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
        {selection
          ? `Highlighted: where the ${title.toLowerCase()} font applies. Click an area to set its own font; a dot marks areas that have one.`
          : `Highlighted: where the ${title.toLowerCase()} font applies.`}
      </figcaption>
    </figure>
  );
}
