"use client";

import {
  Copy, Download, FilePlus2, Keyboard, LayoutGrid, Maximize, MoreVertical, Moon, Ruler,
  Settings2, SquareDashed, Sun, Trash2, Undo2, Upload, User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { readBoardFile, type DrawingEngine } from "@/engine";
import { createBoard, deleteCurrentBoard, openBoard, readBoards, renameBoard } from "@/features/boards/boards";
import { openExport } from "@/features/export/exportStore";
import { useSettings, updateSettings } from "@/features/settings/settings";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card, MenuList, MenuRow } from "@/features/ui/kit";
import { usePresence } from "@/features/ui/motion";
import { PageSetupDialog, ProfileDialog, ShortcutsDialog } from "./Dialogs";

type Open = "page" | "shortcuts" | "profile" | null;

/** Board name with the Board, View and Preferences menus. */
export function MainMenu({ engine }: { engine: DrawingEngine }) {
  const state = useEngineState(engine);
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<Open>(null);
  const [boards, setBoards] = useState({ current: "main", list: [{ id: "main", name: "Board 1" }] });
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const menu = usePresence(open);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setBoards(readBoards()));
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [engine, open]);

  const name = boards.list.find((b) => b.id === boards.current)?.name ?? "Board";
  const show = (d: Open) => {
    setOpen(false);
    setDialog(d);
  };
  const importBoard = (file: File | undefined) => {
    if (!file) return;
    setError("");
    file
      .text()
      .then((text) => {
        const board = readBoardFile(JSON.parse(text));
        // Imported as a new board, so the open one is left as it is.
        return createBoard(JSON.stringify(board), board.name ?? file.name.replace(/\.json$/i, ""));
      })
      .catch((e: Error) => setError(e instanceof SyntaxError ? "That file isn't valid JSON." : e.message || "Import failed"));
  };
  const initial = settings.profile.name.trim()[0]?.toUpperCase();

  return (
    <div ref={ref} className="pointer-events-auto relative">
      <div className={`flex h-11 items-center gap-2 pl-3 pr-1.5 ${card}`}>
        {initial && (
          <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-[#fff]" style={{ background: settings.profile.color }}>
            {initial}
          </span>
        )}
        <span className="text-sm font-semibold tracking-tight">Drawing Workspace</span>
        <span className="text-xs text-zinc-400">{name}</span>
        <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-zinc-100">
          <MoreVertical size={16} />
        </button>
      </div>
      {error && <p role="alert" className={`mt-2 px-3 py-2 text-xs text-red-500 ${card}`}>{error}</p>}

      {menu.mounted && (
        <MenuList>
        <div role="menu" className={`${menu.motion} origin-top-left absolute left-0 top-13 z-50 w-52 p-1.5 ${card}`}>
          <MenuRow icon={<LayoutGrid size={15} />} label="Board">
            <MenuRow icon={<LayoutGrid size={15} />} label="Boards">
              <div className="px-1.5 pb-1.5">
                <input aria-label="Board name" defaultValue={name} key={name}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) return;
                    renameBoard(e.target.value.trim());
                    setBoards(readBoards());
                  }}
                  className="h-8 w-full rounded-lg bg-zinc-100 px-2 text-[13px] outline-none focus:ring-2 focus:ring-zinc-400" />
              </div>
              {boards.list.map((b) => (
                <MenuRow key={b.id} label={b.name} hint={b.id === boards.current ? "✓" : ""} onClick={() => b.id !== boards.current && openBoard(b.id)} />
              ))}
              <MenuRow icon={<Trash2 size={15} />} label="Delete this board" danger disabled={boards.list.length < 2} onClick={() => void deleteCurrentBoard()} />
            </MenuRow>
            <MenuRow icon={<FilePlus2 size={15} />} label="Create another" onClick={() => void createBoard()} />
            <MenuRow icon={<SquareDashed size={15} />} label="Page setup" onClick={() => show("page")} />
            <MenuRow icon={<Upload size={15} />} label="Import board" onClick={() => { setOpen(false); picker.current?.click(); }} />
            <MenuRow icon={<Download size={15} />} label="Export board" onClick={() => { setOpen(false); openExport({ scope: "board" }); }} />
            <MenuRow icon={<Copy size={15} />} label="Duplicate" onClick={() => void createBoard(JSON.stringify(engine.exportDocument()))} />
          </MenuRow>

          <MenuRow icon={<Ruler size={15} />} label="View">
            <MenuRow label="Grid" checked={state.showGrid} onClick={() => engine.toggleGrid()} />
            <MenuRow label="Snap to grid" checked={state.snapToGrid} onClick={() => engine.toggleSnap()} />
            <MenuRow label="Dimension guides" checked={settings.rulers} onClick={() => updateSettings({ rulers: !settings.rulers })} />
            <MenuRow icon={<Undo2 size={15} />} label="Undo & redo" checked={settings.showHistory} onClick={() => updateSettings({ showHistory: !settings.showHistory })} />
            <MenuRow icon={<Maximize size={15} />} label="Full screen" onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen();
            }} />
          </MenuRow>

          <MenuRow icon={<Settings2 size={15} />} label="Preferences">
            <MenuRow icon={<Keyboard size={15} />} label="Shortcuts" onClick={() => show("shortcuts")} />
            <MenuRow icon={<User size={15} />} label="Profile" onClick={() => show("profile")} />
            <MenuRow icon={settings.theme === "dark" ? <Moon size={15} /> : <Sun size={15} />} label="Theme">
              <MenuRow icon={<Sun size={15} />} label="Light" hint={settings.theme === "light" ? "✓" : ""} onClick={() => updateSettings({ theme: "light" })} />
              <MenuRow icon={<Moon size={15} />} label="Dark" hint={settings.theme === "dark" ? "✓" : ""} onClick={() => updateSettings({ theme: "dark" })} />
            </MenuRow>
          </MenuRow>
        </div>
        </MenuList>
      )}

      <PageSetupDialog engine={engine} pageId={dialog === "page" ? state.activePageId : null} onClose={() => setDialog(null)} />
      <ShortcutsDialog open={dialog === "shortcuts"} onClose={() => setDialog(null)} />
      <ProfileDialog open={dialog === "profile"} onClose={() => setDialog(null)} />
      <input ref={picker} type="file" accept=".json,application/json" hidden aria-label="Board file"
        onChange={(e) => {
          importBoard(e.target.files?.[0]);
          e.target.value = "";
        }} />
    </div>
  );
}
