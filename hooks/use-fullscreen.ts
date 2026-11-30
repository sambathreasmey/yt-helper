"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

interface FullscreenControls<T extends HTMLElement> {
  /** Attach to the element that should go fullscreen. */
  ref: RefObject<T | null>;
  isFullscreen: boolean;
  /** True after the browser refused (unsupported or blocked). Cleared on the next attempt. */
  unavailable: boolean;
  toggle: () => Promise<void>;
}

/** Fullscreen toggle for one element, kept in sync with the browser (Esc, the exit button...). */
export function useFullscreen<T extends HTMLElement>(): FullscreenControls<T> {
  const ref = useRef<T>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const sync = () => {
      const active = document.fullscreenElement !== null && document.fullscreenElement === ref.current;
      setIsFullscreen(active);
      if (active) setUnavailable(false);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggle = useCallback(async () => {
    const element = ref.current;
    if (!element) return;
    setUnavailable(false);
    try {
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else if (!document.fullscreenEnabled || typeof element.requestFullscreen !== "function") {
        setUnavailable(true);
      } else {
        await element.requestFullscreen({ navigationUI: "hide" });
      }
    } catch {
      setUnavailable(true);
    }
  }, []);

  return { ref, isFullscreen, unavailable, toggle };
}
