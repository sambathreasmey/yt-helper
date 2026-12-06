"use client";

import { useEffect, useState } from "react";
import { usePageVisible } from "@/hooks/use-page-visible";
import type { FeedState } from "@/lib/live-gold-feed";
import { acquireLiveFeed, getLiveFeedState, subscribeLiveFeedState } from "@/lib/live-gold-feed-store";
import { createPriceSync } from "@/lib/live-price-sync";
import {
  updateGoldPriceFromLiveFeed,
  updatePlatinumPriceFromLiveFeed,
  updateSilverPriceFromLiveFeed,
} from "@/services/dashboard-api";

const DISCONNECTED: FeedState = {
  status: "connecting",
  price: null,
  silverOuncePrice: null,
  silverUpdatedAt: null,
  platinumOuncePrice: null,
  platinumUpdatedAt: null,
  platinumStatus: "connecting",
  updatedAt: null,
};

let priceSync: ReturnType<typeof createPriceSync> | undefined;
let silverPriceSync: ReturnType<typeof createPriceSync> | undefined;
let platinumPriceSync: ReturnType<typeof createPriceSync> | undefined;

/** One sync scheduler for the whole app, created on first use in the browser. */
function getPriceSync() {
  priceSync ??= createPriceSync({
    post: updateGoldPriceFromLiveFeed,
    storage: typeof window === "undefined" ? null : window.localStorage,
    locks: typeof navigator === "undefined" ? undefined : navigator.locks,
  });
  return priceSync;
}

function getSilverPriceSync() {
  silverPriceSync ??= createPriceSync({
    post: updateSilverPriceFromLiveFeed,
    storage: typeof window === "undefined" ? null : window.localStorage,
    locks: typeof navigator === "undefined" ? undefined : navigator.locks,
    storageKey: "helper-live-silver-price-next-update",
    lockName: "helper-live-silver-price-update",
  });
  return silverPriceSync;
}

function getPlatinumPriceSync() {
  platinumPriceSync ??= createPriceSync({
    post: updatePlatinumPriceFromLiveFeed,
    storage: typeof window === "undefined" ? null : window.localStorage,
    locks: typeof navigator === "undefined" ? undefined : navigator.locks,
    storageKey: "helper-live-platinum-price-next-update",
    lockName: "helper-live-platinum-price-update",
  });
  return platinumPriceSync;
}

interface LiveGoldFeedOptions {
  /**
   * Also report the live price to the backend (only when the backend allows frontend updates).
   * Leave off for the public landing page, which must not call the API.
   */
  syncToBackend?: boolean;
  includePlatinum?: boolean;
  /** Report XAGUSD ticks to the silver-price service when its frontend feed is enabled. */
  syncSilverToBackend?: boolean;
  /** Report XPTUSD ticks to the platinum-price service when its frontend feed is enabled. */
  syncPlatinumToBackend?: boolean;
}

/**
 * Live gold price (USD per damlung) from the shared market feed while `enabled` is true.
 *
 * Every screen using this hook shares one WebSocket (see `lib/live-gold-feed-store`). `throttleMs` only
 * limits how often *this* screen re-renders, so a heavy screen can ask for one update a second while a
 * chart screen takes four. The feed is released while the tab is in the background.
 */
export function useLiveGoldFeed(
  enabled: boolean,
  throttleMs = 250,
  {
    syncToBackend = false,
    includePlatinum = false,
    syncSilverToBackend = false,
    syncPlatinumToBackend = false,
  }: LiveGoldFeedOptions = {},
): FeedState {
  const pageVisible = usePageVisible();
  const active = enabled && pageVisible;
  const [state, setState] = useState<FeedState>(getLiveFeedState);

  useEffect(() => {
    if (!active) return undefined;
    const release = acquireLiveFeed(includePlatinum);

    let lastPushAt = 0;
    let shownStatus = getLiveFeedState().status;
    let shownPlatinumStatus = getLiveFeedState().platinumStatus;
    let timer: number | undefined;
    const push = () => {
      timer = undefined;
      lastPushAt = Date.now();
      const next = getLiveFeedState();
      shownStatus = next.status;
      shownPlatinumStatus = next.platinumStatus;
      setState(next);
    };
    const onChange = (next: FeedState) => {
      const wait = lastPushAt + throttleMs - Date.now();
      // A change of connection status is always shown straight away; price ticks are paced.
      if (next.status !== shownStatus || next.platinumStatus !== shownPlatinumStatus || wait <= 0) {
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
  }, [active, includePlatinum, throttleMs]);

  useEffect(() => {
    if (!syncToBackend || !active || state.status !== "live" || state.price === null) return;
    void getPriceSync().offer(state.price);
  }, [syncToBackend, active, state.status, state.price]);

  useEffect(() => {
    if (
      !syncSilverToBackend
      || !active
      || state.status !== "live"
      || state.silverOuncePrice === null
      || state.silverUpdatedAt === null
      || Date.now() - state.silverUpdatedAt > 60_000
    ) return;
    void getSilverPriceSync().offer(state.silverOuncePrice);
  }, [syncSilverToBackend, active, state.silverOuncePrice, state.silverUpdatedAt, state.status]);

  useEffect(() => {
    if (
      !syncPlatinumToBackend
      || !active
      || state.platinumStatus !== "live"
      || state.platinumOuncePrice === null
      || state.platinumUpdatedAt === null
      || Date.now() - state.platinumUpdatedAt > 60_000
    ) return;
    void getPlatinumPriceSync().offer(state.platinumOuncePrice);
  }, [syncPlatinumToBackend, active, state.platinumOuncePrice, state.platinumUpdatedAt, state.platinumStatus]);

  return enabled ? state : DISCONNECTED;
}
