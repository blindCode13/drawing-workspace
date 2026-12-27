"use client";

import { useEffect, useState } from "react";

/**
 * Keeps a value mounted for `exitMs` after it becomes null, so an exit animation can play.
 * `closing` is true during that window.
 */
export function usePresence<T>(value: T | null, exitMs: number): { value: T | null; closing: boolean } {
  const [held, setHeld] = useState<T | null>(value);
  if (value !== null && held !== value) setHeld(value);

  useEffect(() => {
    if (value !== null || held === null) return;
    const timer = setTimeout(() => setHeld(null), exitMs);
    return () => clearTimeout(timer);
  }, [value, held, exitMs]);

  return { value: value ?? held, closing: value === null && held !== null };
}
