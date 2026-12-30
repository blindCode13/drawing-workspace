"use client";

import { useSyncExternalStore } from "react";

const subscribe = (listener: () => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

export const useWindowWidth = () => useSyncExternalStore(subscribe, () => window.innerWidth, () => 1280);
