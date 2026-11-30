"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const DURATION_MS = 420;
const EASING = "cubic-bezier(0.2, 0.75, 0.25, 1)";

/**
 * Animates a list when `items` change: new rows fade and slide in, existing rows glide to their new
 * position (the "FLIP" technique, using the Web Animations API). Rows need `data-activity-key`.
 * Does nothing in reduced-motion, motion-off, lite or paused modes.
 */
export function useListMotion(listRef: RefObject<HTMLElement | null>, items: unknown): void {
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const root = document.documentElement;
    const canAnimate =
      root.dataset.motion !== "off" &&
      root.dataset.perf !== "lite" &&
      root.dataset.paused !== "true" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();

    // Read every position first, then animate: reading and writing in one pass would force a layout per row.
    const rows: { item: HTMLElement; key: string; top: number }[] = [];
    for (const item of Array.from(list.children)) {
      if (!(item instanceof HTMLElement)) continue;
      const key = item.dataset.activityKey;
      if (key) rows.push({ item, key, top: item.getBoundingClientRect().top });
    }

    for (const { item, key, top } of rows) {
      next.set(key, top);
      if (!canAnimate) continue;
      const previousTop = positions.current.get(key);
      if (previousTop === undefined) {
        item.animate(
          [
            { opacity: 0, transform: "translate3d(0, -12px, 0) scale(0.985)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ],
          { duration: DURATION_MS, easing: EASING },
        );
      } else if (Math.abs(previousTop - top) > 1) {
        item.animate(
          [{ transform: `translate3d(0, ${previousTop - top}px, 0)` }, { transform: "translate3d(0, 0, 0)" }],
          { duration: DURATION_MS, easing: EASING },
        );
      }
    }
    positions.current = next;
  }, [items, listRef]);
}
