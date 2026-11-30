"use client";

import { Activity, ArrowDownRight, ArrowUpRight, Maximize, Minimize, Scale } from "lucide-react";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { AnimatedNumber } from "@/components/animated-number";
import { GoldBullionArt } from "@/components/gold-bullion-art";
import { GoldIcon } from "@/components/icons/gold-icon";
import { TelegramCta } from "@/components/landing/telegram-cta";
import { LiveTicker, type TickerPoint } from "@/components/live-ticker";
import { formatUsd } from "@/features/gold-trading/gold-format";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { useInView } from "@/hooks/use-in-view";
import { useListMotion } from "@/hooks/use-list-motion";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useMarketSession } from "@/hooks/use-market-session";
import { usePageVisible } from "@/hooks/use-page-visible";
import { formatSigned } from "@/lib/number-format";
import { useLanguage, type TranslationKey } from "@/providers/language-provider";

type MarketUnit = "damlung" | "chi" | "hun";
type FeedStatus = "connecting" | "live" | "failed";
type Direction = "up" | "down" | "flat";

const MARKET_UNITS: { id: MarketUnit; label: TranslationKey; divisor: number }[] = [
  { id: "damlung", label: "damlungUnit", divisor: 1 },
  { id: "chi", label: "chiUnit", divisor: 10 },
  { id: "hun", label: "hunUnit", divisor: 100 },
];

const CHART_WINDOWS = [
  { id: "1m", ms: 60_000 },
  { id: "2m", ms: 120_000 },
] as const;
type ChartWindow = (typeof CHART_WINDOWS)[number]["id"];

/** Start loading the feed a little before the section scrolls into view. */
const FEED_ROOT_MARGIN = "300px 0px";
const PERCENT_FORMAT = { maximumFractionDigits: 3 } as const;

const directionOf = (value: number): Direction => (value > 0 ? "up" : value < 0 ? "down" : "flat");

function TrendIcon({ direction, size }: { direction: Direction; size: number }) {
  if (direction === "up") return <ArrowUpRight aria-hidden="true" size={size} />;
  if (direction === "down") return <ArrowDownRight aria-hidden="true" size={size} />;
  return null;
}

interface MarketFormat {
  price: (value: number) => string;
  /** Signed money, for example "+$1.20". */
  change: (value: number) => string;
}

interface MarketHeroProps {
  price: number | null;
  unit: MarketUnit;
  unitLabel: string;
  format: MarketFormat;
  status: FeedStatus;
  statusText: string;
  direction: Direction;
  /** Change since the first price of this visit, in the selected unit. */
  change: number | null;
  changePercent: string | null;
}

const MarketHero = memo(function MarketHero({
  price,
  unit,
  unitLabel,
  format,
  status,
  statusText,
  direction,
  change,
  changePercent,
}: MarketHeroProps) {
  const { t } = useLanguage();
  return (
    <div className="landing-market-hero">
      <div className="landing-market-price-panel">
        <div className="landing-market-brandline">
          <span className="landing-market-status" data-status={status}>
            <i />
            {statusText}
          </span>
          <span className="landing-market-source">
            <Activity aria-hidden="true" size={15} />
            {t("landingMarketSource")}
          </span>
        </div>
        <div className="landing-market-price-row">
          {price === null ? (
            <p className="landing-market-price-placeholder">{t("priceUnavailable")}</p>
          ) : (
            <>
              <AnimatedNumber className="landing-market-price" duration={450} format={format.price} key={unit} value={price} />
              <span className="landing-market-unit">/ {unitLabel}</span>
            </>
          )}
        </div>
        <div className="landing-market-change" data-trend={direction}>
          {direction === "flat" ? <span className="landing-market-change-dash" /> : <TrendIcon direction={direction} size={20} />}
          <strong>{change === null ? "—" : format.change(change)}</strong>
          <span>{changePercent ?? "—"}</span>
        </div>
      </div>
      <div className="landing-market-brand">
        <div className="landing-market-brand-copy">
          <p className="landing-market-eyebrow">{t("landingMarketTitle")}</p>
          <p className="landing-market-description">{t("landingMarketDescription")}</p>
        </div>
        <div className="landing-market-art">
          <GoldBullionArt />
        </div>
      </div>
    </div>
  );
});

interface MarketChartPanelProps {
  price: number | null;
  series: TickerPoint[];
  status: FeedStatus;
  statusText: string;
  unit: MarketUnit;
  onUnitChange: (unit: MarketUnit) => void;
  chartWindow: ChartWindow;
  onWindowChange: (window: ChartWindow) => void;
  formatPrice: (value: number) => string;
  formatClock: (time: number) => string;
  isFullscreen: boolean;
  fullscreenUnavailable: boolean;
  onToggleFullscreen: () => void;
}

const MarketChartPanel = memo(function MarketChartPanel({
  price,
  series,
  status,
  statusText,
  unit,
  onUnitChange,
  chartWindow,
  onWindowChange,
  formatPrice,
  formatClock,
  isFullscreen,
  fullscreenUnavailable,
  onToggleFullscreen,
}: MarketChartPanelProps) {
  const { t } = useLanguage();
  const selected = MARKET_UNITS.find((item) => item.id === unit) ?? MARKET_UNITS[0];
  const windowMs = CHART_WINDOWS.find((item) => item.id === chartWindow)?.ms ?? CHART_WINDOWS[1].ms;

  return (
    <div className="landing-market-chart-panel">
      <div className="landing-market-chart-toolbar">
        <div className="landing-market-chart-title">
          <p>{t("priceChart")}</p>
          <span data-status={status}>
            <i />
            {statusText}
          </span>
        </div>
        <div className="landing-market-chart-controls">
          <div aria-label={t("priceChart")} className="landing-market-window">
            {CHART_WINDOWS.map((item) => (
              <button aria-pressed={chartWindow === item.id} key={item.id} onClick={() => onWindowChange(item.id)} type="button">
                {item.id}
              </button>
            ))}
          </div>
          <div aria-label={t("pricePerUnit", { unit: t(selected.label) })} className="landing-market-units">
            {MARKET_UNITS.map((item) => (
              <button aria-pressed={unit === item.id} key={item.id} onClick={() => onUnitChange(item.id)} type="button">
                {t(item.label)}
              </button>
            ))}
          </div>
          <button
            aria-label={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
            aria-pressed={isFullscreen}
            className="landing-market-fullscreen"
            onClick={onToggleFullscreen}
            title={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
            type="button"
          >
            {isFullscreen ? <Minimize aria-hidden="true" size={15} /> : <Maximize aria-hidden="true" size={15} />}
            <span>{isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}</span>
          </button>
          {fullscreenUnavailable && (
            <span className="landing-market-fullscreen-error" role="status">
              {t("fullscreenUnavailable")}
            </span>
          )}
        </div>
      </div>
      {price === null ? (
        <div className="landing-market-chart-wait">{statusText}</div>
      ) : (
        <div className="landing-market-chart-ticker">
          <LiveTicker
            chartLabel={t("priceChart")}
            chartWindowMs={windowMs}
            formatPrice={formatPrice}
            formatTime={formatClock}
            interactive
            price={price}
            series={series}
            showLastLabel
            showPrice={false}
            waitingText={statusText}
          />
        </div>
      )}
    </div>
  );
});

const MarketActivity = memo(function MarketActivity({
  entries,
  divisor,
  statusText,
  locale,
}: {
  entries: TickerPoint[];
  divisor: number;
  statusText: string;
  locale: string;
}) {
  const { t } = useLanguage();
  const listRef = useRef<HTMLOListElement>(null);
  useListMotion(listRef, entries);
  return (
    <aside aria-label={t("landingMarketActivity")} className="landing-market-activity">
      <h3>
        <Activity aria-hidden="true" size={17} />
        {t("landingMarketActivity")}
      </h3>
      {entries.length ? (
        <ol ref={listRef}>
          {/* Newest first. Rows are keyed by their tick: new rows animate in, the others glide down. */}
          {entries.map((entry) => (
            <li data-activity-key={`${entry.t}-${entry.p}`} key={`${entry.t}-${entry.p}`}>
              <span aria-hidden="true" className="landing-market-activity-dot" />
              <div>
                <time dateTime={new Date(entry.t).toISOString()}>
                  {new Date(entry.t).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </time>
                <strong>{formatUsd(String(entry.p / divisor), locale)}</strong>
                <small>{t("landingMarketSource")}</small>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="landing-market-activity-empty">{statusText}</p>
      )}
    </aside>
  );
});

const MarketStats = memo(function MarketStats({
  high,
  low,
  unit,
  direction,
  change,
  format,
}: {
  high: number | null;
  low: number | null;
  unit: MarketUnit;
  direction: Direction;
  change: number | null;
  format: MarketFormat;
}) {
  const { t } = useLanguage();
  return (
    <div className="landing-market-stats">
      <div>
        <span className="landing-market-stat-icon">
          <Scale aria-hidden="true" size={23} />
        </span>
        <span className="landing-market-stat-label">{t("liveHigh")}</span>
        <strong>{high === null ? "—" : <AnimatedNumber duration={500} format={format.price} key={unit} value={high} />}</strong>
      </div>
      <div>
        <span className="landing-market-stat-icon">
          <GoldIcon aria-hidden="true" size={23} />
        </span>
        <span className="landing-market-stat-label">{t("liveLow")}</span>
        <strong>{low === null ? "—" : <AnimatedNumber duration={500} format={format.price} key={unit} value={low} />}</strong>
      </div>
      <div data-trend={direction}>
        <span className="landing-market-stat-icon">
          <Activity aria-hidden="true" size={23} />
        </span>
        <span className="landing-market-stat-label">{t("liveSinceOpened")}</span>
        <strong>
          {change === null ? (
            "—"
          ) : (
            <>
              <TrendIcon direction={direction} size={15} />
              <AnimatedNumber duration={500} format={format.change} value={change} />
            </>
          )}
        </strong>
      </div>
    </div>
  );
});

/**
 * The live market section of the landing page.
 * The feed is a direct WebSocket from the browser (no API call). It connects only while the section
 * is on, or near, the screen and the tab is in front, so the rest of the page never pays for it.
 */
export function LandingMarket() {
  const { t, locale } = useLanguage();
  const [sectionRef, nearScreen] = useInView<HTMLElement>(FEED_ROOT_MARGIN);
  const pageVisible = usePageVisible();
  const active = nearScreen && pageVisible;

  const feed = useLiveGoldFeed(active);
  const session = useMarketSession(feed.price, feed.updatedAt);
  const [unit, setUnit] = useState<MarketUnit>("damlung");
  const [chartWindow, setChartWindow] = useState<ChartWindow>("2m");
  const fullscreen = useFullscreen<HTMLDivElement>();

  const selected = MARKET_UNITS.find((item) => item.id === unit) ?? MARKET_UNITS[0];
  const { divisor } = selected;

  const format = useMemo<MarketFormat>(
    () => ({
      price: (value) => formatUsd(String(value), locale),
      change: (value) => `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${formatUsd(String(Math.abs(value)), locale)}`,
    }),
    [locale],
  );
  const formatClock = useCallback((time: number) => new Date(time).toLocaleTimeString(locale), [locale]);

  // Everything is stored in USD per damlung and converted to the selected unit only for display.
  const chartSeries = useMemo(() => session.prices.map((point) => ({ t: point.t, p: point.p / divisor })), [session.prices, divisor]);
  const activityEntries = useMemo(
    () => [...session.activity].reverse().map((entry) => ({ t: entry.t, p: entry.p })),
    [session.activity],
  );

  const statusText =
    feed.status === "live" ? t("liveBadge") : feed.status === "failed" ? t("landingMarketReconnecting") : t("landingMarketConnecting");
  const price = feed.price === null ? null : feed.price / divisor;
  const sinceStart = feed.price !== null && session.startPrice !== null ? feed.price - session.startPrice : null;
  const direction = directionOf(sinceStart ?? 0);
  const change = sinceStart === null ? null : sinceStart / divisor;
  const changePercent =
    sinceStart !== null && session.startPrice ? formatSigned((sinceStart / session.startPrice) * 100, locale, PERCENT_FORMAT, "%") : null;

  return (
    <section aria-labelledby="market-title" className="landing-market-section reveal" id="market" ref={sectionRef}>
      <h2 className="sr-only" id="market-title">
        {t("landingMarketTitle")}
      </h2>
      <div
        className="landing-market-card"
        data-active={active ? "true" : "false"}
        data-status={feed.status}
        data-trend={direction}
        ref={fullscreen.ref}
      >
        <div aria-hidden="true" className="landing-market-orb landing-market-orb-a" />
        <div aria-hidden="true" className="landing-market-orb landing-market-orb-b" />

        <MarketHero
          change={change}
          changePercent={changePercent}
          direction={direction}
          format={format}
          price={price}
          status={feed.status}
          statusText={statusText}
          unit={unit}
          unitLabel={t(selected.label)}
        />

        <div className="landing-market-dashboard">
          <MarketChartPanel
            chartWindow={chartWindow}
            formatClock={formatClock}
            formatPrice={format.price}
            fullscreenUnavailable={fullscreen.unavailable}
            isFullscreen={fullscreen.isFullscreen}
            onToggleFullscreen={() => void fullscreen.toggle()}
            onUnitChange={setUnit}
            onWindowChange={setChartWindow}
            price={price}
            series={chartSeries}
            status={feed.status}
            statusText={statusText}
            unit={unit}
          />
          <MarketActivity divisor={divisor} entries={activityEntries} locale={locale} statusText={statusText} />
        </div>

        <MarketStats
          change={change}
          direction={direction}
          format={format}
          high={session.high === null ? null : session.high / divisor}
          low={session.low === null ? null : session.low / divisor}
          unit={unit}
        />

        <div className="landing-market-footer">
          <p className="landing-market-updated">
            {feed.updatedAt ? t("updated", { date: new Date(feed.updatedAt).toLocaleTimeString(locale) }) : "\u00A0"}
          </p>
          <div className="landing-market-cta">
            <p>{t("landingMarketCta")}</p>
            <TelegramCta id="landing-market-cta" size="md" />
          </div>
        </div>
      </div>
    </section>
  );
}
