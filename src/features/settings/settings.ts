"use client";

import { useSyncExternalStore } from "react";
import type { Modifiers } from "@/engine";

export const ACTIONS = [
  { id: "undo", label: "Undo", keys: "Ctrl+Z" },
  { id: "redo", label: "Redo", keys: "Ctrl+Shift+Z" },
  { id: "selectAll", label: "Select all", keys: "Ctrl+A" },
  { id: "copy", label: "Copy", keys: "Ctrl+C" },
  { id: "paste", label: "Paste", keys: "Ctrl+V" },
  { id: "cut", label: "Cut", keys: "Ctrl+X" },
  { id: "duplicate", label: "Duplicate", keys: "Ctrl+D" },
  { id: "group", label: "Group / ungroup", keys: "Ctrl+G" },
  { id: "delete", label: "Delete", keys: "Delete" },
  { id: "forward", label: "Bring forward", keys: "]" },
  { id: "backward", label: "Send backward", keys: "[" },
  { id: "select", label: "Selection tool", keys: "V" },
  { id: "pen", label: "Pen", keys: "P" },
  { id: "eraser", label: "Eraser", keys: "E" },
  { id: "lasso", label: "Lasso", keys: "L" },
  { id: "hand", label: "Hand", keys: "H" },
  { id: "text", label: "Text", keys: "T" },
  { id: "equation", label: "Equation", keys: "M" },
  { id: "shape", label: "Shape", keys: "S" },
] as const;

export type ActionId = (typeof ACTIONS)[number]["id"];

export interface Settings {
  theme: "light" | "dark";
  rulers: boolean;
  /** Side panel width as a share of the window, and whether its rows show previews. */
  panelShare: number;
  thumbnails: boolean;
  showHistory: boolean;
  modifiers: Modifiers;
  shortcuts: Partial<Record<ActionId, string>>;
  /** Where the equation keyboard sits, once the user has moved or resized it. */
  keyboard: { width: number; height: number; x: number; y: number | null };
  profile: { name: string; color: string };
}

const KEY = "workspace-settings";
const DEFAULTS: Settings = {
  theme: "light",
  rulers: false,
  panelShare: 0.3,
  thumbnails: true,
  showHistory: true,
  modifiers: { ratio: "shiftKey", center: "altKey", multi: "ctrlKey" },
  shortcuts: {},
  keyboard: { width: 760, height: 292, x: 0, y: null },
  profile: { name: "", color: "#6c63ff" },
};

let current: Settings | null = null;
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  if (current) return current;
  try {
    current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    current = DEFAULTS;
  }
  return current!;
}

export function updateSettings(change: Partial<Settings>): void {
  current = { ...getSettings(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useSettings = () => useSyncExternalStore(subscribe, getSettings, () => DEFAULTS);

export const shortcutFor = (settings: Settings, id: ActionId): string =>
  settings.shortcuts[id] ?? ACTIONS.find((action) => action.id === id)!.keys;

/** "Ctrl+Shift+Z" for a key press; null for a bare modifier. */
export function comboOf(event: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return null;
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  return [event.ctrlKey || event.metaKey ? "Ctrl" : "", event.altKey ? "Alt" : "", event.shiftKey ? "Shift" : "", key]
    .filter(Boolean)
    .join("+");
}
