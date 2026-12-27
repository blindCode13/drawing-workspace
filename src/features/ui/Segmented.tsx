"use client";

import type { ReactNode } from "react";

/** A row of icon-over-label choices; the active one is raised. */
export function Segmented<T extends string>({
  label, options, value, onChange,
}: {
  label: string;
  options: readonly { id: T; label: string; icon: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-zinc-100 p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs transition-colors ${
            value === option.id ? "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-500 hover:text-zinc-900"
          }`}
        >
          <span className="flex h-5 items-center">{option.icon}</span>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Small line sample showing a stroke style. */
export function LineIcon({ dash }: { dash: "solid" | "dashed" | "dotted" | "fill" }) {
  return (
    <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none">
      {dash === "fill" ? (
        <path d="M5 13C3 6 9 2 14 4s11 1 9 7-14 6-18 2Z" fill="currentColor" strokeWidth="1.5" />
      ) : (
        <path d="M2 8H26" strokeDasharray={dash === "dashed" ? "5 5" : dash === "dotted" ? "0 6" : undefined} />
      )}
    </svg>
  );
}
