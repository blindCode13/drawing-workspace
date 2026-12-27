import type { ReactNode } from "react";

/**
 * Animates a section's size between its natural size and nothing (grid 1fr -> 0fr),
 * fading it as it goes. Used for squishing and expanding the toolbar.
 */
export function Collapse({
  open,
  vertical,
  children,
}: {
  open: boolean;
  vertical: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`grid shrink-0 transition-[grid-template-columns,grid-template-rows,opacity] duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={vertical ? { gridTemplateRows: open ? "1fr" : "0fr" } : { gridTemplateColumns: open ? "1fr" : "0fr" }}
      aria-hidden={!open}
    >
      <div className="min-h-0 min-w-0 overflow-hidden">{children}</div>
    </div>
  );
}
