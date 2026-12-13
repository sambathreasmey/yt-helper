"use client";

import { ArrowDownRight, ArrowUpRight, Clock3, Coins, Signal, TrendingDown, TrendingUp, X } from "@/components/icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatedNumber } from "@/components/animated-number";
import { GoldBullionArt } from "@/components/gold-bullion-art";
import { GoldIcon } from "@/components/icons/gold-icon";
import { LiveTicker } from "@/components/live-ticker";
import { formatUsd } from "@/features/gold-trading/gold-format";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatUtcTimestamp } from "@/lib/date-format";
import { setLiveModeActive } from "@/lib/live-mode-state";
import { useLanguage } from "@/providers/language-provider";

const MAX_POINTS = 240;
/** The longest range the screen offers; older history is not needed. */
const MAX_RANGE_SECONDS = 240;
const LIVE_RANGES = [
  { label: "1m", seconds: 60 },
  { label: "2m", seconds: 120 },
  { label: "4m", seconds: 240 },
] as const;

interface Point {
  t: number;
  p: number;
}

export interface GoldLiveModeProps {
  frontendPriceUpdatesEnabled: boolean;
  metal?: "gold" | "silver" | "platinum";
  onOpenChange: (open: boolean) => void;
  price: number | null;
  yesterdayPrice: number | null;
  /** Changes on every successful price refresh (React Query `dataUpdatedAt`). */
  dataUpdatedAt: number;
  updatedOn?: string;
  /** Recent prices from the backend history list (plus this session), used to start the chart with data. */
  history?: { t: number; p: number }[];
}

export type LiveScreenProps = Omit<GoldLiveModeProps, "onOpenChange"> & { onClose: () => void };

function LiveClock({ locale }: { locale: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNow(Date.now());
    };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  return (
    <div className="live-mode-clock">
      <Clock3 aria-hidden="true" size={17} />
      <span>{new Date(now).toLocaleTimeString(locale)}</span>
      <small>{new Date(now).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })}</small>
    </div>
  );
}

export default function LiveScreen({
  frontendPriceUpdatesEnabled,
  metal = "gold",
  price: polledPrice,
  yesterdayPrice,
  dataUpdatedAt: polledAt,
  updatedOn,
  history,
  onClose,
}: LiveScreenProps) {
  const { t, locale } = useLanguage();
  const feedEnabled = metal === "gold" ? frontendPriceUpdatesEnabled : true;
  const feed = useLiveGoldFeed(feedEnabled, 250, {
    includePlatinum: metal === "platinum",
    syncToBackend: frontendPriceUpdatesEnabled && metal === "gold",
    syncSilverToBackend: frontendPriceUpdatesEnabled && metal === "silver",
    syncPlatinumToBackend: frontendPriceUpdatesEnabled && metal === "platinum",
  });
  const streamPrice = metal === "gold"
    ? feed.price
    : metal === "silver" ? feed.silverOuncePrice : feed.platinumOuncePrice;
  const streamUpdatedAt = metal === "gold"
    ? feed.updatedAt
    : metal === "silver" ? feed.silverUpdatedAt : feed.platinumUpdatedAt;
  const streamLive = metal === "gold"
    ? feed.status === "live"
    : metal === "silver" ? feed.status === "live" : feed.platinumStatus === "live";
  const feedLive = feedEnabled
    && streamLive
    && streamPrice !== null
    && streamUpdatedAt !== null
    && Date.now() - streamUpdatedAt <= 60_000;
  const price = feedLive ? streamPrice : polledPrice;
  const dataUpdatedAt = feedLive ? streamUpdatedAt ?? 0 : polledAt;
  const priceLabel = metal === "gold" ? t("goldPrice")
    : metal === "silver" ? t("silverPrice") : t("platinumPrice");
  const unitLabel = metal === "gold" ? t("damlungUnit")
    : metal === "silver" ? t("silverTroyOunce") : t("platinumTroyOunce");
  const sourceLabel = metal === "gold" ? t("landingMarketSource")
    : metal === "silver" ? t("landingSilverMarketSource") : t("platinumLiveSource");
  const formatPrice = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const formatAbsDiff = useCallback((value: number) => formatUsd(String(Math.abs(value)), locale), [locale]);
  const formatPercentDiff = useCallback(
    (value: number) => `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${Math.abs(value).toFixed(2)}%`,
    [],
  );
  // The chart starts with what the backend already knows about the last few minutes, not empty.
  const [openedAt] = useState(() => Date.now());
  const [series, setSeries] = useState<Point[]>(() =>
    (history ?? [])
      .filter((point) => point.t >= openedAt - MAX_RANGE_SECONDS * 1000 && point.t < openedAt)
      .slice(-MAX_POINTS),
  );
  const [rangeSeconds, setRangeSeconds] = useState<(typeof LIVE_RANGES)[number]["seconds"]>(120);

  // Keep the screen on and tell the page to refresh the price faster while this screen is open.
  useWakeLock(true);
  useEffect(() => {
    setLiveModeActive(!feedLive);
  }, [feedLive]);
  // Switch the flag off only when this screen closes (not on every re-render).
  useEffect(() => () => setLiveModeActive(false), []);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  // One chart point per second (the newest value wins).
  useEffect(() => {
    if (price === null || !Number.isFinite(price)) return;
    setSeries((current) => {
      const last = current[current.length - 1];
      const at = Date.now();
      // Ticks can arrive several times a second: keep one chart point per second (the newest value).
      if (last && at - last.t < 1000) return [...current.slice(0, -1), { t: last.t, p: price }];
      return [...current, { t: at, p: price }].slice(-MAX_POINTS);
    });
  }, [price, dataUpdatedAt]);

  const latestPointAt = series.length > 0 ? series[series.length - 1].t : openedAt;
  const visibleSeries = useMemo(
    () => series.filter((point) => point.t >= latestPointAt - rangeSeconds * 1000),
    [latestPointAt, rangeSeconds, series],
  );
  const stats = useMemo(() => {
    if (visibleSeries.length === 0) return null;
    const values = visibleSeries.map((point) => point.p);
    return { high: Math.max(...values), low: Math.min(...values) };
  }, [visibleSeries]);

  // Change since yesterday when the API provides it, otherwise since this screen was opened.
  const baseline = yesterdayPrice !== null && yesterdayPrice > 0 ? yesterdayPrice : series.find((point) => point.t >= openedAt)?.p ?? null;
  const change = useMemo(() => {
    if (price === null || baseline === null || baseline <= 0) return null;
    const diff = Math.round((price - baseline) * 100) / 100;
    return {
      trend: diff > 0 ? ("up" as const) : diff < 0 ? ("down" as const) : ("flat" as const),
      diff,
      percent: (diff / baseline) * 100,
    };
  }, [baseline, price]);

  const trend = change?.trend ?? "flat";
  const updatedTime = feedLive && dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString(locale)
    : updatedOn
      ? formatUtcTimestamp(updatedOn, locale)
      : "—";

  return (
    <div aria-label={t("liveModeTitle")} aria-modal="true" className="live-mode" data-trend={trend} role="dialog">
      <div aria-hidden="true" className="live-mode-map" />
      <div aria-hidden="true" className="live-mode-art">
        {metal === "gold" ? <GoldBullionArt /> : <Coins aria-hidden="true" size={150} />}
      </div>
      <div className="live-mode-top">
        <div className="live-mode-status">
          <span className="live-mode-badge">
            <span aria-hidden="true" className="live-mode-dot" />
            {t("liveBadge")}
          </span>
          <Signal aria-hidden="true" className="live-mode-signal" size={18} />
          <span className="live-mode-status-source">{feedLive ? sourceLabel : t("liveSourcePolling")}</span>
        </div>
        <div className="live-mode-header-actions">
          <LiveClock locale={locale} />
          <button aria-label={t("liveClose")} className="live-mode-close" onClick={onClose} type="button">
            <X aria-hidden="true" size={22} />
          </button>
        </div>
      </div>

      <div className="live-mode-body">
        <div className="live-mode-heading">
          {metal === "gold"
            ? <GoldIcon aria-hidden="true" size={30} />
            : <Coins aria-hidden="true" size={30} />}
          <p className="live-mode-label">{priceLabel}</p>
        </div>
        <LiveTicker
          chartLabel={t("priceChart")}
          chartWindowMs={rangeSeconds * 1000}
          formatPrice={formatPrice}
          price={price}
          series={visibleSeries}
          showLastLabel
          waitingText={`${t("liveBadge")}\u2026`}
        >
          <p className="live-mode-unit">/ {unitLabel}</p>

          {change && (
            <div className="live-mode-change">
              {change.trend !== "flat" &&
                (change.trend === "up" ? <ArrowUpRight aria-hidden="true" size={22} /> : <ArrowDownRight aria-hidden="true" size={22} />)}
              <strong>
                <AnimatedNumber duration={500} format={formatAbsDiff} value={change.diff} />{" "}
                (
                <AnimatedNumber
                  duration={500}
                  format={formatPercentDiff}
                  value={Math.round(change.percent * 100) / 100}
                />
                )
              </strong>
              <span>{yesterdayPrice !== null && yesterdayPrice > 0 ? t("yesterdayPrice") : t("liveSinceOpened")}</span>
            </div>
          )}
        </LiveTicker>

        <div className="live-mode-stats">
          <div className="live-mode-stat-high">
            <span className="live-mode-stat-icon"><TrendingUp aria-hidden="true" size={19} /></span>
            <span>{t("liveHigh")}</span>
            <strong>{stats ? <AnimatedNumber duration={500} format={formatPrice} value={stats.high} /> : "—"}</strong>
          </div>
          <div className="live-mode-stat-low">
            <span className="live-mode-stat-icon"><TrendingDown aria-hidden="true" size={19} /></span>
            <span>{t("liveLow")}</span>
            <strong>{stats ? <AnimatedNumber duration={500} format={formatPrice} value={stats.low} /> : "—"}</strong>
          </div>
          <div className="live-mode-stat-update">
            <span className="live-mode-stat-icon"><Clock3 aria-hidden="true" size={18} /></span>
            <span>{t("liveUpdatedAt")}</span>
            <strong>{updatedTime}</strong>
          </div>
        </div>

        <div aria-label={t("priceChart")} className="live-mode-ranges" role="group">
          {LIVE_RANGES.map((range) => (
            <button
              aria-pressed={rangeSeconds === range.seconds}
              key={range.seconds}
              onClick={() => setRangeSeconds(range.seconds)}
              type="button"
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

