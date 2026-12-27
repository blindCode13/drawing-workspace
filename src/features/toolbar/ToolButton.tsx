"use client";

import { paint } from "@/engine";
import { ChevronDown, X, type LucideIcon } from "lucide-react";
import { Collapse } from "./Collapse";

/**
 * One tool in the bar. The pen shows its color as a short line under a neutral icon, and tools with
 * settings carry a small chevron. In edit mode the icon wiggles and a cross removes the tool.
 */
export function ToolButton(props: {
  slotId?: string;
  label: string;
  Icon: LucideIcon;
  active: boolean;
  vertical: boolean;
  /** Whether the item is shown at all (squished bars show only the active tool). */
  open: boolean;
  editing: boolean;
  hasOptions: boolean;
  /** The pen's color, drawn as a line under the icon. */
  colorLine?: string;
  /** Hidden stand-in while the tool is being dragged to a new spot. */
  placeholder?: boolean;
  canRemove: boolean;
  onClick: (element: HTMLElement) => void;
  onRemove: () => void;
  onTip: (element: Element) => void;
  onTipEnd: () => void;
}) {
  const { Icon } = props;
  const showChevron = props.hasOptions && !props.vertical;

  return (
    <Collapse open={props.open} vertical={props.vertical}>
      <div
        data-slot-id={props.slotId}
        className={`relative ${props.placeholder ? "opacity-0" : ""}`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label={props.label}
          aria-pressed={props.active}
          onClick={(event) => props.onClick(event.currentTarget)}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && !props.editing)
              props.onTip(event.currentTarget);
          }}
          onPointerLeave={props.onTipEnd}
          className={`relative flex h-10 items-center justify-center rounded-lg text-zinc-900 transition-colors duration-150 ${
            showChevron ? "min-w-9 gap-0.5 px-2" : "w-9"
          } ${props.active ? "bg-zinc-200/80" : "hover:bg-zinc-100"}`}
        >
          <span
            className={`flex items-center gap-0.5 ${props.editing ? "anim-wiggle" : ""}`}
          >
            <Icon size={21} strokeWidth={1.8} />
            {showChevron && (
              <ChevronDown
                size={13}
                strokeWidth={2}
                className="text-zinc-500"
              />
            )}
          </span>
          {props.colorLine && (
            <span
              aria-hidden
              className="absolute bottom-1.5 left-1/2 h-0.75 w-4.25 -translate-x-1/2 rounded-full"
              style={{
                backgroundColor: paint(props.colorLine),
                // A hairline keeps near-white pens visible on the white bar.
                boxShadow: "0 0 0 0.5px rgba(0,0,0,0.25)",
                marginLeft: showChevron ? -4 : 0,
              }}
            />
          )}
        </button>

        {props.editing && props.canRemove && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Remove ${props.label}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={props.onRemove}
            className="absolute right-0 top-0 z-10 flex h-[15px] w-[15px] items-center justify-center rounded-full bg-zinc-800 text-white shadow ring-1 ring-white transition-transform hover:scale-110 hover:bg-red-600"
          >
            <X size={9} strokeWidth={3} />
          </button>
        )}
      </div>
    </Collapse>
  );
}
