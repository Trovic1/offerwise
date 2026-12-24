"use client";

import { useSyncExternalStore } from "react";

function mq(query: string) {
  return {
    subscribe(cb: () => void) {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}

const reduce = mq("(prefers-reduced-motion: reduce)");
const fine = mq("(hover: hover) and (pointer: fine)");
const narrow = mq("(max-width: 639px)");

/** True when the user asked for less motion. Server render assumes yes, so nothing jumps before hydration. */
export function useReducedMotion() {
  return useSyncExternalStore(reduce.subscribe, reduce.get, () => true);
}

/** Cursor-driven effects: only with a real mouse and motion allowed. */
export function useCursorFx() {
  const r = useReducedMotion();
  const f = useSyncExternalStore(fine.subscribe, fine.get, () => false);
  return f && !r;
}

export function useNarrow() {
  return useSyncExternalStore(narrow.subscribe, narrow.get, () => false);
}

export const prefersReduced = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
