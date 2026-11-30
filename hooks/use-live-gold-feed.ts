"use client";

import { useEffect, useState } from "react";
import { usePageVisible } from "@/hooks/use-page-visible";
import type { FeedState } from "@/lib/live-gold-feed";
import { acquireLiveFeed, getLiveFeedState, subscribeLiveFeedState } from "@/lib/live-gold-feed-store";
import { createPriceSync } from "@/lib/live-price-sync";
import { updateGoldPriceFromLiveFeed } from "@/services/dashboard-api";

const DISCONNECTED: FeedState = { status: "connecting", price: null, updatedAt: null };

let priceSync: ReturnType<typeof createPriceSync> | undefined;

/** One sync scheduler for the whole app, created on first use in the browser. */
function getPriceSync() {
  priceSync ??= createPriceSync({
    post: updateGoldPriceFromLiveFeed,
    storage: typeof window === "undefined" ? null : window.localStorage,
    locks: typeof navigator === "undefined" ? undefined : navigator.locks,
  });
  return priceSync;
}

interface LiveGoldFeedOptions {
  /**
   * Also report the live price to the backend (only when the backend allows frontend updates).
   * Leave off for the public landing page, which must not call the API.
   */
  syncToBackend?: boolean;
}

/**
 * Live gold price (USD per damlung) from the shared market feed while `enabled` is true.
 *
 * Every screen using this hook shares one WebSocket (see `lib/live-gold-feed-store`). `throttleMs` only
 * limits how often *this* screen re-renders, so a heavy screen can ask for one update a second while a
 * chart screen takes four. The feed is released while the tab is in the background.
 */
export function useLiveGoldFeed(enabled: boolean, throttleMs = 250, { syncToBackend = false }: LiveGoldFeedOptions = {}): FeedState {
  const pageVisible = usePageVisible();
  const active = enabled && pageVisible;
  const [state, setState] = useState<FeedState>(getLiveFeedState);

  useEffect(() => {
    if (!active) return undefined;
    const release = acquireLiveFeed();

    let lastPushAt = 0;
    let shownStatus = getLiveFeedState().status;
    let timer: number | undefined;
    const push = () => {
      timer = undefined;
      lastPushAt = Date.now();
      const next = getLiveFeedState();
      shownStatus = next.status;
      setState(next);
    };
    const onChange = (next: FeedState) => {
      const wait = lastPushAt + throttleMs - Date.now();
      // A change of connection status is always shown straight away; price ticks are paced.
      if (next.status !== shownStatus || wait <= 0) {
        window.clearTimeout(timer);
        push();
      } else if (timer === undefined) {
        timer = window.setTimeout(push, wait);
      }
    };

    const unsubscribe = subscribeLiveFeedState(onChange);
    push(); // the shared connection may already be live: show it immediately
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
      release();
    };
  }, [active, throttleMs]);

  useEffect(() => {
    if (!syncToBackend || !active || state.status !== "live" || state.price === null) return;
    void getPriceSync().offer(state.price);
  }, [syncToBackend, active, state.status, state.price]);

  return enabled ? state : DISCONNECTED;
}
