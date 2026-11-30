"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * True while the element is on screen (or within `rootMargin` of it).
 * Use it to start work (a connection, an animation) only when someone can actually see the result.
 * Without IntersectionObserver the element counts as visible.
 */
export function useInView<T extends Element>(rootMargin = "0px"): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin]);

  return [ref, inView];
}
