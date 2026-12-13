// Tracks running requests. A request that runs longer than 500ms shows the top loading bar
// and its label in the header status line (DESIGN.md Motion, Loading).

import { useSyncExternalStore } from "react";

export const LOADING_DELAY_MS = 500;

interface Entry {
  id: number;
  label: string;
  visible: boolean;
}

let entries: Entry[] = [];
let seq = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Label of the newest request that has run past the delay, or null. */
export function currentLoadingLabel(): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].visible) return entries[i].label;
  }
  return null;
}

export function trackRequest<T>(label: string, promise: Promise<T>): Promise<T> {
  const entry: Entry = { id: ++seq, label, visible: false };
  entries = [...entries, entry];
  const timer = setTimeout(() => {
    entry.visible = true;
    emit();
  }, LOADING_DELAY_MS);
  const done = () => {
    clearTimeout(timer);
    const wasVisible = entry.visible;
    entries = entries.filter((e) => e.id !== entry.id);
    if (wasVisible) emit();
  };
  promise.then(done, done);
  return promise;
}

export function useLoadingLabel(): string | null {
  return useSyncExternalStore(subscribe, currentLoadingLabel, () => null);
}
