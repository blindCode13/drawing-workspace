"use client";

import "mathlive/fonts.css";
import type { MathfieldElement } from "mathlive";
import { useEffect, useRef, useState } from "react";
import { raiseKeyboard, type KeyboardTarget } from "./keyboardStore";

const WORDS = /(?<!\\[a-zA-Z]*)(epsilon|lambda|alpha|gamma|delta|theta|sigma|omega|beta|zeta|sqrt|eta|phi|psi|rho|tau|int|inf|sum|sin|cos|tan|log|vec|pi|mu|xi|ln)$/;
const TEMPLATES: Record<string, string> = {
  sqrt: "\\sqrt{\\placeholder{}}", vec: "\\vec{\\placeholder{}}", inf: "\\infty",
  int: "\\int_{\\placeholder{}}^{\\placeholder{}}\\placeholder{}\\,dx", sum: "\\sum_{n=\\placeholder{}}^{\\placeholder{}}\\placeholder{}",
};

/** Turns a typed word such as "alpha" into its symbol, right where the cursor is. */
function convert(field: MathfieldElement) {
  const word = field.getValue(0, field.position, "latex").match(WORDS)?.[1];
  if (!word) return;
  for (let i = 0; i < word.length; i++) field.executeCommand("deleteBackward");
  field.insert(TEMPLATES[word] ?? `\\${word}`, { format: "latex", selectionMode: "placeholder" });
}

/** A typeset equation you can type into. The equation keyboard reaches it through `onReady`. */
export function MathEditor({ value, onChange, onDone, onReady }: {
  value: string;
  onChange: (latex: string) => void;
  /** Enter was pressed. */
  onDone?: () => void;
  onReady?: (target: KeyboardTarget) => void | (() => void);
}) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const [failed, setFailed] = useState(false);
  // The latest callbacks, without rebuilding the field on every render.
  const latest = useRef({ value, onChange, onDone, onReady });
  useEffect(() => {
    latest.current = { value, onChange, onDone, onReady };
  });

  useEffect(() => {
    let cancelled = false;
    let element: MathfieldElement | null = null;
    let release: void | (() => void);
    import("mathlive").then(({ MathfieldElement: Field }) => {
      if (cancelled || !host.current) return;
      Field.fontsDirectory = null; // bundled through fonts.css
      Field.soundsDirectory = null;
      element = new Field();
      const input = element;
      input.value = latest.current.value;
      host.current.append(input);
      input.mathVirtualKeyboardPolicy = "manual"; // the app has its own keyboard
      input.smartFence = true;
      input.menuItems = [];
      input.setAttribute("aria-label", "Equation");
      const changed = () => latest.current.onChange(input.value);
      input.addEventListener("input", () => {
        convert(input);
        changed();
      });
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        latest.current.onDone?.();
      });
      const target: KeyboardTarget = {
        insert: (latex) => {
          input.insert(latex.replace(/#\?/g, "\\placeholder{}"), { format: "latex", focus: true, selectionMode: "placeholder" });
          convert(input);
          changed();
        },
        clear: () => {
          input.setValue("", { silenceNotifications: true });
          input.focus();
          changed();
        },
        command: (name) => {
          input.executeCommand(name);
          input.focus();
          changed();
        },
        done: () => latest.current.onDone?.(),
      };
      input.addEventListener("focusin", () => raiseKeyboard(target));
      field.current = input;
      release = latest.current.onReady?.(target);
      requestAnimationFrame(() => input.focus());
    }).catch(() => setFailed(true));
    return () => {
      cancelled = true;
      release?.();
      element?.remove();
      field.current = null;
    };
  }, []);

  // Outside changes, such as a slider rewriting "a = 2".
  useEffect(() => {
    const element = field.current;
    if (element && element.value !== value) element.setValue(value, { silenceNotifications: true });
  }, [value]);

  return (
    <>
      <div ref={host} className="math-host min-w-0 flex-1" />
      {failed && <p role="alert" className="text-xs text-red-500">The equation editor couldn’t load. Reload the page.</p>}
    </>
  );
}
