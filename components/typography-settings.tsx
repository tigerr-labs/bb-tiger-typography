// The editor: one tab per role (Interface, Code, Terminal). The Interface
// tab breaks down into targets: the whole interface, or one area (sidebar,
// thread header, chat, composer, panel), chosen from a chip row or by
// clicking the area on the window map. Each target has its own font picker
// and, where bb sizes text through CSS, its own size control; an area
// inherits the interface value until it gets one. Edits go to the shared
// draft, which the overlay applies to this window at once; Save writes them
// to the server, Discard reverts.
import { useEffect, useMemo, useState } from "react";
import { experimental_usePluginId, useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  classifyFontAccessError,
  clearCatalog,
  fontAccessState,
  loadCatalog,
  queryInstalledFamilies,
  saveCatalog,
  type FontAccessState,
  type FontCatalog,
} from "../fonts";
import type { rpcContract } from "../server";
import { setDraftTypography, setSavedTypography, useTypographySnapshot } from "../store";
import {
  BASE_TEXT_TOKEN,
  EMPTY_TYPOGRAPHY,
  ROLES,
  SIZE_LIMITS,
  customizedRegions,
  effectiveFamily,
  effectiveSize,
  familyList,
  isEmptyTypography,
  normalizeTypography,
  roleFontKeys,
  toPx,
  typographyEquals,
  type Role,
  type RoleId,
  type Target,
  type TargetId,
  type Typography,
} from "../typography";
import { AppMap } from "./app-map";
import { FontPicker } from "./font-picker";

/** The server rejects with a generic message and the field issues underneath; show the first issue. */
function errorMessage(cause: unknown): string {
  if (cause instanceof Error) {
    const issues = (cause as Error & { issues?: Array<{ message?: string }> }).issues;
    const first = issues?.find((issue) => typeof issue.message === "string")?.message;
    return first ?? cause.message;
  }
  return String(cause);
}

/**
 * What the theme (not this plugin) resolves a token to right now: the
 * overlay's <style> is emptied for the read and restored in the same frame,
 * so a value this plugin set never shows up as the "theme default".
 */
function themeValue(token: string, pluginId: string): string {
  if (typeof document === "undefined") return "";
  const style = document.head.querySelector<HTMLStyleElement>(`style[data-bb-plugin="${pluginId}"]`);
  const css = style?.textContent ?? "";
  if (style) style.textContent = "";
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  } finally {
    if (style) style.textContent = css;
  }
}

function firstFamily(list: string): string {
  const first = list.split(",")[0]?.trim() ?? "";
  return first.replace(/^["']|["']$/g, "");
}

interface SizeControlProps {
  id: string;
  label: string;
  value: number | null;
  /** What an empty value means here: "Theme default" or "Interface size". */
  inheritLabel: string;
  /** The size an empty value resolves to, when known. */
  inheritPx: number | null;
  note: string;
  onChange(value: number | null): void;
}

function SizeControl({ id, label, value, inheritLabel, inheritPx, note, onChange }: SizeControlProps) {
  const fallback = inheritPx ?? 13;
  const shown = value ?? fallback;
  const [text, setText] = useState(String(shown));
  useEffect(() => {
    setText(String(shown));
  }, [shown]);

  const commit = () => {
    const parsed = Number(text);
    if (text.trim() !== "" && Number.isFinite(parsed) && parsed >= SIZE_LIMITS.min && parsed <= SIZE_LIMITS.max) {
      onChange(Math.round(parsed / SIZE_LIMITS.step) * SIZE_LIMITS.step);
    } else {
      setText(String(shown));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={`${id}-size`}>{label}</Label>
        <span className="text-xs text-muted-foreground">
          {value === null ? `${inheritLabel}${inheritPx ? ` · ${inheritPx} px` : ""}` : `${value} px`}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <Slider
          aria-label={label}
          min={SIZE_LIMITS.min}
          max={SIZE_LIMITS.max}
          step={SIZE_LIMITS.step}
          value={[shown]}
          onValueChange={([next]) => {
            if (next !== undefined) onChange(next);
          }}
          className="flex-1"
        />
        <div className="flex items-center gap-1">
          <Input
            id={`${id}-size`}
            type="number"
            inputMode="decimal"
            min={SIZE_LIMITS.min}
            max={SIZE_LIMITS.max}
            step={SIZE_LIMITS.step}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="w-20 tabular-nums"
          />
          <span className="text-xs text-muted-foreground">px</span>
        </div>
        <Button type="button" variant="ghost" size="sm" disabled={value === null} onClick={() => onChange(null)}>
          {inheritLabel === "Theme default" ? "Theme" : "Inherit"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

interface TargetChipsProps {
  role: Role;
  current: Typography;
  selected: TargetId;
  onSelect(target: TargetId): void;
}

/** The breakdown of a role into areas, as a radio row. Mirrors the map. */
function TargetChips({ role, current, selected, onSelect }: TargetChipsProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium leading-none text-foreground">Where</p>
      <div role="radiogroup" aria-label={`${role.title} areas`} className="flex flex-wrap gap-1.5">
        {role.targets.map((target) => {
          const own = current[target.fontKey];
          const ownSize = target.sizeKey === null ? null : current[target.sizeKey];
          const checked = target.id === selected;
          return (
            <button
              key={target.id}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onSelect(target.id)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors",
                checked ? "border-primary bg-primary/15 text-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {target.title}
              {own ? (
                <span className="max-w-28 truncate text-[11px] text-muted-foreground" style={{ fontFamily: familyList(own, role.generic) ?? undefined }}>
                  {own}
                </span>
              ) : null}
              {ownSize !== null ? <span className="text-[11px] tabular-nums text-muted-foreground">{ownSize} px</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface RolePanelProps {
  role: Role;
  pluginId: string;
  current: Typography;
  installed: readonly string[] | null;
  onChange(patch: Partial<Typography>): void;
}

function RolePanel({ role, pluginId, current, installed, onChange }: RolePanelProps) {
  const [targetId, setTargetId] = useState<TargetId>("all");
  const target: Target = role.targets.find((candidate) => candidate.id === targetId) ?? role.targets[0]!;
  const isArea = target.id !== "all";
  const breakdown = role.targets.length > 1;

  const themeFamily = useMemo(() => firstFamily(themeValue(role.token, pluginId)), [role.token, pluginId]);
  const themePx = useMemo(() => {
    if (role.sizeKey !== "uiSize" || typeof document === "undefined") return role.sizeKey === "codeSize" ? 12 : null;
    const rootPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const px = toPx(themeValue(BASE_TEXT_TOKEN, pluginId), rootPx);
    return px === null ? null : Math.round(px * 10) / 10;
  }, [role.sizeKey, pluginId]);

  // An area inherits the role's font and size; the role inherits the theme's.
  const inheritLabel = isArea ? role.targets[0]!.label : "Theme default";
  const inheritFamily = isArea ? current[role.fontKey] || themeFamily : themeFamily;
  const inheritSizeLabel = isArea ? "Interface size" : "Theme default";
  const inheritPx = isArea && role.sizeKey !== null ? (current[role.sizeKey] ?? themePx) : themePx;
  const specimenFamily = familyList(effectiveFamily(current, role, target), role.generic) ?? `var(${role.token})`;
  const specimenSize = effectiveSize(current, role, target);
  const customized = new Set(customizedRegions(current));
  const sizeNote = isArea
    ? `Base text size for the ${target.title.toLowerCase()} only; its labels and headings scale with it. Empty follows the interface size.`
    : role.sizeNote;

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-5">
        <p className="text-sm text-muted-foreground">{role.summary}</p>
        {breakdown ? <TargetChips role={role} current={current} selected={target.id} onSelect={setTargetId} /> : null}
        <FontPicker
          role={role}
          label={target.label}
          value={current[target.fontKey]}
          inheritLabel={inheritLabel}
          inheritFamily={inheritFamily}
          installed={installed}
          onChange={(value) => onChange({ [target.fontKey]: value })}
        />
        {breakdown ? <p className="text-xs text-muted-foreground">{target.note}</p> : null}
        {target.sizeKey !== null ? (
          <SizeControl
            id={`${role.id}-${target.id}`}
            label={`${target.title} text size`}
            value={current[target.sizeKey]}
            inheritLabel={inheritSizeLabel}
            inheritPx={inheritPx}
            note={sizeNote}
            onChange={(value) => onChange({ [target.sizeKey as string]: value })}
          />
        ) : (
          <p className="text-xs text-muted-foreground">{role.sizeNote}</p>
        )}
      </div>
      <div className="space-y-3">
        <AppMap
          regions={target.regions}
          title={target.title}
          selection={breakdown ? { selected: target.id, customized, onSelect: setTargetId } : undefined}
        />
        <div className="flex flex-wrap gap-1.5" aria-label={`What the ${target.title.toLowerCase()} font changes`}>
          {(isArea ? [target.note] : role.affects).map((item) => (
            <Badge key={item} variant="secondary" className="max-w-full whitespace-normal">
              {item}
            </Badge>
          ))}
        </div>
        <div className="rounded-md border border-border bg-background px-3 py-2">
          <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">{target.title} specimen</p>
          {role.id === "ui" ? (
            <p className="leading-relaxed text-foreground" style={{ fontFamily: specimenFamily, fontSize: specimenSize === null ? "var(--text-sm)" : `${specimenSize}px` }}>
              {role.specimen}
            </p>
          ) : (
            <pre
              className={cn("overflow-x-auto whitespace-pre-wrap text-foreground", role.id === "code" && "text-sm")}
              style={role.id === "terminal" ? { fontFamily: specimenFamily, fontSize: 12, lineHeight: "18px" } : { fontFamily: specimenFamily }}
            >
              {role.specimen}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

function accessCopy(state: FontAccessState, catalog: FontCatalog | null): { text: string; action: string | null } {
  switch (state) {
    case "available":
      return catalog
        ? { text: `${catalog.families.length} installed families listed in the pickers.`, action: "Rescan installed fonts" }
        : { text: "List the fonts installed on this device in the pickers. Names stay in this browser.", action: "Load installed fonts" };
    case "unsupported":
      return { text: "This browser cannot list installed fonts. Suggestions, generic families and typed names still work.", action: null };
    case "insecure":
      return { text: "Listing installed fonts needs HTTPS or localhost. Suggestions and typed names still work.", action: null };
    case "denied":
      return { text: "Font access was denied. Allow it in the browser's site settings, then try again.", action: "Try again" };
    case "blocked":
      return { text: "Browser policy blocks font access here. Suggestions and typed names still work.", action: null };
    default:
      return { text: "Could not read the installed fonts.", action: "Try again" };
  }
}

export function TypographySettings() {
  const rpc = useRpc<typeof rpcContract>();
  const pluginId = experimental_usePluginId();
  const { saved, draft } = useTypographySnapshot();
  const [role, setRole] = useState<RoleId>("ui");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const catalogKey = `${pluginId}:fonts`;
  const [catalog, setCatalog] = useState<FontCatalog | null>(() => (typeof window === "undefined" ? null : loadCatalog(catalogKey)));
  const [access, setAccess] = useState<FontAccessState>(() => fontAccessState());
  const [scanning, setScanning] = useState(false);

  // The overlay normally loaded the saved values already; cover a page
  // opened before it answered.
  useEffect(() => {
    if (saved !== null) return;
    rpc.call("typography_get").then(
      (value) => setSavedTypography(normalizeTypography(value)),
      (cause) => setStatus(`Could not load: ${errorMessage(cause)}`),
    );
  }, [saved === null, rpc]);

  // Leaving the page reverts the window to the saved values.
  useEffect(() => () => setDraftTypography(null), []);

  const base = saved ?? EMPTY_TYPOGRAPHY;
  const current = draft ?? base;
  const dirty = draft !== null && !typographyEquals(draft, base);

  const update = (patch: Partial<Typography>) => {
    const next = normalizeTypography({ ...current, ...patch });
    setDraftTypography(typographyEquals(next, base) ? null : next);
    setStatus("");
  };

  const save = async () => {
    if (draft === null) return;
    setSaving(true);
    try {
      const stored = await rpc.call("typography_set", draft);
      setSavedTypography(normalizeTypography(stored));
      setDraftTypography(null);
      setStatus("Saved");
      toast.success("Typography saved");
    } catch (cause) {
      setStatus(`Could not save: ${errorMessage(cause)}`);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setDraftTypography(null);
    setStatus("Changes discarded");
  };

  const scan = async () => {
    setScanning(true);
    try {
      const families = await queryInstalledFamilies();
      setCatalog(saveCatalog(catalogKey, families));
      setAccess("available");
    } catch (cause) {
      const next = classifyFontAccessError(cause);
      setAccess(next);
      if (next === "denied" || next === "blocked") {
        clearCatalog(catalogKey);
        setCatalog(null);
      }
    } finally {
      setScanning(false);
    }
  };

  const copy = accessCopy(access, catalog);
  const isCustomized = (item: Role) =>
    roleFontKeys(item).some((key) => current[key] !== "") || (item.sizeKey !== null && current[item.sizeKey] !== null);

  return (
    <div className="space-y-5">
      <Tabs value={role} onValueChange={(value) => setRole(value as RoleId)}>
        <TabsList aria-label="Typography roles">
          {ROLES.map((item) => (
            <TabsTrigger key={item.id} value={item.id}>
              {item.title}
              {isCustomized(item) ? <span aria-label="customized" className="ml-1.5 inline-block size-1.5 rounded-full bg-primary" /> : null}
            </TabsTrigger>
          ))}
        </TabsList>
        {ROLES.map((item) => (
          <TabsContent key={item.id} value={item.id} className="pt-4">
            <RolePanel role={item} pluginId={pluginId} current={current} installed={catalog?.families ?? null} onChange={update} />
          </TabsContent>
        ))}
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border px-3 py-2">
        <p className="text-xs text-muted-foreground">{copy.text}</p>
        {copy.action ? (
          <Button type="button" variant="outline" size="sm" disabled={scanning} onClick={() => void scan()}>
            {scanning ? "Loading…" : copy.action}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Button type="button" variant="ghost" size="sm" disabled={isEmptyTypography(current)} onClick={() => update(EMPTY_TYPOGRAPHY)}>
          Reset all to theme
        </Button>
        <div className="flex items-center gap-2">
          <span role="status" className="text-xs text-muted-foreground">
            {status || (dirty ? "Unsaved changes preview in this window" : saved === null ? "Loading…" : "All changes saved")}
          </span>
          <Button type="button" variant="outline" size="sm" disabled={!dirty || saving} onClick={discard}>
            Discard
          </Button>
          <Button type="button" size="sm" disabled={!dirty || saving} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
