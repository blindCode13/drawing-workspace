import { DrawingEngine } from "@/engine";
import { documentKey } from "@/features/boards/boards";
import { readDocument } from "@/features/boards/storage";

/** A board loaded into an engine that draws nowhere, for previews and exports. */
export async function loadBoard(id: string): Promise<DrawingEngine> {
  const engine = new DrawingEngine();
  const saved = await readDocument(documentKey(id));
  if (saved) engine.importDocument(JSON.parse(saved));
  return engine;
}
