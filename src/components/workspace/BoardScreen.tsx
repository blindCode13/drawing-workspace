"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markOpened, useBoards } from "@/features/boards/boards";
import { WorkspaceShell } from "./WorkspaceShell";

/** Opens one board, or returns to the dashboard when there is no such board. */
export function BoardScreen({ id }: { id: string }) {
  const boards = useBoards();
  const router = useRouter();
  const exists = boards?.some((b) => b.id === id);

  useEffect(() => {
    if (exists === false) router.replace("/");
    else if (exists) markOpened(id);
  }, [exists, id, router]);

  return exists ? <WorkspaceShell key={id} boardId={id} /> : null;
}
