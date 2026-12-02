// Tiger Typography — per-window store shared by the style overlay and the
// settings editor (both live in this bundle, so module state is shared).
//
// `saved` is what the server holds; `draft` is what the editor is previewing.
// The overlay applies `draft ?? saved`, so a change previews app-wide the
// moment it is made and reverts when the editor discards or unmounts.

import { useSyncExternalStore } from "react";
import type { Typography } from "./typography";

export interface TypographySnapshot {
  /** Null until the first load from the server (or the per-window cache). */
  saved: Typography | null;
  /** Null while nothing is being edited. */
  draft: Typography | null;
}

let snapshot: TypographySnapshot = { saved: null, draft: null };
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getTypographySnapshot(): TypographySnapshot {
  return snapshot;
}

export function subscribeTypography(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSavedTypography(saved: Typography): void {
  snapshot = { ...snapshot, saved };
  emit();
}

export function setDraftTypography(draft: Typography | null): void {
  snapshot = { ...snapshot, draft };
  emit();
}

export function effectiveTypography(state: TypographySnapshot = snapshot): Typography | null {
  return state.draft ?? state.saved;
}

/** Test hook: back to the initial state. */
export function resetTypographyStore(): void {
  snapshot = { saved: null, draft: null };
  emit();
}

export function useTypographySnapshot(): TypographySnapshot {
  return useSyncExternalStore(subscribeTypography, getTypographySnapshot, getTypographySnapshot);
}
