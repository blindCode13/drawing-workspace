"use client";

import { useState } from "react";
import { ColorPicker } from "@/features/color/ColorControls";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import type { DrawingEngine, ModifierKey } from "@/engine";
import { ACTIONS, comboOf, shortcutFor, updateSettings, useSettings, type ActionId } from "@/features/settings/settings";
import { Dialog, field, heading } from "@/features/ui/kit";

/** CSS pixels per unit. */
const UNITS = { mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pt: 96 / 72, px: 1 };
type Unit = keyof typeof UNITS;

/** Portrait sizes in millimetres. */
const PRESETS: [string, number, number][] = [
  ["A0", 841, 1189], ["A1", 594, 841], ["A2", 420, 594], ["A3", 297, 420], ["A4", 210, 297],
  ["A5", 148, 210], ["A6", 105, 148], ["Letter", 215.9, 279.4], ["Legal", 215.9, 355.6],
];

const choice = "rounded-xl bg-zinc-100 px-3 py-2 text-[13px] hover:bg-zinc-200";
const primary = "h-10 rounded-xl bg-zinc-200 px-4 text-[13px] font-medium text-zinc-900 hover:bg-zinc-300";

/** Name, size and background of one page. */
export function PageSetupDialog({ engine, pageId, onClose }: { engine: DrawingEngine; pageId: string | null; onClose: () => void }) {
  const [shown, setShown] = useState(pageId);
  if (pageId && pageId !== shown) setShown(pageId);
  return (
    <Dialog open={!!pageId} title="Page setup" onClose={onClose}>
      {shown && <PageSetup key={shown} engine={engine} pageId={shown} onClose={onClose} />}
    </Dialog>
  );
}

function PageSetup({ engine, pageId, onClose }: { engine: DrawingEngine; pageId: string; onClose: () => void }) {
  const state = useEngineState(engine);
  const page = state.pages.find((p) => p.id === pageId);
  const [landscape, setLandscape] = useState(!!page?.size && page.size.width > page.size.height);
  const [unit, setUnit] = useState<Unit>("mm");
  const [width, setWidth] = useState("210");
  const [height, setHeight] = useState("297");
  const apply = (w: number, h: number, label: string) => engine.updatePage(pageId, { size: { width: w, height: h, label } });
  const w = Number(width) * UNITS[unit];
  const h = Number(height) * UNITS[unit];
  const valid = w >= 16 && h >= 16 && w <= 20000 && h <= 20000;
  const active = (label: string) => (page?.size?.label === label ? " ring-2 ring-zinc-400" : "");
  if (!page) return null;

  return (
    <>
      <label className="flex flex-col gap-1.5 text-[13px]">
        Name
        <input type="text" defaultValue={page.name} className={field}
          onBlur={(e) => e.target.value.trim() && engine.updatePage(pageId, { name: e.target.value.trim() })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
      </label>

      <span className={heading}>Size</span>
      <div className="flex rounded-xl bg-zinc-100 p-1">
        {[false, true].map((v) => (
          <button key={String(v)} type="button" aria-pressed={landscape === v} onClick={() => setLandscape(v)}
            className={`flex-1 rounded-lg py-1.5 text-[13px] ${landscape === v ? "bg-white shadow-sm" : "text-zinc-500"}`}>
            {v ? "Landscape" : "Portrait"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-2">
        <button type="button" className={choice + (page.size ? "" : " ring-2 ring-zinc-400")} onClick={() => engine.updatePage(pageId, { size: null })}>
          Infinite
        </button>
        {PRESETS.map(([label, pw, ph]) => (
          <button key={label} type="button" className={choice + active(label)} title={`${pw} × ${ph} mm`}
            onClick={() => apply((landscape ? ph : pw) * UNITS.mm, (landscape ? pw : ph) * UNITS.mm, label)}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input aria-label="Page width" type="number" value={width} onChange={(e) => setWidth(e.target.value)} className={`${field} w-0 flex-1`} />
        <span className="text-zinc-400">×</span>
        <input aria-label="Page height" type="number" value={height} onChange={(e) => setHeight(e.target.value)} className={`${field} w-0 flex-1`} />
        <select aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={field}>
          {Object.keys(UNITS).map((u) => <option key={u}>{u}</option>)}
        </select>
        <button type="button" disabled={!valid} className={`${choice} disabled:opacity-40`} onClick={() => apply(w, h, `${width}×${height} ${unit}`)}>
          Set
        </button>
      </div>

      <span className={heading}>Background</span>
      <div className="flex items-center justify-between">
        {pageId === state.activePageId ? (
          <ColorPicker engine={engine} value={state.background ?? "#ffffff"} onChange={(c) => engine.updatePage(pageId, { background: c })} />
        ) : (
          <ColorPicker engine={engine} value="#ffffff" onChange={(c) => engine.updatePage(pageId, { background: c })} />
        )}
        <button type="button" className={choice} onClick={() => engine.updatePage(pageId, { background: null })}>Default</button>
      </div>
      <button type="button" className={primary} onClick={onClose}>Done</button>
    </>
  );
}

const MODIFIERS: [ModifierKey, string][] = [["shiftKey", "Shift"], ["altKey", "Alt"], ["ctrlKey", "Ctrl"]];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings();
  const [recording, setRecording] = useState<ActionId | null>(null);

  const assign = (id: ActionId, combo: string) => {
    const shortcuts = { ...settings.shortcuts, [id]: combo };
    // A key can only do one thing.
    for (const other of ACTIONS) if (other.id !== id && shortcutFor(settings, other.id) === combo) shortcuts[other.id] = "";
    updateSettings({ shortcuts });
  };

  return (
    <Dialog open={open} title="Shortcuts" onClose={onClose}>
      <span className={heading}>Held keys</span>
      {([["ratio", "Keep ratio"], ["center", "Resize from center"], ["multi", "Pick several points"]] as const).map(([id, label]) => (
        <label key={id} className="flex items-center justify-between text-[13px]">
          {label}
          <select value={settings.modifiers[id]} className={field}
            onChange={(e) => updateSettings({ modifiers: { ...settings.modifiers, [id]: e.target.value as ModifierKey } })}>
            {MODIFIERS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      ))}
      <span className={heading}>Actions</span>
      {ACTIONS.map((action) => (
        <div key={action.id} className="flex items-center justify-between text-[13px]">
          {action.label}
          <button
            type="button"
            aria-label={`Change shortcut for ${action.label}`}
            className={`min-w-28 rounded-lg px-3 py-1.5 text-xs ${recording === action.id ? "bg-zinc-200 text-zinc-900" : "bg-zinc-100 hover:bg-zinc-200"}`}
            onClick={() => setRecording(action.id)}
            onBlur={() => setRecording(null)}
            onKeyDown={(e) => {
              if (recording !== action.id) return;
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") return setRecording(null);
              const combo = comboOf(e.nativeEvent);
              if (!combo) return;
              assign(action.id, combo);
              setRecording(null);
            }}
          >
            {recording === action.id ? "Press keys…" : shortcutFor(settings, action.id) || "Not set"}
          </button>
        </div>
      ))}
      <button type="button" className={choice} onClick={() => updateSettings({ shortcuts: {} })}>Reset to defaults</button>
    </Dialog>
  );
}

export function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile } = useSettings();
  return (
    <Dialog open={open} title="Profile" onClose={onClose}>
      <label className="flex flex-col gap-1.5 text-[13px]">
        Display name
        <input type="text" autoFocus value={profile.name} placeholder="Your name" className={field}
          onChange={(e) => updateSettings({ profile: { ...profile, name: e.target.value } })} />
      </label>
      <div className="flex gap-2">
        {["#6c63ff", "#ef4444", "#f97316", "#22c55e", "#0ea5e9", "#db2777"].map((color) => (
          <button key={color} type="button" aria-label={`Avatar color ${color}`} aria-pressed={profile.color === color}
            onClick={() => updateSettings({ profile: { ...profile, color } })}
            className="h-8 w-8 rounded-full aria-pressed:ring-2 aria-pressed:ring-zinc-400 aria-pressed:ring-offset-2 aria-pressed:ring-offset-white"
            style={{ background: color }} />
        ))}
      </div>
      <p className="text-xs text-zinc-400">Saved in this browser only.</p>
      <button type="button" className={primary} onClick={onClose}>Done</button>
    </Dialog>
  );
}
