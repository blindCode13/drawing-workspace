/** How often each color has been used, kept in localStorage. */
type Usage = Record<string, { count: number; at: number }>;

const KEY = "workspace-color-usage";
let ranked: string[] | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const read = (): Usage => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Usage;
  } catch {
    return {};
  }
};

export function getMostUsed(): string[] {
  ranked ??= Object.entries(read())
    .sort(([, a], [, b]) => b.count - a.count || b.at - a.at)
    .slice(0, 10)
    .map(([color]) => color);
  return ranked;
}

/** Counts a color once it settles, so dragging around the custom picker doesn't flood the list. */
export function recordColor(color: string): void {
  if (color === "transparent") return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    const usage = read();
    const key = color.toLowerCase();
    usage[key] = { count: (usage[key]?.count ?? 0) + 1, at: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(usage));
    } catch {
      return;
    }
    ranked = null;
  }, 700);
}
