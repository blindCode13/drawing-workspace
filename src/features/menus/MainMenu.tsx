"use client";

import {
  ChevronLeft, Download, Keyboard, LayoutGrid, Maximize, MoreVertical, Moon, Ruler,
  Settings2, SquareDashed, Sun, Undo2, User,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { DrawingEngine } from "@/engine";
import { renameBoard, useBoards } from "@/features/boards/boards";
import { openExport } from "@/features/export/exportStore";
import type { Corner } from "@/features/layout/arrange";
import { useSettings, updateSettings } from "@/features/settings/settings";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card, MenuList, MenuRow } from "@/features/ui/kit";
import { usePresence } from "@/features/ui/motion";
import { PageSetupDialog, ProfileDialog, ShortcutsDialog } from "./Dialogs";

type Open = "page" | "shortcuts" | "profile" | null;

/** Board name with the Board, View and Preferences menus. Boards are managed on the dashboard. */
export function MainMenu({ engine, boardId, corner, compact }: {
  engine: DrawingEngine; boardId: string; corner: Corner;
  /** Phones drop the app name. */
  compact: boolean;
}) {
  const state = useEngineState(engine);
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<Open>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menu = usePresence(open);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  const name = useBoards()?.find((b) => b.id === boardId)?.name ?? "Board";
  const show = (d: Open) => {
    setOpen(false);
    setDialog(d);
  };
  const initial = settings.profile.name.trim()[0]?.toUpperCase();
  // The menu opens away from the corner it sits in.
  const right = corner.endsWith("right");
  const up = corner.startsWith("bottom");

  return (
    <div ref={ref} className="pointer-events-auto relative">
      <div className={`flex h-11 items-center gap-2 px-1.5 ${card}`}>
        <Link href="/" aria-label="All boards" title="All boards"
          className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-zinc-100">
          <ChevronLeft size={17} />
        </Link>
        {initial && !compact && (
          <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-[#fff]" style={{ background: settings.profile.color }}>
            {initial}
          </span>
        )}
        {!compact && <span className="text-sm font-semibold tracking-tight">Drawing Workspace</span>}
        <span className={`truncate ${compact ? "max-w-24 text-[13px] font-medium" : "max-w-40 text-xs text-zinc-400"}`}>{name}</span>
        <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-zinc-100">
          <MoreVertical size={16} />
        </button>
      </div>
      {menu.mounted && (
        <MenuList>
        <div role="menu" className={`${menu.motion} absolute z-50 w-52 max-sm:w-44 p-1.5 ${card} ${right ? "right-0" : "left-0"} ${up ? "bottom-13" : "top-13"} ${
          up ? (right ? "origin-bottom-right" : "origin-bottom-left") : right ? "origin-top-right" : "origin-top-left"
        }`}>
          <MenuRow icon={<LayoutGrid size={15} />} label="Board">
            <div className="px-1.5 pb-1.5">
              <input aria-label="Board name" defaultValue={name} key={name} size={1}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                onBlur={(e) => renameBoard(boardId, e.target.value)}
                className="h-8 w-full rounded-lg bg-zinc-100 px-2 text-[13px] outline-none focus:ring-2 focus:ring-zinc-400" />
            </div>
            <MenuRow icon={<SquareDashed size={15} />} label="Page setup" onClick={() => show("page")} />
            <MenuRow icon={<Download size={15} />} label="Export board" onClick={() => { setOpen(false); openExport({ scope: "board" }); }} />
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
    </div>
  );
}
