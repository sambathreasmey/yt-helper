"use client";

import { Radio } from "@/components/icons";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { GoldLiveModeProps } from "@/components/gold-live-screen";
import { useLanguage } from "@/providers/language-provider";

/** The full-screen view (chart, wake lock, feed) is a separate download, fetched only when needed. */
const loadLiveScreen = () => import("@/components/gold-live-screen");
const LiveScreen = lazy(loadLiveScreen);

/** Button that opens the full-screen Live mode: a big live price with a live chart. */
export function GoldLiveMode(props: GoldLiveModeProps) {
  const { t } = useLanguage();
  const { onOpenChange } = props;
  const [open, setOpen] = useState(false);
  const openLiveMode = useCallback(() => {
    setOpen(true);
    onOpenChange(true);
  }, [onOpenChange]);
  const closeLiveMode = useCallback(() => {
    setOpen(false);
    onOpenChange(false);
  }, [onOpenChange]);

  // Fetch the screen in a quiet moment, so the first tap opens it at once.
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(() => void loadLiveScreen());
      return () => window.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(() => void loadLiveScreen(), 2_000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <button
        className="gold-keep-awake"
        disabled={props.price === null}
        onClick={openLiveMode}
        onPointerEnter={() => void loadLiveScreen()}
        type="button"
      >
        <Radio aria-hidden="true" size={16} />
        <span>{t("liveModeTitle")}</span>
      </button>
      {open &&
        createPortal(
          <Suspense fallback={null}>
            <LiveScreen {...props} onClose={closeLiveMode} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
