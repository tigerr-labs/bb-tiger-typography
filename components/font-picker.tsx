// A combobox for one target's font: type any family name, or pick from fonts
// installed on this device, curated suggestions and generic CSS families.
// Each option is drawn in its own typeface and says whether it is installed.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { GENERIC_NOTES, GENERIC_OPTIONS, SUGGESTED_FAMILIES, buildOptions, detectAvailability, detectMonospace, type FontOption } from "../fonts";
import type { Role } from "../typography";

interface FontPickerProps {
  role: Role;
  /** The picker's label, such as "Sidebar font". */
  label: string;
  /** The stored family ("" inherits). */
  value: string;
  /** What an empty value means here: "Theme default" or "Interface font". */
  inheritLabel: string;
  /** The family an empty value resolves to, for the empty state. */
  inheritFamily: string;
  installed: readonly string[] | null;
  onChange(value: string): void;
}

const GROUP_LABELS: Record<FontOption["kind"], string> = {
  theme: "",
  installed: "Installed on this device",
  suggested: "Suggestions",
  generic: "Generic families",
  manual: "",
};

function optionStyle(option: FontOption, generic: string): React.CSSProperties | undefined {
  if (option.kind === "theme" || option.family === "") return undefined;
  if (option.kind === "generic") return { fontFamily: option.family };
  return { fontFamily: `"${option.family.replace(/"/g, "")}", ${generic}` };
}

export function FontPicker({ role, label, value, inheritLabel, inheritFamily, installed, onChange }: FontPickerProps) {
  const id = useId();
  const container = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const options = useMemo(
    () =>
      buildOptions({
        query,
        installed,
        suggested: SUGGESTED_FAMILIES[role.id],
        generic: GENERIC_OPTIONS[role.generic],
        preferMonospace: role.preferMonospace,
        availability: detectAvailability,
        monospace: detectMonospace,
      }),
    [query, installed, role],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, options.length]);

  // Keep the highlighted option in view while arrowing through a long list.
  useEffect(() => {
    if (!open) return;
    const element = document.getElementById(`${id}-option-${activeIndex}`);
    if (element && typeof element.scrollIntoView === "function") element.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, id]);

  const select = (option: FontOption | undefined) => {
    if (option === undefined) return;
    onChange(option.kind === "theme" ? "" : option.family);
    setQuery("");
    setOpen(false);
  };

  const optionLabel = (option: FontOption): string => {
    if (option.kind === "theme") return inheritLabel;
    if (option.kind === "manual") return `Use “${option.family}”`;
    return option.family;
  };

  const availability = value === "" ? null : detectAvailability(value);
  const summary =
    value === ""
      ? `${inheritLabel} · ${inheritFamily || "inherited"}`
      : availability === "installed"
        ? "Installed on this device"
        : availability === "bundled"
          ? "Bundled with bb, available everywhere"
          : availability === "missing"
            ? "Not installed on this device; the fallback shows instead"
            : "Type a family name, or choose from the list";

  return (
    <div
      ref={container}
      className="space-y-1.5"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setOpen(false);
        setQuery("");
      }}
    >
      <Label htmlFor={`${id}-input`}>{label}</Label>
      <div className="relative">
        <Input
          id={`${id}-input`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? `${id}-listbox` : undefined}
          aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
          // Closed and empty: the field itself says what it inherits; open: the search hint.
          placeholder={open ? "Search fonts or type a family name" : inheritLabel}
          autoComplete="off"
          spellCheck={false}
          value={open ? query : value || ""}
          style={value && !open ? optionStyle({ family: value, kind: "manual", availability: "unknown", monospace: null }, role.generic) : undefined}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((current) => Math.min(options.length - 1, current + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((current) => Math.max(0, current - 1));
            } else if (event.key === "Enter") {
              if (!open) return;
              event.preventDefault();
              select(options[activeIndex] ?? options.at(-1));
            } else if (event.key === "Escape") {
              setOpen(false);
              setQuery("");
            }
          }}
        />
        {open ? (
          <ul
            id={`${id}-listbox`}
            role="listbox"
            aria-label={`${label} options`}
            className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md"
          >
            {options.length === 0 ? (
              <li className="px-2 py-1.5 text-sm text-muted-foreground">No matches</li>
            ) : null}
            {options.map((option, index) => {
              const heading =
                GROUP_LABELS[option.kind] && options[index - 1]?.kind !== option.kind ? GROUP_LABELS[option.kind] : null;
              const selected = option.kind === "theme" ? value === "" : option.family === value;
              return (
                <li key={`${option.kind}:${option.family || "theme"}`}>
                  {heading ? (
                    <div className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{heading}</div>
                  ) : null}
                  <div
                    id={`${id}-option-${index}`}
                    role="option"
                    aria-selected={selected}
                    data-active={index === activeIndex}
                    className={cn(
                      "flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm",
                      index === activeIndex ? "bg-accent text-accent-foreground" : "text-foreground",
                    )}
                    onPointerMove={() => setActiveIndex(index)}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => select(option)}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      <span style={optionStyle(option, role.generic)}>{optionLabel(option)}</span>
                      {option.kind === "generic" && GENERIC_NOTES[option.family] ? (
                        <span className="block truncate text-xs text-muted-foreground">{GENERIC_NOTES[option.family]}</span>
                      ) : null}
                    </span>
                    {option.kind === "theme" ? <span className="text-xs text-muted-foreground">{inheritFamily}</span> : null}
                    {option.monospace === true && option.kind === "installed" ? <Badge variant="outline">mono</Badge> : null}
                    {option.availability === "installed" && option.kind !== "installed" ? <Badge variant="secondary">installed</Badge> : null}
                    {option.availability === "bundled" ? <Badge variant="secondary">bundled with bb</Badge> : null}
                    {option.availability === "missing" ? <Badge variant="outline">not installed</Badge> : null}
                    {selected ? <span aria-hidden className="text-xs">✓</span> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {summary}
      </p>
    </div>
  );
}
