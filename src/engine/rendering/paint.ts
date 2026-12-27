/** The default ink. It follows the theme so black strokes stay visible on a dark board. */
export const INK = "#111827";

export const paint = (color: string): string => (color === INK ? `var(--ink, ${INK})` : color);
