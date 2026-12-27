import type { FontSettings } from "../objects/types";
import { fontShorthand } from "../objects/text";

const requests = new Map<string, Promise<void>>();

/**
 * Loads one family/weight/style from Google Fonts when it is first needed. next/font/google would
 * download every family at build time, which is not workable for the whole catalog.
 */
export function loadFont(font: Pick<FontSettings, "family" | "weight" | "italic">): Promise<void> {
  const { family, weight, italic } = font;
  const key = `${family}|${weight}|${italic}`;
  let request = requests.get(key);
  if (!request) {
    request = new Promise<void>((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      const axis = italic ? `ital,wght@1,${weight}` : `wght@${weight}`;
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:${axis}&display=swap`;
      link.onload = () => {
        document.fonts
          .load(fontShorthand({ family, weight, italic, size: 32, lineHeight: 1, letterSpacing: 0 }))
          .then(() => resolve(), () => resolve());
      };
      link.onerror = () => {
        requests.delete(key); // offline: try again next time
        link.remove();
        resolve();
      };
      document.head.append(link);
    });
    requests.set(key, request);
  }
  return request;
}
