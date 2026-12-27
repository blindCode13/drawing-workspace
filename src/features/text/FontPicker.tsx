"use client";

import { useEffect, useState } from "react";
import type { FontFamily } from "@/app/api/fonts/route";
import { loadFont } from "@/engine";

const ROW = 34;
const VISIBLE = 7;

let catalog: Promise<FontFamily[]> | null = null;

export function loadCatalog(): Promise<FontFamily[]> {
  catalog ??= fetch("/api/fonts")
    .then((response) => {
      if (!response.ok) throw new Error("Font list unavailable");
      return response.json() as Promise<FontFamily[]>;
    })
    .catch((error) => {
      catalog = null; // retry next time
      throw error;
    });
  return catalog;
}

/** Searchable list of every Google font. Only the visible rows are rendered and downloaded. */
export function FontPicker({ value, onSelect }: { value: string; onSelect: (font: FontFamily) => void }) {
  const [fonts, setFonts] = useState<FontFamily[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [scroll, setScroll] = useState(0);

  useEffect(() => {
    loadCatalog().then(setFonts, () => setFailed(true));
  }, []);

  const needle = query.trim().toLowerCase();
  const matches = (fonts ?? []).filter((font) => font.family.toLowerCase().includes(needle));
  const first = Math.max(0, Math.floor(scroll / ROW) - 2);
  const rows = matches.slice(first, first + VISIBLE + 4);
  const names = rows.map((font) => font.family).join("|");

  // Preview each visible family in its own face (waits a moment so fast scrolling downloads nothing).
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const font of rows) {
        const weight = font.weights.includes(400) ? 400 : font.weights[0];
        void loadFont({ family: font.family, weight, italic: false });
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [names]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <input
        type="search"
        autoFocus
        value={query}
        placeholder={fonts ? `Search ${fonts.length} fonts` : "Loading fonts…"}
        onChange={(e) => {
          setQuery(e.target.value);
          setScroll(0);
        }}
        className="mb-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm outline-none focus:border-zinc-400"
      />
      <div
        key={needle}
        onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
        className="overflow-y-auto"
        style={{ height: ROW * VISIBLE }}
      >
        <div className="relative" style={{ height: matches.length * ROW }}>
          {rows.map((font, i) => (
            <button
              key={font.family}
              type="button"
              onClick={() => onSelect(font)}
              className={`absolute inset-x-0 truncate rounded-lg px-2.5 text-left text-base ${
                font.family === value ? "bg-zinc-200/80" : "hover:bg-zinc-100"
              }`}
              style={{ top: (first + i) * ROW, height: ROW, fontFamily: `"${font.family}", sans-serif` }}
            >
              {font.family}
            </button>
          ))}
        </div>
        {failed && <p className="p-2 text-sm text-zinc-500">Couldn’t load the font list. Reopen to try again.</p>}
        {fonts && matches.length === 0 && <p className="p-2 text-sm text-zinc-500">No font by that name.</p>}
      </div>
    </div>
  );
}
