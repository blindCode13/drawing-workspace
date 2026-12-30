"use client";

import { useSyncExternalStore } from "react";

/** What the equation keyboard types into. */
export interface KeyboardTarget {
  insert(latex: string): void;
  clear(): void;
  command(name: "deleteBackward" | "moveToPreviousChar" | "moveToNextChar" | "addRowAfter" | "addColumnAfter"): void;
  /** Enter: finish the equation. */
  done(): void;
}

export interface Keyboard {
  target: KeyboardTarget;
  /** The keyboard's own close button. */
  close: () => void;
}

/** Newest last: there is one keyboard, and it serves whichever field asked most recently. */
let stack: Keyboard[] = [];
const listeners = new Set<() => void>();
const commit = (next: Keyboard[]) => {
  stack = next;
  for (const listener of listeners) listener();
};

/** Shows the keyboard for this target (or brings it back to it). Returns how to let go. */
export function attachKeyboard(keyboard: Keyboard): () => void {
  commit([...stack, keyboard]);
  return () => commit(stack.filter((k) => k !== keyboard));
}

/** Gives an already attached keyboard back the focus it lost to a newer one. */
export function raiseKeyboard(target: KeyboardTarget): void {
  const found = stack.find((k) => k.target === target);
  if (found && stack[stack.length - 1] !== found) commit([...stack.filter((k) => k !== found), found]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useKeyboard = () => useSyncExternalStore(subscribe, () => stack[stack.length - 1] ?? null, () => null);
