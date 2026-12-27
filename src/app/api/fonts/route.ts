import fontData from "next/dist/compiled/@next/font/dist/google/font-data.json";

// The catalog only changes when Next.js is upgraded, so it is generated once at build time.
export const dynamic = "force-static";

export interface FontFamily {
  family: string;
  weights: number[];
  italic: boolean;
}

export function GET() {
  const data = fontData as Record<string, { weights: string[]; styles: string[] }>;
  const fonts: FontFamily[] = Object.entries(data).map(([family, info]) => ({
    family,
    weights: info.weights.filter((w) => w !== "variable").map(Number),
    italic: info.styles.includes("italic"),
  }));
  return Response.json(fonts);
}
