"use client";

import { useEffect, useReducer } from "react";
import type { TickerPoint } from "@/components/live-ticker";

/** Everything the market section remembers about this visit. Prices are USD per damlung. */
export interface MarketSession {
  /** About one point per second, newest last (the chart's history). */
  prices: TickerPoint[];
  /** The latest distinct prices, newest last (the activity list). */
  activity: TickerPoint[];
  /** First price seen: the baseline for "since opened". */
  startPrice: number | null;
  high: number | null;
  low: number | null;
}

const MAX_PRICES = 240;
const MAX_ACTIVITY = 4;
const POINT_GAP_MS = 1_000;

const emptySession: MarketSession = { prices: [], activity: [], startPrice: null, high: null, low: null };

interface Tick {
  price: number;
  at: number;
}

function reduce(session: MarketSession, { price, at }: Tick): MarketSession {
  const lastPoint = session.prices[session.prices.length - 1];
  // Ticks can arrive several times a second: keep one chart point per second, the newest value winning.
  const prices =
    lastPoint && at - lastPoint.t < POINT_GAP_MS
      ? [...session.prices.slice(0, -1), { t: lastPoint.t, p: price }]
      : [...session.prices, { t: at, p: price }].slice(-MAX_PRICES);

  const lastActivity = session.activity[session.activity.length - 1];
  const activity = lastActivity?.p === price ? session.activity : [...session.activity, { t: at, p: price }].slice(-MAX_ACTIVITY);

  return {
    prices,
    activity,
    startPrice: session.startPrice ?? price,
    high: session.high === null ? price : Math.max(session.high, price),
    low: session.low === null ? price : Math.min(session.low, price),
  };
}

/** Builds the session (history, activity, high/low, baseline) from a stream of price ticks. */
export function useMarketSession(price: number | null, updatedAt: number | null): MarketSession {
  const [session, dispatch] = useReducer(reduce, emptySession);

  useEffect(() => {
    if (price !== null) dispatch({ price, at: updatedAt ?? Date.now() });
  }, [price, updatedAt]);

  return session;
}
