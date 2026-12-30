import type { Viewport } from "next";
import { BoardScreen } from "@/components/workspace/BoardScreen";

// Pinching zooms the board, never the page around it.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false };

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoardScreen id={id} />;
}
