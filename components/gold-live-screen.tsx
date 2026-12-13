"use client";

import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Clock3,
  Maximize,
  Minimize,
  Minus,
  PanelsTopLeft,
  Pause,
  PlatinumIcon,
  Play,
  Plus,
  RotateCcw,
  Signal,
  SilverIcon,
  TrendingDown,
  TrendingUp,
  X,
} from "@/components/icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatedNumber } from "@/components/animated-number";
import { GoldIcon } from "@/components/icons/gold-icon";
import {
  buildOhlcCandles,
  computeEMA,
  computeRSI,
  computeSMA,
  computeTechnicalSentiment,
  getTimeframeSpec,
  LIVE_TIMEFRAMES,
  type TickPoint,
  type TimeframeId,
} from "@/components/live-chart-math";
import {
  TradingViewChart,
  type ChartIndicators,
  type ChartStyleMode,
  type CrosshairReadout,
} from "@/components/tradingview-chart";
import { formatUsd } from "@/features/gold-trading/gold-format";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatUtcTimestamp } from "@/lib/date-format";
import { setLiveModeActive } from "@/lib/live-mode-state";
import { useLanguage } from "@/providers/language-provider";

const MAX_POINTS = 4_000;
const MAX_RANGE_MS = 24 * 60 * 60 * 1000;

export interface GoldLiveModeProps {
  frontendPriceUpdatesEnabled: boolean;
  metal?: "gold" | "silver" | "platinum";
  onOpenChange: (open: boolean) => void;
  price: number | null;
  yesterdayPrice: number | null;
  /** Changes on every successful price refresh (React Query `dataUpdatedAt`). */
  dataUpdatedAt: number;
  updatedOn?: string;
  /** Recent prices from the backend 24h history list (plus this session). */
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
    <div className="tv-clock" title={new Date(now).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })}>
      <Clock3 aria-hidden="true" size={14} />
      <span className="tabular-nums">{new Date(now).toLocaleTimeString(locale)}</span>
    </div>
  );
}

function MetalEmblem({ metal, size = 24 }: { metal: "gold" | "silver" | "platinum"; size?: number }) {
  if (metal === "silver") return <SilverIcon aria-hidden="true" size={size} />;
  if (metal === "platinum") return <PlatinumIcon aria-hidden="true" size={size} />;
  return <GoldIcon aria-hidden="true" size={size} />;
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
  const fullscreen = useFullscreen<HTMLDivElement>();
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
  const livePrice = feedLive ? streamPrice : polledPrice;
  const dataUpdatedAt = feedLive ? streamUpdatedAt ?? 0 : polledAt;

  const symbolCode = metal === "gold" ? "XAU / USD" : metal === "silver" ? "XAG / USD" : "XPT / USD";
  const priceLabel = metal === "gold" ? t("goldPrice") : metal === "silver" ? t("silverPrice") : t("platinumPrice");
  const unitLabel = metal === "gold" ? t("damlungUnit") : metal === "silver" ? t("silverTroyOunce") : t("platinumTroyOunce");
  const sourceLabel = metal === "gold" ? t("landingMarketSource") : metal === "silver" ? t("landingSilverMarketSource") : t("platinumLiveSource");

  const formatPrice = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const formatAbsDiff = useCallback((value: number) => formatUsd(String(Math.abs(value)), locale), [locale]);
  const formatPercentDiff = useCallback(
    (value: number) => `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${Math.abs(value).toFixed(2)}%`,
    [],
  );

  // TradingView workspace state
  const [openedAt] = useState(() => Date.now());
  const [timeframe, setTimeframe] = useState<TimeframeId>("4m");
  const [chartStyle, setChartStyle] = useState<ChartStyleMode>("candles");
  const [indicators, setIndicators] = useState<ChartIndicators>({
    ema: true,
    sma: true,
    bollinger: false,
    rsi: true,
  });
  const [paused, setPaused] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pinnedPrice, setPinnedPrice] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [crosshair, setCrosshair] = useState<CrosshairReadout | null>(null);

  // Preserve full 24h historical series + live 1s streaming ticks
  const [series, setSeries] = useState<TickPoint[]>(() => {
    const cutoff = openedAt - MAX_RANGE_MS;
    return (history ?? [])
      .filter((pt) => Number.isFinite(pt.t) && Number.isFinite(pt.p) && pt.t >= cutoff)
      .sort((a, b) => a.t - b.t)
      .slice(-MAX_POINTS);
  });

  // Merge newly arriving backend 24h history cleanly without overwriting live session ticks
  useEffect(() => {
    if (!history || history.length === 0) return;
    setSeries((current) => {
      const merged = new Map<number, number>();
      const cutoff = Date.now() - MAX_RANGE_MS;
      for (const pt of history) {
        if (Number.isFinite(pt.t) && Number.isFinite(pt.p) && pt.t >= cutoff) {
          merged.set(pt.t, pt.p);
        }
      }
      for (const pt of current) {
        if (pt.t >= cutoff) merged.set(pt.t, pt.p);
      }
      return [...merged.entries()]
        .map(([tVal, pVal]) => ({ t: tVal, p: pVal }))
        .sort((a, b) => a.t - b.t)
        .slice(-MAX_POINTS);
    });
  }, [history]);

  // Append incoming live ticks (one point per second unless paused)
  useEffect(() => {
    if (paused || livePrice === null || !Number.isFinite(livePrice)) return;
    setSeries((current) => {
      const last = current[current.length - 1];
      const at = Date.now();
      if (last && at - last.t < 1000) {
        return [...current.slice(0, -1), { t: last.t, p: livePrice }];
      }
      const cutoff = at - MAX_RANGE_MS;
      const trimmed = current.length >= MAX_POINTS
        ? current.filter((pt) => pt.t >= cutoff).slice(-(MAX_POINTS - 1))
        : current;
      return [...trimmed, { t: at, p: livePrice }];
    });
  }, [livePrice, dataUpdatedAt, paused]);

  // Keep wake lock & lock background scroll
  useWakeLock(true);
  useEffect(() => {
    setLiveModeActive(!feedLive);
  }, [feedLive]);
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

  const tfSpec = useMemo(() => getTimeframeSpec(timeframe), [timeframe]);
  const latestPointAt = series.length > 0 ? series[series.length - 1].t : openedAt;
  const visiblePoints = useMemo(() => {
    const cutoff = latestPointAt - tfSpec.windowSeconds * 1000;
    const sliced = series.filter((pt) => pt.t >= cutoff);
    return sliced.length >= 2 ? sliced : series.slice(-24);
  }, [latestPointAt, series, tfSpec.windowSeconds]);

  const candles = useMemo(
    () => buildOhlcCandles(visiblePoints, tfSpec.bucketSeconds),
    [visiblePoints, tfSpec.bucketSeconds],
  );

  // Derived technical indicators & sentiment summary for sidebar + HUD
  const closes = useMemo(() => candles.map((c) => c.close), [candles]);
  const ema9 = useMemo(() => computeEMA(closes, 9), [closes]);
  const sma20 = useMemo(() => computeSMA(closes, Math.min(20, Math.max(4, Math.floor(closes.length / 2)))), [closes]);
  const rsi14 = useMemo(() => computeRSI(closes, 14), [closes]);
  const sentiment = useMemo(
    () => computeTechnicalSentiment(candles, ema9, sma20, rsi14),
    [candles, ema9, rsi14, sma20],
  );

  const periodStats = useMemo(() => {
    if (candles.length === 0) return null;
    let high = -Infinity;
    let low = Infinity;
    let sum = 0;
    for (const c of candles) {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      sum += c.close;
    }
    const avg = sum / candles.length;
    const spread = high - low;
    const spreadPct = low > 0 ? (spread / low) * 100 : 0;
    return { high, low, avg, spread, spreadPct };
  }, [candles]);

  const activeCandle = crosshair?.candle ?? (candles.length > 0 ? candles[candles.length - 1] : null);
  const activeEma = crosshair ? crosshair.ema : (ema9.length > 0 ? ema9[ema9.length - 1] : null);
  const activeSma = crosshair ? crosshair.sma : (sma20.length > 0 ? sma20[sma20.length - 1] : null);
  const activeRsi = crosshair ? crosshair.rsi : (rsi14.length > 0 ? rsi14[rsi14.length - 1] : null);

  const baseline = yesterdayPrice !== null && yesterdayPrice > 0
    ? yesterdayPrice
    : visiblePoints[0]?.p ?? null;
  const displayedPrice = paused && activeCandle ? activeCandle.close : livePrice;
  const change = useMemo(() => {
    if (displayedPrice === null || baseline === null || baseline <= 0) return null;
    const diff = Math.round((displayedPrice - baseline) * 100) / 100;
    return {
      trend: diff > 0 ? ("up" as const) : diff < 0 ? ("down" as const) : ("flat" as const),
      diff,
      percent: (diff / baseline) * 100,
    };
  }, [baseline, displayedPrice]);

  const trend = change?.trend ?? "flat";
  const updatedTime = feedLive && dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString(locale)
    : updatedOn
      ? formatUtcTimestamp(updatedOn, locale)
      : "—";

  const recentTape = useMemo(() => {
    const tail = series.slice(-14);
    const out: { t: number; p: number; dir: "up" | "down" | "flat"; delta: number }[] = [];
    for (let i = tail.length - 1; i >= 0; i -= 1) {
      const prev = i > 0 ? tail[i - 1].p : tail[i].p;
      const delta = tail[i].p - prev;
      out.push({
        t: tail[i].t,
        p: tail[i].p,
        dir: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
        delta,
      });
    }
    return out;
  }, [series]);

  const toggleIndicator = (key: keyof ChartIndicators) => {
    setIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePinToggle = () => {
    if (pinnedPrice !== null) {
      setPinnedPrice(null);
      return;
    }
    const target = crosshair?.candle.close ?? livePrice;
    if (target !== null && Number.isFinite(target)) {
      setPinnedPrice(Math.round(target * 100) / 100);
    }
  };

  const pinnedDiff = pinnedPrice !== null && livePrice !== null
    ? {
        diff: livePrice - pinnedPrice,
        pct: pinnedPrice > 0 ? ((livePrice - pinnedPrice) / pinnedPrice) * 100 : 0,
      }
    : null;

  return (
    <div
      aria-label={t("liveModeTitle")}
      aria-modal="true"
      className="live-mode tv-terminal"
      data-metal={metal}
      data-sidebar={sidebarOpen ? "open" : "closed"}
      data-trend={trend}
      ref={fullscreen.ref}
      role="dialog"
    >
      {/* 1. Top TradingView Command Bar */}
      <header className="tv-header">
        <div className="tv-header-left">
          <span className="tv-symbol-badge">
            <MetalEmblem metal={metal} size={24} />
          </span>
          <div className="tv-symbol-info">
            <div className="tv-symbol-row">
              <strong>{symbolCode}</strong>
              <span className="tv-unit-pill">/ {unitLabel}</span>
              <span className="tv-live-chip" data-state={paused ? "paused" : feedLive ? "live" : "poll"}>
                <i aria-hidden="true" />
                {paused ? "PAUSED" : feedLive ? t("liveBadge") : "SYNC"}
              </span>
            </div>
            <span className="tv-source-sub">
              <Signal aria-hidden="true" size={12} />
              <span>{priceLabel} · {feedLive ? sourceLabel : t("liveSourcePolling")}</span>
            </span>
          </div>
        </div>

        <div className="tv-header-price">
          <div className="tv-spot-price tabular-nums">
            {displayedPrice === null ? "—" : <AnimatedNumber duration={360} format={formatPrice} value={displayedPrice} />}
          </div>
          {change && (
            <div className="tv-spot-change" data-trend={change.trend}>
              {change.trend === "up" ? (
                <ArrowUpRight aria-hidden="true" size={15} />
              ) : change.trend === "down" ? (
                <ArrowDownRight aria-hidden="true" size={15} />
              ) : null}
              <span className="tabular-nums">
                {change.diff > 0 ? "+" : change.diff < 0 ? "\u2212" : ""}
                <AnimatedNumber duration={360} format={formatAbsDiff} value={change.diff} />
                {" ("}
                <AnimatedNumber duration={360} format={formatPercentDiff} value={Math.round(change.percent * 100) / 100} />
                {")"}
              </span>
            </div>
          )}
        </div>

        <div className="tv-header-actions">
          <LiveClock locale={locale} />
          <button
            aria-label={paused ? "Resume live stream" : "Pause live stream"}
            aria-pressed={paused}
            className="tv-icon-btn"
            data-active={paused ? "true" : "false"}
            onClick={() => setPaused((p) => !p)}
            title={paused ? "Resume live updates" : "Pause live updates"}
            type="button"
          >
            {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
          </button>
          <button
            aria-label={sidebarOpen ? "Hide market telemetry panel" : "Show market telemetry panel"}
            aria-pressed={sidebarOpen}
            className="tv-icon-btn tv-desktop-only"
            data-active={sidebarOpen ? "true" : "false"}
            onClick={() => setSidebarOpen((open) => !open)}
            title="Toggle market panel"
            type="button"
          >
            <PanelsTopLeft aria-hidden="true" size={16} />
          </button>
          {!fullscreen.unavailable && (
            <button
              aria-label={fullscreen.isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="tv-icon-btn"
              onClick={() => void fullscreen.toggle()}
              title={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              type="button"
            >
              {fullscreen.isFullscreen ? <Minimize aria-hidden="true" size={16} /> : <Maximize aria-hidden="true" size={16} />}
            </button>
          )}
          <button
            aria-label={t("liveClose")}
            className="tv-icon-btn tv-close-btn"
            onClick={onClose}
            title={`${t("liveClose")} (Esc)`}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>
      </header>

      {/* 2. TradingView Chart Toolbar: Timeframes (1m..24h), Chart Style, Indicators, Zoom & Pin */}
      <div className="tv-toolbar">
        <div aria-label="Timeframe" className="tv-tool-group tv-tf-group" role="group">
          {LIVE_TIMEFRAMES.map((tf) => (
            <button
              aria-pressed={timeframe === tf.id}
              className="tv-pill-btn"
              data-active={timeframe === tf.id ? "true" : "false"}
              key={tf.id}
              onClick={() => {
                setTimeframe(tf.id);
                setZoom(1);
              }}
              type="button"
            >
              {tf.label}
            </button>
          ))}
        </div>

        <span aria-hidden="true" className="tv-tool-divider" />

        <div aria-label="Chart type" className="tv-tool-group" role="group">
          {([
            { id: "candles", label: "Candles" },
            { id: "area", label: "Area" },
            { id: "line", label: "Line" },
          ] as const).map((mode) => (
            <button
              aria-pressed={chartStyle === mode.id}
              className="tv-pill-btn"
              data-active={chartStyle === mode.id ? "true" : "false"}
              key={mode.id}
              onClick={() => setChartStyle(mode.id)}
              type="button"
            >
              {mode.label}
            </button>
          ))}
        </div>

        <span aria-hidden="true" className="tv-tool-divider" />

        <div aria-label="Technical indicators" className="tv-tool-group" role="group">
          <button
            aria-pressed={indicators.ema}
            className="tv-ind-btn"
            data-active={indicators.ema ? "true" : "false"}
            data-ind="ema"
            onClick={() => toggleIndicator("ema")}
            type="button"
          >
            <i aria-hidden="true" />EMA 9
          </button>
          <button
            aria-pressed={indicators.sma}
            className="tv-ind-btn"
            data-active={indicators.sma ? "true" : "false"}
            data-ind="sma"
            onClick={() => toggleIndicator("sma")}
            type="button"
          >
            <i aria-hidden="true" />SMA 20
          </button>
          <button
            aria-pressed={indicators.bollinger}
            className="tv-ind-btn"
            data-active={indicators.bollinger ? "true" : "false"}
            data-ind="bb"
            onClick={() => toggleIndicator("bollinger")}
            type="button"
          >
            <i aria-hidden="true" />BB
          </button>
          <button
            aria-pressed={indicators.rsi}
            className="tv-ind-btn"
            data-active={indicators.rsi ? "true" : "false"}
            data-ind="rsi"
            onClick={() => toggleIndicator("rsi")}
            type="button"
          >
            <i aria-hidden="true" />RSI 14
          </button>
        </div>

        <span aria-hidden="true" className="tv-tool-divider" />

        <div aria-label="Chart tools and zoom" className="tv-tool-group tv-zoom-group" role="group">
          <button
            aria-pressed={pinnedPrice !== null}
            className="tv-ind-btn"
            data-active={pinnedPrice !== null ? "true" : "false"}
            data-ind="pin"
            onClick={handlePinToggle}
            title="Pin a horizontal reference price line (or double-click chart)"
            type="button"
          >
            <i aria-hidden="true" />
            {pinnedPrice !== null ? `Clear Pin` : "Pin Line"}
          </button>
          <button
            aria-label="Zoom out"
            className="tv-mini-btn"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, Math.round((z / 1.35) * 100) / 100))}
            type="button"
          >
            <Minus aria-hidden="true" size={14} />
          </button>
          <button
            aria-label="Zoom in"
            className="tv-mini-btn"
            disabled={zoom >= 6}
            onClick={() => setZoom((z) => Math.min(6, Math.round(z * 1.35 * 100) / 100))}
            type="button"
          >
            <Plus aria-hidden="true" size={14} />
          </button>
          <button
            aria-label="Reset chart zoom"
            className="tv-mini-btn"
            disabled={zoom === 1 && pinnedPrice === null}
            onClick={() => {
              setZoom(1);
              setPinnedPrice(null);
            }}
            title="Reset view"
            type="button"
          >
            <RotateCcw aria-hidden="true" size={13} />
          </button>
        </div>
      </div>

      {/* 3. Split TradingView Workspace: Interactive Chart Stage + Market Telemetry Sidebar */}
      <div className="tv-workspace">
        <section aria-label={t("priceChart")} className="tv-stage">
          {/* Floating OHLCV + Indicator Legend HUD */}
          <div className="tv-ohlc-hud">
            <div className="tv-ohlc-values tabular-nums">
              <span><b>O</b> {activeCandle ? formatPrice(activeCandle.open) : "—"}</span>
              <span className="is-up"><b>H</b> {activeCandle ? formatPrice(activeCandle.high) : "—"}</span>
              <span className="is-down"><b>L</b> {activeCandle ? formatPrice(activeCandle.low) : "—"}</span>
              <span><b>C</b> {activeCandle ? formatPrice(activeCandle.close) : "—"}</span>
            </div>
            <div className="tv-ind-readouts tabular-nums">
              {indicators.ema && (
                <span data-ind="ema">EMA9 {activeEma !== null ? formatPrice(activeEma) : "—"}</span>
              )}
              {indicators.sma && (
                <span data-ind="sma">SMA20 {activeSma !== null ? formatPrice(activeSma) : "—"}</span>
              )}
              {indicators.rsi && (
                <span data-ind="rsi">RSI14 {activeRsi !== null ? activeRsi.toFixed(1) : "—"}</span>
              )}
              {pinnedPrice !== null && pinnedDiff && (
                <span data-ind="pin">
                  PIN {formatPrice(pinnedPrice)} ({pinnedDiff.diff >= 0 ? "+" : "\u2212"}
                  {Math.abs(pinnedDiff.pct).toFixed(2)}%)
                </span>
              )}
            </div>
          </div>

          <TradingViewChart
            baseline={baseline}
            candles={candles}
            chartStyle={chartStyle}
            formatPrice={formatPrice}
            indicators={indicators}
            livePrice={displayedPrice}
            locale={locale}
            metal={metal}
            onCrosshairChange={setCrosshair}
            onPinPrice={setPinnedPrice}
            onZoomChange={setZoom}
            pinnedPrice={pinnedPrice}
            waitingText={`${t("liveBadge")}\u2026`}
            windowSeconds={tfSpec.windowSeconds}
            zoom={zoom}
          />
        </section>

        {sidebarOpen && (
          <aside aria-label="Market telemetry and live tape" className="tv-sidebar">
            {/* Technical Sentiment Gauge */}
            <div className="tv-side-card">
              <div className="tv-side-head">
                <span className="tv-side-title">
                  <ChartNoAxesCombined aria-hidden="true" size={14} />
                  Technicals ({tfSpec.label})
                </span>
                <span className="tv-sentiment-badge" data-tone={sentiment.tone}>
                  {sentiment.label}
                </span>
              </div>
              <div aria-hidden="true" className="tv-gauge-track">
                <span className="tv-gauge-needle" style={{ left: `${sentiment.score}%` }} />
              </div>
              <div className="tv-gauge-labels">
                <span>Sell</span>
                <span>Neutral</span>
                <span>Buy</span>
              </div>
              <div className="tv-side-chips">
                <span>EMA: <b data-tone={sentiment.emaSignal === "bullish" ? "up" : sentiment.emaSignal === "bearish" ? "down" : "flat"}>{sentiment.emaSignal}</b></span>
                <span>RSI: <b>{sentiment.rsiValue === null ? "—" : sentiment.rsiValue.toFixed(1)}</b></span>
              </div>
            </div>

            {/* Range Telemetry KPIs */}
            <div className="tv-side-card">
              <div className="tv-side-head">
                <span className="tv-side-title">
                  <Activity aria-hidden="true" size={14} />
                  {tfSpec.label} Range Stats
                </span>
                <span className="tv-side-meta">{candles.length} bars</span>
              </div>
              <dl className="tv-kpi-grid tabular-nums">
                <div>
                  <dt><TrendingUp aria-hidden="true" size={12} /> {t("liveHigh")}</dt>
                  <dd className="is-up">{periodStats ? formatPrice(periodStats.high) : "—"}</dd>
                </div>
                <div>
                  <dt><TrendingDown aria-hidden="true" size={12} /> {t("liveLow")}</dt>
                  <dd className="is-down">{periodStats ? formatPrice(periodStats.low) : "—"}</dd>
                </div>
                <div>
                  <dt>Spread</dt>
                  <dd>{periodStats ? `${formatPrice(periodStats.spread)} (${periodStats.spreadPct.toFixed(2)}%)` : "—"}</dd>
                </div>
                <div>
                  <dt>Avg / VWAP</dt>
                  <dd>{periodStats ? formatPrice(periodStats.avg) : "—"}</dd>
                </div>
                <div>
                  <dt>{t("liveUpdatedAt")}</dt>
                  <dd>{updatedTime}</dd>
                </div>
                <div>
                  <dt>Zoom</dt>
                  <dd>{zoom.toFixed(1)}x</dd>
                </div>
              </dl>
            </div>

            {/* Accessible Live Tick Tape */}
            <div className="tv-side-card tv-tape-card">
              <div className="tv-side-head">
                <span className="tv-side-title">Live Tick Tape</span>
                <span className="tv-side-meta">{series.length} pts</span>
              </div>
              <div className="tv-tape-list" role="table" aria-label="Recent live price ticks">
                {recentTape.length === 0 ? (
                  <p className="tv-tape-empty">{t("liveBadge")}…</p>
                ) : (
                  recentTape.map((row, idx) => (
                    <div className="tv-tape-row tabular-nums" data-dir={row.dir} key={`${row.t}-${idx}`} role="row">
                      <span className="tv-tape-time" role="cell">
                        {new Date(row.t).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                      </span>
                      <strong className="tv-tape-price" role="cell">{formatPrice(row.p)}</strong>
                      <span className="tv-tape-delta" role="cell">
                        {row.dir === "up" ? "▲" : row.dir === "down" ? "▼" : "•"}
                        {row.delta === 0 ? "0.00" : `${row.delta > 0 ? "+" : "\u2212"}${Math.abs(row.delta).toFixed(2)}`}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
