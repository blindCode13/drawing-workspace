"use client";

import { ChevronDown, LayoutDashboard, LayoutGrid, List, Moon, Plus, Search, Star, Sun, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readBoardFile, type DrawingEngine } from "@/engine";
import { createBoard, deleteBoard, duplicateBoard, markOpened, renameBoard, updateBoard, useBoards, type Board } from "@/features/boards/boards";
import { ExportDialog } from "@/features/export/ExportDialog";
import { openExport, useExportRequest } from "@/features/export/exportStore";
import { ProfileDialog } from "@/features/menus/Dialogs";
import { updateSettings, useSettings } from "@/features/settings/settings";
import { card, Dialog, field, MenuList, MenuRow, useClickPanel } from "@/features/ui/kit";
import { Floating } from "@/features/ui/motion";
import { BoardMenu, type BoardActions } from "./BoardMenu";
import { BoardPreview } from "./BoardPreview";
import { loadBoard } from "./loadBoard";

const SORTS = {
  opened: { label: "Last opened", compare: (a: Board, b: Board) => (b.openedAt ?? 0) - (a.openedAt ?? 0) },
  edited: { label: "Last edited", compare: (a: Board, b: Board) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0) },
  name: { label: "Name", compare: (a: Board, b: Board) => a.name.localeCompare(b.name, undefined, { numeric: true }) },
};
type Sort = keyof typeof SORTS;

function when(time?: number): string {
  if (!time) return "—";
  const date = new Date(time);
  if (date.toDateString() === new Date().toDateString()) return "Today";
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year });
}

/** Columns appear as the screen widens; the name and menu are always there. */
const COLUMNS = "grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_110px_110px_2rem] lg:grid-cols-[minmax(0,1fr)_80px_130px_130px_2rem]";

function NavItem({ label, icon, active, onClick }: { label: string; icon: ReactNode; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[13px] ${active ? "bg-zinc-200 font-semibold" : "text-zinc-700 hover:bg-zinc-100"}`}>
      {icon}
      {label}
    </button>
  );
}

function SortMenu({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  const { open, setOpen, anchor } = useClickPanel();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={(node) => { anchor.current = node; setElement(node); }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-3 text-[13px] hover:bg-zinc-100">
        {SORTS[value].label} <ChevronDown size={14} />
      </button>
      <Floating anchor={element} open={open} side="bottom" className={card}>
        <div role="menu" className="w-44 p-1.5">
          <MenuList>
            {(Object.keys(SORTS) as Sort[]).map((id) => (
              <MenuRow key={id} label={SORTS[id].label} hint={id === value ? "✓" : ""} onClick={() => { onChange(id); setOpen(false); }} />
            ))}
          </MenuList>
        </div>
      </Floating>
    </div>
  );
}

/** The home screen: every board, and everything that is done to a whole board. */
export function Dashboard() {
  const router = useRouter();
  const boards = useBoards();
  const settings = useSettings();
  const [starredOnly, setStarredOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("opened");
  const [grid, setGrid] = useState(false);
  const [renaming, setRenaming] = useState<Board | null>(null);
  const [removing, setRemoving] = useState<Board | null>(null);
  const [exporting, setExporting] = useState<DrawingEngine | null>(null);
  const exportRequest = useExportRequest();
  const [profile, setProfile] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  const owner = settings.profile.name.trim() || "You";
  const open = (id: string) => router.push(`/board/${id}`);
  const fail = (message: string) => () => setError(message);
  const create = () => void createBoard().then(open, fail("The board couldn’t be created: storage is full or blocked."));

  const actions: BoardActions = {
    open: (board) => open(board.id),
    rename: setRenaming,
    star: (board) => updateBoard(board.id, { starred: !board.starred }),
    duplicate: (board) => void duplicateBoard(board).catch(fail("The board couldn’t be duplicated: storage is full or blocked.")),
    export: (board) =>
      void loadBoard(board.id).then((engine) => {
        markOpened(board.id); // the export is named after the current board
        setExporting(engine);
        openExport({ scope: "board" });
      }, fail("That board couldn’t be read.")),
    remove: setRemoving,
  };

  const importFile = (file: File | undefined) => {
    if (!file) return;
    setError("");
    file
      .text()
      .then((text) => {
        const board = readBoardFile(JSON.parse(text));
        return createBoard(board.name ?? file.name.replace(/\.json$/i, ""), JSON.stringify(board));
      })
      .catch((e: Error) => setError(e instanceof SyntaxError ? "That file isn’t valid JSON." : e.message || "Import failed"));
  };

  const shown = (boards ?? [])
    .filter((b) => (!starredOnly || b.starred) && b.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(SORTS[sort].compare);
  const themeLabel = settings.theme === "dark" ? "Light theme" : "Dark theme";
  const toggleTheme = () => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" });
  const ThemeIcon = settings.theme === "dark" ? Sun : Moon;
  const avatar = (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-[#fff]" style={{ background: settings.profile.color }}>
      {owner[0].toUpperCase()}
    </span>
  );
  const view = (value: boolean, label: string, icon: ReactNode) => (
    <button type="button" aria-label={label} title={label} aria-pressed={grid === value} onClick={() => setGrid(value)}
      className={`flex h-9 w-9 items-center justify-center rounded-xl ${grid === value ? "bg-zinc-200" : "text-zinc-500 hover:bg-zinc-100"}`}>
      {icon}
    </button>
  );
  const star = (board: Board) => board.starred && <Star size={12} aria-label="Starred" className="shrink-0 fill-current text-zinc-500" />;

  return (
    <div className="flex h-dvh bg-white text-zinc-900">
      <nav aria-label="Dashboard" className="hidden w-60 shrink-0 flex-col gap-1 p-4 md:flex">
        <div className="mb-4 flex items-center justify-between gap-2 px-2">
          <span className="text-sm font-semibold tracking-tight">Drawing Workspace</span>
          <button type="button" aria-label="New board" title="New board" onClick={create}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-white hover:bg-zinc-700">
            <Plus size={18} />
          </button>
        </div>
        <NavItem label="All boards" icon={<LayoutDashboard size={16} />} active={!starredOnly} onClick={() => setStarredOnly(false)} />
        <NavItem label="Starred" icon={<Star size={16} />} active={starredOnly} onClick={() => setStarredOnly(true)} />
        <div className="mt-auto flex items-center gap-1 border-t border-zinc-200 pt-3">
          <button type="button" onClick={() => setProfile(true)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 hover:bg-zinc-100">
            {avatar}
            <span className="truncate text-[13px] font-semibold">{owner}</span>
          </button>
          <button type="button" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-zinc-100">
            <ThemeIcon size={16} />
          </button>
        </div>
      </nav>

      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto border-zinc-200 bg-zinc-50 md:my-2 md:rounded-l-3xl md:border md:border-r-0">
        <header className="flex items-center justify-end gap-2 p-3">
          <span className="mr-auto text-sm font-semibold md:hidden">Drawing Workspace</span>
          <button type="button" aria-label={themeLabel} onClick={toggleTheme} className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-zinc-100 md:hidden">
            <ThemeIcon size={16} />
          </button>
          <button type="button" aria-label="Profile" onClick={() => setProfile(true)} className="md:hidden">{avatar}</button>
          <button type="button" aria-label="Import board" title="Import board" onClick={() => picker.current?.click()}
            className="hidden h-9 items-center gap-2 rounded-xl bg-zinc-100 px-3 text-[13px] font-medium hover:bg-zinc-200 md:flex">
            <Upload size={15} /> Import
          </button>
          <button type="button" onClick={create}
            className="hidden h-9 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-[13px] font-medium text-white hover:bg-zinc-700 md:flex">
            <Plus size={15} /> New board
          </button>
        </header>

        <div className="mx-auto w-full max-w-5xl px-4 pb-24 md:px-6 md:pb-8">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{starredOnly ? "Starred" : "Boards"}</h1>

          <div className="mt-3 flex gap-1 md:hidden">
            <NavItem label="All" icon={<LayoutDashboard size={15} />} active={!starredOnly} onClick={() => setStarredOnly(false)} />
            <NavItem label="Starred" icon={<Star size={15} />} active={starredOnly} onClick={() => setStarredOnly(true)} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="flex h-9 w-full items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 sm:w-64">
              <Search size={15} className="shrink-0 text-zinc-400" />
              <input aria-label="Search boards" placeholder="Search boards" value={query} onChange={(e) => setQuery(e.target.value)}
                className="min-w-0 flex-1 select-text bg-transparent text-[13px] outline-none" />
              {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={14} /></button>}
            </label>
            <div className="ml-auto flex items-center gap-1">
              <SortMenu value={sort} onChange={setSort} />
              {view(true, "Grid view", <LayoutGrid size={16} />)}
              {view(false, "List view", <List size={16} />)}
            </div>
          </div>

          {error && <p role="alert" className="mt-3 text-[13px] text-red-500">{error}</p>}

          {boards && !shown.length && (
            <p className="py-16 text-center text-[13px] text-zinc-500">
              {query ? "No board matches that name." : starredOnly ? "Star a board from its menu to keep it here." : "No boards yet. Create one to start drawing."}
            </p>
          )}

          {!grid && !!shown.length && (
            <div className="mt-4">
              <div className={`${COLUMNS} hidden px-2 pb-2 text-xs font-semibold text-zinc-500 md:grid`}>
                <span>Name</span>
                <span className="hidden lg:block">Pages</span>
                <span>Last opened</span>
                <span>Owner</span>
                <span />
              </div>
              <ul>
                {shown.map((board) => (
                  <li key={board.id} className={`anim-row ${COLUMNS} relative rounded-xl border-b border-zinc-200 px-2 py-3 hover:bg-zinc-100`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <LayoutDashboard size={16} className="shrink-0 text-zinc-500" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          {/* The link stretches over the whole row. */}
                          <Link href={`/board/${board.id}`} className="truncate text-sm font-semibold after:absolute after:inset-0">{board.name}</Link>
                          {star(board)}
                        </span>
                        <span className="block text-xs text-zinc-500">Edited {when(board.updatedAt)}</span>
                      </span>
                    </div>
                    <span className="hidden text-xs text-zinc-500 lg:block">{board.pages ?? 1}</span>
                    <span className="hidden text-xs text-zinc-500 md:block">{when(board.openedAt)}</span>
                    <span className="hidden truncate text-xs text-zinc-500 md:block">{owner}</span>
                    <BoardMenu board={board} actions={actions} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {grid && (
            <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {shown.map((board) => (
                <li key={board.id} className="anim-row relative rounded-2xl border border-zinc-200 bg-white p-2 hover:border-zinc-400">
                  <BoardPreview board={board} />
                  <div className="mt-2 flex items-center gap-1 pl-1">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <Link href={`/board/${board.id}`} className="truncate text-[13px] font-semibold after:absolute after:inset-0">{board.name}</Link>
                        {star(board)}
                      </span>
                      <span className="block text-xs text-zinc-500">Edited {when(board.updatedAt)}</span>
                    </span>
                    <BoardMenu board={board} actions={actions} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* On a phone the two main actions sit under the thumb. */}
        <div className="fixed bottom-4 right-4 z-20 flex gap-2 md:hidden">
          <button type="button" aria-label="Import board" onClick={() => picker.current?.click()} className={`flex h-12 w-12 items-center justify-center ${card}`}>
            <Upload size={18} />
          </button>
          <button type="button" onClick={create} className="flex h-12 items-center gap-2 rounded-2xl bg-zinc-900 px-4 text-[13px] font-medium text-white shadow-xl">
            <Plus size={18} /> New board
          </button>
        </div>
      </main>

      <Dialog open={!!renaming} title="Rename board" onClose={() => setRenaming(null)}>
        <form className="flex flex-col gap-3" onSubmit={(e) => {
          e.preventDefault();
          renameBoard(renaming!.id, String(new FormData(e.currentTarget).get("name")));
          setRenaming(null);
        }}>
          <input name="name" aria-label="Board name" autoFocus defaultValue={renaming?.name} className={`${field} select-text`} />
          <button type="submit" className="h-10 rounded-xl bg-zinc-900 text-[13px] font-medium text-white hover:bg-zinc-700">Save</button>
        </form>
      </Dialog>
      <Dialog open={!!removing} title="Delete board" onClose={() => setRemoving(null)}>
        <p className="text-[13px] text-zinc-500">“{removing?.name}” and everything on it will be deleted. This can’t be undone.</p>
        <button type="button" className="h-10 rounded-xl bg-red-600 text-[13px] font-medium text-[#fff] hover:bg-red-700"
          onClick={() => {
            void deleteBoard(removing!.id).catch(fail("The board couldn’t be deleted."));
            setRemoving(null);
          }}>
          Delete
        </button>
      </Dialog>
      <ProfileDialog open={profile} onClose={() => setProfile(false)} />
      {exporting && exportRequest && <ExportDialog engine={exporting} />}
      <input ref={picker} type="file" accept=".json,application/json" hidden aria-label="Board file"
        onChange={(e) => {
          importFile(e.target.files?.[0]);
          e.target.value = "";
        }} />
    </div>
  );
}
