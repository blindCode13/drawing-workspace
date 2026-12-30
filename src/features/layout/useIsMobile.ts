"use client";

import { useSyncExternalStore } from "react";

/** A phone, upright or on its side. Keep in step with the media query in globals.css. */
const QUERY = "(max-width: 640px), (max-height: 500px) and (pointer: coarse)";

const subscribe = (listener: () => void) => {
  const media = matchMedia(QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

export const useIsMobile = () => useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches, () => false);
