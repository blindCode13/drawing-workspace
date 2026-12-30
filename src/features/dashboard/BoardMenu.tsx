"use client";

import { Copy, Download, MoreHorizontal, Pencil, SquareArrowOutUpRight, Star, StarOff, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Board } from "@/features/boards/boards";
import { card, MenuList, MenuRow, useClickPanel } from "@/features/ui/kit";
import { Floating } from "@/features/ui/motion";

export interface BoardActions {
  open: (board: Board) => void;
  rename: (board: Board) => void;
  star: (board: Board) => void;
  duplicate: (board: Board) => void;
  export: (board: Board) => void;
  remove: (board: Board) => void;
}

/** The three-dot menu every board carries. */
export function BoardMenu({ board, actions }: { board: Board; actions: BoardActions }) {
  const { open, setOpen, anchor } = useClickPanel();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const run = (action: (board: Board) => void) => () => {
    setOpen(false);
    action(board);
  };
  return (
    <div ref={(node) => { anchor.current = node; setElement(node); }} className="relative z-10 shrink-0">
      <button type="button" aria-label={`Options for ${board.name}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 ${open ? "bg-zinc-200 text-zinc-900" : ""}`}>
        <MoreHorizontal size={17} />
      </button>
      <Floating anchor={element} open={open} side="bottom" className={card}>
        <div role="menu" className="w-48 p-1.5">
          <MenuList>
            <MenuRow icon={<SquareArrowOutUpRight size={15} />} label="Open" onClick={run(actions.open)} />
            <MenuRow icon={<Pencil size={15} />} label="Rename" onClick={run(actions.rename)} />
            <MenuRow icon={board.starred ? <StarOff size={15} /> : <Star size={15} />} label={board.starred ? "Unstar" : "Star"} onClick={run(actions.star)} />
            <MenuRow icon={<Copy size={15} />} label="Duplicate" onClick={run(actions.duplicate)} />
            <MenuRow icon={<Download size={15} />} label="Export" onClick={run(actions.export)} />
            <MenuRow icon={<Trash2 size={15} />} label="Delete" danger onClick={run(actions.remove)} />
          </MenuList>
        </div>
      </Floating>
    </div>
  );
}
