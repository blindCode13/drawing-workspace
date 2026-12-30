"use client";

import { useEffect } from "react";
import type { DrawingEngine, ToolId } from "@/engine";
import { ACTIONS, comboOf, getSettings, shortcutFor, type ActionId } from "@/features/settings/settings";

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "MATH-FIELD" ||
    (target instanceof HTMLInputElement && ["text", "search", "number"].includes(target.type))
  );
}

function run(engine: DrawingEngine, id: ActionId): void {
  if (id === "undo") engine.undo();
  else if (id === "redo") engine.redo();
  else if (id === "selectAll") engine.selectAll();
  else if (id === "copy") engine.copySelection();
  else if (id === "paste") engine.paste();
  else if (id === "cut") engine.cutSelection();
  else if (id === "duplicate") engine.duplicateSelection();
  else if (id === "group") engine.toggleGroup();
  else if (id === "delete") engine.deleteSelection();
  else if (id === "forward") engine.arrange("forward");
  else if (id === "backward") engine.arrange("backward");
  else engine.setTool(id as ToolId);
}

/** Global shortcuts, as set in Preferences. Escape cancels; Tab is disabled. */
export function useWorkspaceShortcuts(engine: DrawingEngine): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // A dialog (such as shortcut recording) owns the keyboard while open.
      if (isTextEntry(event.target) || document.querySelector("[data-dialog]")) return;
      if (event.key === "Tab") return event.preventDefault();
      if (event.key === "Escape") return engine.escape();

      let combo = comboOf(event);
      if (!combo) return;
      if (combo === "Backspace") combo = "Delete";
      if (combo === "Ctrl+Y") combo = "Ctrl+Shift+Z";
      const settings = getSettings();
      const action = ACTIONS.find((a) => shortcutFor(settings, a.id) === combo);
      if (!action) return;
      // Ctrl+V must reach the browser, which then fires the paste event with any picture.
      if (action.id === "paste" && combo === "Ctrl+V") return;
      event.preventDefault();
      run(engine, action.id);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [engine]);
}
