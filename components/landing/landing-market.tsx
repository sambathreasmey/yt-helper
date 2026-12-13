"use client";

import { Activity, ArrowDownRight, ArrowUpRight, Maximize, Minimize, PlatinumIcon, Scale, SilverIcon } from "@/components/icons";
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

type MarketMetal = "gold" | "silver" | "platinum";
type MarketUnit = "damlung" | "chi" | "hun" | "troy_ounce" | "gram" | "kilogram";
type FeedStatus = "connecting" | "live" | "failed";
type Direction = "up" | "down" | "flat";

interface MarketUnitOption {
  id: MarketUnit;
  label: TranslationKey;
  divisor: number;
}

const GOLD_MARKET_UNITS: MarketUnitOption[] = [
  { id: "damlung", label: "damlungUnit", divisor: 1 },
  { id: "chi", label: "chiUnit", divisor: 10 },
  { id: "hun", label: "hunUnit", divisor: 100 },
];

const SILVER_MARKET_UNITS: MarketUnitOption[] = [
  { id: "troy_ounce", label: "silverTroyOunce", divisor: 1 },
  { id: "gram", label: "silverGram", divisor: 31.1034768 },
  { id: "kilogram", label: "silverKilogram", divisor: 31.1034768 / 1000 },
];

const PLATINUM_MARKET_UNITS: MarketUnitOption[] = [
  { id: "troy_ounce", label: "platinumTroyOunce", divisor: 1 },
  { id: "gram", label: "platinumGram", divisor: 31.1034768 },
  { id: "kilogram", label: "platinumKilogram", divisor: 31.1034768 / 1000 },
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
  metal: MarketMetal;
  onMetalChange: (metal: MarketMetal) => void;
  unit: MarketUnit;
  unitLabel: string;
  format: MarketFormat;
  status: FeedStatus;
  statusText: string;
  sourceText: string;
  direction: Direction;
  /** Change since the first price of this visit, in the selected unit. */
  change: number | null;
  changePercent: string | null;
}

const MarketHero = memo(function MarketHero({
  price,
  metal,
  onMetalChange,
  unit,
  unitLabel,
  format,
  status,
  statusText,
  sourceText,
  direction,
  change,
  changePercent,
}: MarketHeroProps) {
  const { t } = useLanguage();
  return (
    <div className="landing-market-hero">
      <div className="landing-market-price-panel">
        <div aria-label={t("silverChooseMetal")} className="landing-market-metal-switch" role="group">
          <button aria-pressed={metal === "gold"} onClick={() => onMetalChange("gold")} type="button">
            {t("goldPrice")}
          </button>
          <button aria-pressed={metal === "silver"} onClick={() => onMetalChange("silver")} type="button">
            {t("silverPrice")}
          </button>
          <button aria-pressed={metal === "platinum"} onClick={() => onMetalChange("platinum")} type="button">
            {t("platinumPrice")}
          </button>
        </div>
        <div className="landing-market-brandline">
          <span className="landing-market-status" data-status={status}>
            <i />
            {statusText}
          </span>
          <span className="landing-market-source">
            <Activity aria-hidden="true" size={15} />
            {sourceText}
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
          <p className="landing-market-eyebrow">{t(metal === "gold" ? "landingMarketTitle" : metal === "silver" ? "landingSilverMarketTitle" : "landingPlatinumMarketTitle")}</p>
          <p className="landing-market-description">{t(metal === "gold" ? "landingMarketDescription" : metal === "silver" ? "landingSilverMarketDescription" : "landingPlatinumMarketDescription")}</p>
        </div>
        <div className="landing-market-art">
          {metal === "gold" ? (
            <GoldBullionArt />
          ) : metal === "silver" ? (
            <SilverIcon aria-hidden="true" className="landing-market-silver-art" strokeWidth={1.35} />
          ) : (
            <PlatinumIcon aria-hidden="true" className="landing-market-silver-art" strokeWidth={1.35} />
          )}
        </div>
      </div>
    </div>
  );
});

interface MarketChartPanelProps {
  price: number | null;
  series: TickerPoint[];
  units: MarketUnitOption[];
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
  units,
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
  const selected = units.find((item) => item.id === unit) ?? units[0];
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
            {units.map((item) => (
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
  sourceText,
  locale,
}: {
  entries: TickerPoint[];
  divisor: number;
  statusText: string;
  sourceText: string;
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
                <small>{sourceText}</small>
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
  metal,
  direction,
  change,
  format,
}: {
  high: number | null;
  low: number | null;
  unit: MarketUnit;
  metal: MarketMetal;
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
          {metal === "gold" ? (
            <GoldIcon aria-hidden="true" size={23} />
          ) : metal === "silver" ? (
            <SilverIcon aria-hidden="true" size={23} />
          ) : (
            <PlatinumIcon aria-hidden="true" size={23} />
          )}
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
  const [metal, setMetal] = useState<MarketMetal>("gold");
  const [metalDir, setMetalDir] = useState<"next" | "prev">("next");
  const feed = useLiveGoldFeed(active, 250, { includePlatinum: metal === "platinum" });
  const goldSession = useMarketSession(feed.price, feed.updatedAt);
  const silverSession = useMarketSession(feed.silverOuncePrice, feed.silverUpdatedAt);
  const platinumSession = useMarketSession(feed.platinumOuncePrice, feed.platinumUpdatedAt);
  const [unit, setUnit] = useState<MarketUnit>("damlung");
  const [chartWindow, setChartWindow] = useState<ChartWindow>("2m");
  const fullscreen = useFullscreen<HTMLDivElement>();
  const onMetalChange = useCallback((next: MarketMetal) => {
    const order: Record<MarketMetal, number> = { gold: 0, silver: 1, platinum: 2 };
    setMetal((prev) => {
      setMetalDir(order[next] >= order[prev] ? "next" : "prev");
      return next;
    });
    setUnit(next === "gold" ? "damlung" : "troy_ounce");
  }, []);
  const units = metal === "gold"
    ? GOLD_MARKET_UNITS
    : metal === "silver" ? SILVER_MARKET_UNITS : PLATINUM_MARKET_UNITS;
  const selected = units.find((item) => item.id === unit) ?? units[0];
  const { divisor } = selected;
  const session = metal === "gold" ? goldSession : metal === "silver" ? silverSession : platinumSession;
  const rawPrice = metal === "gold" ? feed.price : metal === "silver" ? feed.silverOuncePrice : feed.platinumOuncePrice;

  const format = useMemo<MarketFormat>(
    () => ({
      price: (value) => formatUsd(String(value), locale),
      change: (value) => `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${formatUsd(String(Math.abs(value)), locale)}`,
    }),
    [locale],
  );
  const formatClock = useCallback((time: number) => new Date(time).toLocaleTimeString(locale), [locale]);

  // Session prices stay in the feed's base unit; conversions only affect display.
  const chartSeries = useMemo(() => session.prices.map((point) => ({ t: point.t, p: point.p / divisor })), [session.prices, divisor]);
  const activityEntries = useMemo(
    () => [...session.activity].reverse().map((entry) => ({ t: entry.t, p: entry.p })),
    [session.activity],
  );

  const selectedFeedIsLive = metal === "gold"
    ? feed.status === "live" && feed.price !== null
    : metal === "silver"
      ? feed.status === "live"
        && feed.silverOuncePrice !== null
        && feed.silverUpdatedAt !== null
        && feed.updatedAt !== null
        && feed.updatedAt - feed.silverUpdatedAt <= 60_000
      : feed.platinumStatus === "live"
        && feed.platinumOuncePrice !== null
        && feed.platinumUpdatedAt !== null
        && Date.now() - feed.platinumUpdatedAt <= 60_000;
  const selectedStatus = metal === "platinum" ? feed.platinumStatus : feed.status;
  const marketStatus: FeedStatus = !selectedFeedIsLive && selectedStatus === "live" ? "connecting" : selectedStatus;
  const statusText = metal !== "gold" && !selectedFeedIsLive && selectedStatus === "live"
    ? t(metal === "silver" ? "landingSilverUnavailable" : "landingPlatinumUnavailable")
    : marketStatus === "live"
      ? t("liveBadge")
      : marketStatus === "failed"
        ? t("landingMarketReconnecting")
        : t("landingMarketConnecting");
  const sourceText = t(metal === "gold"
    ? "landingMarketSource"
    : metal === "silver" ? "landingSilverMarketSource" : "landingPlatinumMarketSource");
  const price = rawPrice === null ? null : rawPrice / divisor;
  const selectedUpdatedAt = metal === "gold"
    ? feed.updatedAt
    : metal === "silver" ? feed.silverUpdatedAt : feed.platinumUpdatedAt;
  const sinceStart = rawPrice !== null && session.startPrice !== null ? rawPrice - session.startPrice : null;
  const direction = directionOf(sinceStart ?? 0);
  const change = sinceStart === null ? null : sinceStart / divisor;
  const changePercent =
    sinceStart !== null && session.startPrice ? formatSigned((sinceStart / session.startPrice) * 100, locale, PERCENT_FORMAT, "%") : null;

  return (
    <section aria-labelledby="market-title" className="landing-market-section reveal" id="market" ref={sectionRef}>
      <h2 className="sr-only" id="market-title">
        {t(metal === "gold" ? "landingMarketTitle" : metal === "silver" ? "landingSilverMarketTitle" : "landingPlatinumMarketTitle")}
      </h2>
      <div
        className="landing-market-card"
        data-active={active ? "true" : "false"}
        data-metal={metal}
        data-status={marketStatus}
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
          metal={metal}
          onMetalChange={onMetalChange}
          price={price}
          sourceText={sourceText}
          status={marketStatus}
          statusText={statusText}
          unit={unit}
          unitLabel={t(selected.label)}
        />

        <div className="landing-market-dashboard market-metal-slide" data-dir={metalDir} key={`market-${metal}`}>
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
            status={marketStatus}
            statusText={statusText}
            units={units}
            unit={unit}
          />
          <MarketActivity divisor={divisor} entries={activityEntries} locale={locale} sourceText={sourceText} statusText={statusText} />
        </div>

        <MarketStats
          change={change}
          direction={direction}
          format={format}
          high={session.high === null ? null : session.high / divisor}
          low={session.low === null ? null : session.low / divisor}
          metal={metal}
          unit={unit}
        />

        <div className="landing-market-footer">
          <p className="landing-market-updated">
            {selectedUpdatedAt ? t("updated", { date: new Date(selectedUpdatedAt).toLocaleTimeString(locale) }) : "\u00A0"}
          </p>
          <div className="landing-market-cta">
            <p>{t(metal === "gold"
              ? "landingMarketCta"
              : metal === "silver" ? "landingSilverMarketCta" : "landingPlatinumMarketCta")}</p>
            <TelegramCta id="landing-market-cta" size="md" />
          </div>
        </div>
      </div>
    </section>
  );
}
