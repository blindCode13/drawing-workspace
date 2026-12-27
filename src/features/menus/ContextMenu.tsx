"use client";

import {
  BringToFront, ClipboardPaste, Copy, Download, CopyPlus, Grid3x3, Group, Lock, LockOpen,
  Magnet, Maximize, MoveDown, MoveUp, Scissors, SendToBack, SquareDashedMousePointer, Trash2, Ungroup,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DrawingEngine } from "@/engine";
import { openExport } from "@/features/export/exportStore";
import { MenuList, MenuRow } from "@/features/ui/kit";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { usePresence } from "@/features/ui/motion";

interface Item {
  label: string;
  Icon: LucideIcon;
  keys?: string;
  disabled?: boolean;
  checked?: boolean;
  danger?: boolean;
  run?: () => void;
  children?: Item[];
}

function Row({ item, onDone }: { item: Item; onDone: () => void }) {
  const { Icon } = item;
  return (
    <MenuRow icon={<Icon size={16} strokeWidth={1.8} />} label={item.label} hint={item.checked ? "✓" : item.keys}
      disabled={item.disabled} danger={item.danger}
      onClick={() => {
        item.run?.();
        onDone();
      }}>
      {item.children?.map((child) => <Row key={child.label} item={child} onDone={onDone} />)}
    </MenuRow>
  );
}

/** Right-click menu: short on empty canvas, expanded when something is selected. */
export function ContextMenu({ engine }: { engine: DrawingEngine }) {
  const state = useEngineState(engine);
  const { contextMenu: menu, selectionInfo: info } = state;
  // The last menu is remembered so it can fade out where it was.
  const [shown, setShown] = useState(menu);
  if (menu && menu !== shown) setShown(menu);
  const { mounted, motion } = usePresence(!!menu);
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    const area = element?.offsetParent;
    if (!menu || !element || !area) return;
    // Keep the menu (and room for its submenu) on screen.
    setPosition({
      left: Math.max(8, Math.min(menu.x, area.clientWidth - element.offsetWidth - 200)),
      top: Math.max(8, Math.min(menu.y, area.clientHeight - element.offsetHeight - 8)),
    });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) engine.closeContextMenu();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") engine.closeContextMenu();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [engine, menu]);

  if (!mounted || !shown) return null;

  const paste: Item = { label: "Paste", Icon: ClipboardPaste, keys: "Ctrl V", disabled: !state.hasClipboard, run: () => engine.pasteAtMenu() };
  const view: Item[] = [
    { label: "Show grid", Icon: Grid3x3, checked: state.showGrid, run: () => engine.toggleGrid() },
    { label: "Snap to grid", Icon: Magnet, checked: state.snapToGrid, run: () => engine.toggleSnap() },
  ];
  const sections: Item[][] = shown.onObject
    ? [
        [
          { label: "Cut", Icon: Scissors, keys: "Ctrl X", disabled: info.locked, run: () => engine.cutSelection() },
          { label: "Copy", Icon: Copy, keys: "Ctrl C", run: () => engine.copySelection() },
          paste,
          { label: "Duplicate", Icon: CopyPlus, keys: "Ctrl D", run: () => engine.duplicateSelection() },
        ],
        [
          ...(info.canGroup || info.grouped
            ? [{ label: info.grouped ? "Ungroup" : "Group", Icon: info.grouped ? Ungroup : Group, keys: "Ctrl G", run: () => engine.toggleGroup() }]
            : []),
          { label: info.locked ? "Unlock" : "Lock", Icon: info.locked ? LockOpen : Lock, run: () => engine.toggleLock() },
          {
            label: "Arrange",
            Icon: BringToFront,
            children: [
              { label: "Bring to front", Icon: BringToFront, run: () => engine.arrange("front") },
              { label: "Bring forward", Icon: MoveUp, keys: "]", run: () => engine.arrange("forward") },
              { label: "Send backward", Icon: MoveDown, keys: "[", run: () => engine.arrange("backward") },
              { label: "Send to back", Icon: SendToBack, run: () => engine.arrange("back") },
            ],
          },
        ],
        view,
        [{ label: "Export selection", Icon: Download, run: () => openExport({ scope: "objects", ids: state.selectionKey.split("|") }) }],
        [{ label: "Delete", Icon: Trash2, keys: "Del", danger: true, disabled: info.locked, run: () => engine.deleteSelection() }],
      ]
    : [
        [paste, { label: "Select all", Icon: SquareDashedMousePointer, keys: "Ctrl A", disabled: state.objectCount === 0, run: () => engine.selectAll() }],
        view,
        [
          { label: "Reset view", Icon: Maximize, run: () => engine.resetViewport() },
          { label: "Clear canvas", Icon: Trash2, danger: true, disabled: state.objectCount === 0, run: () => engine.clearCanvas() },
          { label: "Unlock all", Icon: LockOpen, disabled: !state.hasLocked, run: () => engine.unlockAll() },
        ],
      ];

  return (
    <div
      ref={ref}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      className={`${motion} origin-top-left absolute z-50 text-zinc-900 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl`}
      style={position}
    >
      <MenuList>
      {sections.map((items, i) => (
        <div key={i} className={i ? "mt-1 border-t border-zinc-100 pt-1" : ""}>
          {items.map((item) => <Row key={item.label} item={item} onDone={() => engine.closeContextMenu()} />)}
        </div>
      ))}
      </MenuList>
    </div>
  );
}
