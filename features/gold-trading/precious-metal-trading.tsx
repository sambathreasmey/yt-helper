"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, FileText, PlatinumIcon, Plus, SilverIcon, Trash2 } from "@/components/icons";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AppHeader } from "@/components/app-header";
import { BottomSheet } from "@/components/bottom-sheet";
import { GoldKeepAwake } from "@/components/gold-keep-awake";
import { GoldLiveMode } from "@/components/gold-live-mode";
import { GoldIcon } from "@/components/icons/gold-icon";
import { LiveTicker, type TickerPoint } from "@/components/live-ticker";
import { formatProfit, formatUsd } from "@/features/gold-trading/gold-format";
import { GoldPricePerformanceSummary } from "@/features/gold-trading/gold-price-performance";
import { MetalSummary } from "@/features/gold-trading/metal-summary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useTelegram } from "@/hooks/use-telegram";
import type { FeedState } from "@/lib/live-gold-feed";
import {
  getLiveModeActive,
  LIVE_MODE_REFRESH_MS,
  subscribeLiveMode,
} from "@/lib/live-mode-state";
import { useLanguage, type TranslationKey } from "@/providers/language-provider";
import {
  createPlatinumPriceAlert,
  createPlatinumPurchase,
  createPlatinumSale,
  createSilverPriceAlert,
  createSilverPurchase,
  createSilverSale,
  deletePlatinumPriceAlert,
  deletePlatinumPurchase,
  deleteSilverPriceAlert,
  deleteSilverPurchase,
  getPlatinumAlerts,
  getPlatinumOverview,
  getSilverAlerts,
  getSilverOverview,
  type GoldDirection,
  type SilverOverview,
  type SilverPriceAlert,
  type SilverTradeInput,
  type SilverUnit,
} from "@/services/gold-trading-api";

export type PreciousMetal = "silver" | "platinum";

const GRAMS_PER_TROY_OUNCE = 31.1034768;
const HISTORY_LIMIT = 240;
const METAL_UNITS: SilverUnit[] = ["troy_ounce", "gram", "kilogram"];

interface MetalCopyKeys {
  title: TranslationKey;
  description: TranslationKey;
  price: TranslationKey;
  unit: TranslationKey;
  gram: TranslationKey;
  kilogram: TranslationKey;
  troyOunce: TranslationKey;
  liveSource: TranslationKey;
  feedUnavailable: TranslationKey;
  connecting: TranslationKey;
  buy: TranslationKey;
  sell: TranslationKey;
  holdings: TranslationKey;
  noHoldings: TranslationKey;
  noActivity: TranslationKey;
  profitLoss: TranslationKey;
  quantity: TranslationKey;
  unitPrice: TranslationKey;
  note: TranslationKey;
  telegramFailed: TranslationKey;
  alerts: TranslationKey;
  targetPrice: TranslationKey;
  alertDirection: TranslationKey;
  above: TranslationKey;
  below: TranslationKey;
  addAlert: TranslationKey;
}

interface MetalConfig {
  metal: PreciousMetal;
  overviewQueryKey: string;
  alertsQueryKey: string;
  includePlatinum: boolean;
  getFeedSnapshot: (feed: FeedState) => {
    status: FeedState["status"];
    price: number | null;
    updatedAt: number | null;
  };
  api: {
    getOverview: (initData: string, sortBy: string, order: string) => Promise<SilverOverview>;
    getAlerts: (initData: string) => Promise<SilverPriceAlert[]>;
    createPurchase: (initData: string, input: SilverTradeInput) => Promise<{ id: number; telegram_alert_sent: boolean }>;
    createSale: (initData: string, input: SilverTradeInput) => Promise<{ id: number; realized_profit_loss: string; telegram_alert_sent: boolean }>;
    deletePurchase: (initData: string, id: number) => Promise<{ id: number }>;
    createAlert: (initData: string, target: string, direction: GoldDirection) => Promise<{ id: number }>;
    deleteAlert: (initData: string, id: number) => Promise<{ id: number }>;
  };
  copy: MetalCopyKeys;
}

const METAL_CONFIGS: Record<PreciousMetal, MetalConfig> = {
  silver: {
    metal: "silver",
    overviewQueryKey: "silver-overview",
    alertsQueryKey: "silver-alerts",
    includePlatinum: false,
    getFeedSnapshot: (feed) => ({
      status: feed.status,
      price: feed.silverOuncePrice,
      updatedAt: feed.silverUpdatedAt,
    }),
    api: {
      getOverview: getSilverOverview,
      getAlerts: getSilverAlerts,
      createPurchase: createSilverPurchase,
      createSale: createSilverSale,
      deletePurchase: deleteSilverPurchase,
      createAlert: createSilverPriceAlert,
      deleteAlert: deleteSilverPriceAlert,
    },
    copy: {
      title: "silverTrading",
      description: "silverDescription",
      price: "silverPrice",
      unit: "silverUnit",
      gram: "silverGram",
      kilogram: "silverKilogram",
      troyOunce: "silverTroyOunce",
      liveSource: "silverLiveSource",
      feedUnavailable: "silverFeedUnavailable",
      connecting: "silverConnecting",
      buy: "silverBuy",
      sell: "silverSell",
      holdings: "silverHoldings",
      noHoldings: "silverNoHoldings",
      noActivity: "silverNoActivity",
      profitLoss: "silverProfitLoss",
      quantity: "silverQuantity",
      unitPrice: "silverUnitPrice",
      note: "silverNote",
      telegramFailed: "silverTelegramFailed",
      alerts: "silverAlerts",
      targetPrice: "silverTargetPrice",
      alertDirection: "silverAlertDirection",
      above: "silverAbove",
      below: "silverBelow",
      addAlert: "silverAddAlert",
    },
  },
  platinum: {
    metal: "platinum",
    overviewQueryKey: "platinum-overview",
    alertsQueryKey: "platinum-alerts",
    includePlatinum: true,
    getFeedSnapshot: (feed) => ({
      status: feed.platinumStatus,
      price: feed.platinumOuncePrice,
      updatedAt: feed.platinumUpdatedAt,
    }),
    api: {
      getOverview: getPlatinumOverview,
      getAlerts: getPlatinumAlerts,
      createPurchase: createPlatinumPurchase,
      createSale: createPlatinumSale,
      deletePurchase: deletePlatinumPurchase,
      createAlert: createPlatinumPriceAlert,
      deleteAlert: deletePlatinumPriceAlert,
    },
    copy: {
      title: "platinumTrading",
      description: "platinumDescription",
      price: "platinumPrice",
      unit: "platinumUnit",
      gram: "platinumGram",
      kilogram: "platinumKilogram",
      troyOunce: "platinumTroyOunce",
      liveSource: "platinumLiveSource",
      feedUnavailable: "platinumFeedUnavailable",
      connecting: "platinumConnecting",
      buy: "platinumBuy",
      sell: "platinumSell",
      holdings: "platinumHoldings",
      noHoldings: "platinumNoHoldings",
      noActivity: "platinumNoActivity",
      profitLoss: "platinumProfitLoss",
      quantity: "platinumQuantity",
      unitPrice: "platinumUnitPrice",
      note: "platinumNote",
      telegramFailed: "platinumTelegramFailed",
      alerts: "platinumAlerts",
      targetPrice: "platinumTargetPrice",
      alertDirection: "platinumAlertDirection",
      above: "platinumAbove",
      below: "platinumBelow",
      addAlert: "platinumAddAlert",
    },
  },
};

function perUnitPrice(pricePerOunce: number, unit: SilverUnit): number {
  if (unit === "gram") return pricePerOunce / GRAMS_PER_TROY_OUNCE;
  if (unit === "kilogram") return (pricePerOunce * 1000) / GRAMS_PER_TROY_OUNCE;
  return pricePerOunce;
}

function useMetalHistory(price: number | null, updatedAt: number | null): TickerPoint[] {
  const [history, setHistory] = useState<TickerPoint[]>([]);
  useEffect(() => {
    if (price === null || !Number.isFinite(price)) return;
    const timestamp = Date.now();
    setHistory((current) => {
      const last = current[current.length - 1];
      if (last && timestamp - last.t < 1000) {
        return [...current.slice(0, -1), { t: last.t, p: price }];
      }
      return [...current, { t: timestamp, p: price }].slice(-HISTORY_LIMIT);
    });
  }, [price, updatedAt]);
  return history;
}

export function PreciousMetalTrading({
  metal,
  onBack,
  onSelectMetal,
}: {
  metal: PreciousMetal;
  onBack: () => void;
  onSelectMetal?: (metal: "gold" | "silver" | "platinum") => void;
}) {
  const selectMetal = onSelectMetal ?? ((next) => { if (next === "gold") onBack(); });
  const config = METAL_CONFIGS[metal];
  const { copy, api } = config;
  const { telegram } = useTelegram();
  const { t, locale } = useLanguage();
  const queryClient = useQueryClient();
  const initData = telegram?.initData || "";
  const globalSettings = useGlobalAppSettings();
  const frontendSyncEnabled =
    globalSettings.data?.frontend_gold_price_updates_enabled === true &&
    globalSettings.data.github_gold_price_updates_enabled !== true;

  const [liveModeVisible, setLiveModeVisible] = useState(false);
  const [sortBy, setSortBy] = useState("profit_loss");
  const [order, setOrder] = useState("desc");
  const [tradeSheetOpen, setTradeSheetOpen] = useState(false);
  const [alertsSheetOpen, setAlertsSheetOpen] = useState(false);
  const [telegramAlertFailed, setTelegramAlertFailed] = useState(false);
  const [fabVisible, setFabVisible] = useState(false);
  const [unit, setUnit] = useState<SilverUnit>("troy_ounce");
  const [tradeMode, setTradeMode] = useState<"BUY" | "SELL">("BUY");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [unitPriceTouched, setUnitPriceTouched] = useState(false);
  const [note, setNote] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [alertDirection, setAlertDirection] = useState<GoldDirection>("ABOVE");
  const [activeTab, setActiveTab] = useState<"holdings" | "activity">("holdings");

  const liveModeNeedsPolling = useSyncExternalStore(subscribeLiveMode, getLiveModeActive, () => false);
  const actionsRef = useRef<HTMLDivElement>(null);

  const feed = useLiveGoldFeed(Boolean(initData) && !liveModeVisible, 1000, {
    includePlatinum: config.includePlatinum,
    syncSilverToBackend: metal === "silver" && frontendSyncEnabled,
    syncPlatinumToBackend: metal === "platinum" && frontendSyncEnabled,
  });
  const feedSnapshot = config.getFeedSnapshot(feed);
  const feedIsFresh =
    feedSnapshot.status === "live" &&
    feedSnapshot.price !== null &&
    feedSnapshot.updatedAt !== null &&
    Date.now() - feedSnapshot.updatedAt <= 60_000;

  const overviewQuery = useQuery({
    queryKey: [config.overviewQueryKey, initData, sortBy, order],
    queryFn: () => api.getOverview(initData, sortBy, order),
    enabled: Boolean(initData),
    placeholderData: keepPreviousData,
    refetchInterval: liveModeVisible
      ? liveModeNeedsPolling ? LIVE_MODE_REFRESH_MS : false
      : 30_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
  const alertsQuery = useQuery({
    queryKey: [config.alertsQueryKey, initData],
    queryFn: () => api.getAlerts(initData),
    enabled: Boolean(initData),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const serverPrice = Number(overviewQuery.data?.current_price?.price_per_troy_ounce);
  const livePrice = feedIsFresh
    ? feedSnapshot.price
    : Number.isFinite(serverPrice) && serverPrice > 0 ? serverPrice : null;
  const history = useMetalHistory(livePrice, feedSnapshot.updatedAt);

  useEffect(() => {
    const element = actionsRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setFabVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const unitLabel = useCallback(
    (option: SilverUnit) =>
      option === "gram" ? t(copy.gram) : option === "kilogram" ? t(copy.kilogram) : t(copy.troyOunce),
    [copy.gram, copy.kilogram, copy.troyOunce, t],
  );
  const displayedPrice = livePrice === null ? null : perUnitPrice(livePrice, unit);
  const displayedHistory = useMemo(
    () => history.map((point) => ({ t: point.t, p: perUnitPrice(point.p, unit) })),
    [history, unit],
  );
  const defaultUnitPrice = displayedPrice === null ? "" : displayedPrice.toFixed(unit === "gram" ? 4 : 2);
  const effectiveUnitPrice = unitPriceTouched ? unitPrice : (unitPrice || defaultUnitPrice);
  const formatMoney = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const statusText = feedSnapshot.status === "live"
    ? feedIsFresh ? t(copy.liveSource) : t(copy.feedUnavailable)
    : feedSnapshot.status === "failed" ? t(copy.feedUnavailable) : t(copy.connecting);
  const handleLiveModeVisibility = useCallback((visible: boolean) => {
    setLiveModeVisible(visible);
  }, []);

  const overview = overviewQuery.data;
  const summaryForCard = useMemo(() => {
    if (!overview) return null;
    const quantityGrams = Number(overview.summary.quantity_grams);
    const costBasis = Number(overview.summary.cost_basis);
    const realized = Number(overview.summary.realized_profit_loss);
    const marketValue = livePrice === null
      ? (overview.summary.market_value === null ? null : Number(overview.summary.market_value))
      : quantityGrams * (livePrice / GRAMS_PER_TROY_OUNCE);
    const unrealized = marketValue === null ? null : marketValue - costBasis;
    const profitLoss = unrealized === null ? null : realized + unrealized;
    return {
      ...overview.summary,
      quantity_grams: String(quantityGrams),
      cost_basis: String(costBasis),
      market_value: marketValue === null ? null : String(marketValue),
      realized_profit_loss: String(realized),
      unrealized_profit_loss: unrealized === null ? null : String(unrealized),
      total_profit_loss: profitLoss === null ? null : String(profitLoss),
    };
  }, [livePrice, overview]);

  const holdings = useMemo(() => {
    const rawHoldings = overview?.holdings ?? [];
    if (livePrice === null) return rawHoldings;
    const pricePerGram = livePrice / GRAMS_PER_TROY_OUNCE;
    return rawHoldings.map((holding) => {
      const remainingGrams = Number(holding.remaining_grams);
      const costBasis = Number(holding.cost_basis);
      const realized = Number(holding.realized_profit_loss ?? 0);
      if (!Number.isFinite(remainingGrams) || !Number.isFinite(costBasis)) return holding;
      const unrealized = remainingGrams * pricePerGram - costBasis;
      return {
        ...holding,
        profit_loss: String(realized + unrealized),
      };
    });
  }, [livePrice, overview?.holdings]);

  const tradeMutation = useMutation({
    mutationFn: (input: SilverTradeInput) =>
      tradeMode === "BUY" ? api.createPurchase(initData, input) : api.createSale(initData, input),
    onSuccess: async (result) => {
      setTelegramAlertFailed(!result.telegram_alert_sent);
      setQuantity("");
      setNote("");
      await queryClient.invalidateQueries({ queryKey: [config.overviewQueryKey, initData] });
      if (result.telegram_alert_sent) setTradeSheetOpen(false);
    },
  });
  const deletePurchaseMutation = useMutation({
    mutationFn: (id: number) => api.deletePurchase(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [config.overviewQueryKey, initData] }),
  });
  const createAlertMutation = useMutation({
    mutationFn: () => api.createAlert(initData, targetPrice, alertDirection),
    onSuccess: async () => {
      setTargetPrice("");
      await queryClient.invalidateQueries({ queryKey: [config.alertsQueryKey, initData] });
    },
  });
  const deleteAlertMutation = useMutation({
    mutationFn: (id: number) => api.deleteAlert(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [config.alertsQueryKey, initData] }),
  });

  const openBuySheet = () => {
    setTradeMode("BUY");
    setTelegramAlertFailed(false);
    setUnitPrice("");
    setUnitPriceTouched(false);
    tradeMutation.reset();
    setTradeSheetOpen(true);
  };
  const submitTrade = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTelegramAlertFailed(false);
    tradeMutation.mutate({ unit, quantity, unit_price: effectiveUnitPrice, note });
  };
  const submitAlert = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createAlertMutation.mutate();
  };
  const onSortChange = (value: string) => {
    const [nextSort, nextOrder] = value.split(":");
    setSortBy(nextSort);
    setOrder(nextOrder);
  };

  const alerts = alertsQuery.data ?? [];
  const activeAlerts = alerts.filter((alert) => !alert.triggered_on).length;
  const transactions = overview?.transactions ?? [];

  const MetalBrandIcon = metal === "platinum" ? PlatinumIcon : SilverIcon;

  return (
    <main className="gold-dashboard silver-dashboard mx-auto w-full max-w-[520px] space-y-4" data-metal={metal}>
      <AppHeader brandIcon={MetalBrandIcon} brandVariant="gold" subtitle={t(copy.description)} title={t(copy.title)} />
      <div aria-label={t("silverChooseMetal")} className="silver-metal-tabs metal-switcher" data-active-metal={metal} role="group">
        <button aria-pressed="false" data-metal="gold" onClick={() => selectMetal("gold")} type="button">
          <GoldIcon aria-hidden="true" size={15} />{t("goldTrading")}
        </button>
        <button aria-pressed={metal === "silver"} data-metal="silver" onClick={() => selectMetal("silver")} type="button">
          <SilverIcon aria-hidden="true" size={15} />{t("silverTrading")}
        </button>
        <button aria-pressed={metal === "platinum"} data-metal="platinum" onClick={() => selectMetal("platinum")} type="button">
          <PlatinumIcon aria-hidden="true" size={15} />{t("platinumTrading")}
        </button>
      </div>

      <Card className="silver-price-card" data-metal={metal}>
        <div className="silver-price-heading">
          <span className="silver-metal-mark"><MetalBrandIcon aria-hidden="true" size={22} /></span>
          <div>
            <strong>{t(copy.price)}</strong>
            <span data-live={feedIsFresh ? "true" : "false"}>
              <i />{statusText}
            </span>
          </div>
        </div>
        <div aria-label={t(copy.unit)} className="silver-unit-switch" role="group">
          {METAL_UNITS.map((option) => (
            <button
              aria-pressed={unit === option}
              key={option}
              onClick={() => {
                setUnit(option);
                setUnitPrice("");
                setUnitPriceTouched(false);
              }}
              type="button"
            >
              {unitLabel(option)}
            </button>
          ))}
        </div>
        <LiveTicker
          chartLabel={t(copy.price)}
          chartWindowMs={120_000}
          formatPrice={formatMoney}
          key={unit}
          price={displayedPrice}
          priceClassName="silver-live-price"
          series={displayedHistory}
          waitingText={statusText}
        >
          <p className="silver-live-unit">/ {unitLabel(unit)}</p>
        </LiveTicker>
        {livePrice === null && !overviewQuery.isPending && (
          <p className="silver-feed-notice" role="status">{t(copy.feedUnavailable)}</p>
        )}
      </Card>

      {summaryForCard && <MetalSummary metal={metal} summary={summaryForCard} />}

      <div className="gold-actions" ref={actionsRef}>
        <Button className="gold-primary-action" onClick={openBuySheet} type="button" variant="primary">
          <Plus aria-hidden="true" size={18} /> {t(copy.buy)}
        </Button>
        <Button className="gold-alert-button" onClick={() => setAlertsSheetOpen(true)} type="button">
          <Bell aria-hidden="true" size={17} /> {t("quickAlert")}
          {activeAlerts > 0 && <span className="gold-badge">{activeAlerts}</span>}
        </Button>
      </div>
      <div className="gold-tools-row">
        <GoldKeepAwake />
        <GoldLiveMode
          dataUpdatedAt={overviewQuery.dataUpdatedAt}
          frontendPriceUpdatesEnabled={frontendSyncEnabled}
          history={history}
          metal={metal}
          onOpenChange={handleLiveModeVisibility}
          price={livePrice}
          updatedOn={overview?.current_price?.updated_on}
          yesterdayPrice={null}
        />
      </div>
      {overview?.price_performance && (
        <GoldPricePerformanceSummary metal={metal} performance={overview.price_performance} />
      )}
      {overviewQuery.error && <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{overviewQuery.error.message}</p>}
      {alertsQuery.error && <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{alertsQuery.error.message}</p>}

      <Card className="gold-list-card silver-list-card">
        <div className="gold-list-head">
          <div className="gold-tabs" role="tablist">
            <button aria-selected={activeTab === "holdings"} className="gold-tab" onClick={() => setActiveTab("holdings")} role="tab" type="button">
              {t(copy.holdings)} <span className="gold-tab-count">{holdings.length}</span>
            </button>
            <button aria-selected={activeTab === "activity"} className="gold-tab" onClick={() => setActiveTab("activity")} role="tab" type="button">
              {t("tabHistory")} <span className="gold-tab-count">{transactions.length}</span>
            </button>
          </div>
          <select
            aria-label={t(activeTab === "holdings" ? "sortHoldings" : "sortTransactions")}
            className="gold-sort-select"
            onChange={(event) => onSortChange(event.target.value)}
            value={`${sortBy}:${order}`}
          >
            <option value="profit_loss:desc">{t(activeTab === "holdings" ? "bestPL" : "highestPL")}</option>
            <option value="profit_loss:asc">{t(activeTab === "holdings" ? "worstPL" : "lowestPL")}</option>
            <option value="created_on:desc">{t("newestFirst")}</option>
            <option value="created_on:asc">{t("oldestFirst")}</option>
          </select>
        </div>
        {deletePurchaseMutation.error && <p className="silver-form-error px-3 pt-2" role="alert">{deletePurchaseMutation.error.message}</p>}
        {activeTab === "holdings" ? (
          <div className="gold-list-body silver-record-list tab-slide-enter" data-dir="prev" key="holdings">
            {holdings.length === 0 ? (
              <div className="empty-portfolio-card">
                <span aria-hidden="true" className="empty-portfolio-icon" data-metal={metal}>
                  <MetalBrandIcon size={24} strokeWidth={1.9} />
                </span>
                <p className="text-sm font-medium text-muted">{t(copy.noHoldings)}</p>
                <Button className="empty-portfolio-cta" onClick={openBuySheet} size="sm" type="button" variant="primary">
                  <Plus aria-hidden="true" size={15} /> {t("firstPurchaseCta")}
                </Button>
              </div>
            ) : holdings.map((holding, index) => {
              const pl = holding.profit_loss === null ? Number.NaN : Number(holding.profit_loss);
              const totalCost = Number(holding.total_cost);
              const pct = Number.isFinite(pl) && Number.isFinite(totalCost) && totalCost > 0
                ? (pl / totalCost) * 100
                : null;
              return (
                <article
                  className="silver-record stagger-slide-item"
                  key={holding.id}
                  style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                >
                  <div className="silver-record-main">
                    <strong>{Number(holding.remaining_quantity).toLocaleString(locale, { maximumFractionDigits: 4 })} {unitLabel(holding.unit)}</strong>
                    <small>{new Date(holding.created_on).toLocaleDateString(locale)} · {formatMoney(Number(holding.unit_price))} / {unitLabel(holding.unit)}</small>
                  </div>
                  <div className="silver-record-value">
                    <strong className={holding.profit_loss === null ? "text-muted" : Number(holding.profit_loss) < 0 ? "pl-down" : "pl-up"}>
                      {formatProfit(holding.profit_loss, locale)}
                    </strong>
                    <small>
                      {pct === null
                        ? "—"
                        : `${pct > 0 ? "+" : ""}${pct.toLocaleString(locale, { maximumFractionDigits: 2 })}%`}
                    </small>
                  </div>
                  {holding.can_edit && (
                    <button
                      aria-label={`${t("delete")} ${t(copy.buy)}`}
                      className="silver-icon-button"
                      disabled={deletePurchaseMutation.isPending}
                      onClick={() => {
                        if (window.confirm(t("deletePurchaseConfirm"))) {
                          deletePurchaseMutation.mutate(holding.id);
                        }
                      }}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={16} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="gold-list-body silver-record-list tab-slide-enter" data-dir="next" key="activity">
            {transactions.length === 0 ? <p className="silver-empty">{t(copy.noActivity)}</p> : transactions.map((transaction, index) => (
              <article
                className="silver-record stagger-slide-item"
                key={transaction.id}
                style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
              >
                <div className="silver-record-main">
                  <strong>{transaction.type === "BUY" ? t(copy.buy) : t(copy.sell)} · {transaction.quantity} {unitLabel(transaction.unit)}</strong>
                  <small>{new Date(transaction.created_on).toLocaleString(locale)}</small>
                </div>
                <div className="silver-record-value">
                  <strong>{formatMoney(Number(transaction.total))}</strong>
                  <small>{t(copy.profitLoss)}: {transaction.profit_loss === null ? "—" : formatMoney(Number(transaction.profit_loss))}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <button
        aria-label={t(copy.buy)}
        className="gold-fab"
        data-visible={fabVisible && !tradeSheetOpen && !alertsSheetOpen ? "true" : "false"}
        onClick={openBuySheet}
        tabIndex={fabVisible && !tradeSheetOpen && !alertsSheetOpen ? 0 : -1}
        type="button"
      >
        <Plus aria-hidden="true" size={24} strokeWidth={2.4} />
      </button>

      <BottomSheet
        description={t(copy.description)}
        icon={<FileText size={17} />}
        onClose={() => setTradeSheetOpen(false)}
        open={tradeSheetOpen}
        title={tradeMode === "BUY" ? t(copy.buy) : t(copy.sell)}
      >
        <Card className="silver-trade-card">
          <div className="silver-trade-tabs" role="tablist">
            <button aria-pressed={tradeMode === "BUY"} onClick={() => setTradeMode("BUY")} type="button">{t(copy.buy)}</button>
            <button aria-pressed={tradeMode === "SELL"} onClick={() => setTradeMode("SELL")} type="button">{t(copy.sell)}</button>
          </div>
          <form className="silver-trade-form" onSubmit={submitTrade}>
            <label>
              {t(copy.quantity)} · {unitLabel(unit)}
              <input
                aria-invalid={quantity !== "" && (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0)}
                inputMode="decimal"
                min="0.00000001"
                onChange={(event) => setQuantity(event.target.value)}
                required
                step="any"
                type="number"
                value={quantity}
              />
            </label>
            <label>
              {t(copy.unitPrice)} · USD / {unitLabel(unit)}
              <input
                aria-invalid={effectiveUnitPrice !== "" && (!Number.isFinite(Number(effectiveUnitPrice)) || Number(effectiveUnitPrice) <= 0)}
                inputMode="decimal"
                min="0.00000001"
                onChange={(event) => {
                  setUnitPriceTouched(true);
                  setUnitPrice(event.target.value);
                }}
                required
                step="any"
                type="number"
                value={effectiveUnitPrice}
              />
            </label>
            <label className="silver-note-field">
              {t(copy.note)}
              <input maxLength={500} onChange={(event) => setNote(event.target.value)} value={note} />
            </label>
            <Button disabled={tradeMutation.isPending || !effectiveUnitPrice} type="submit" variant={tradeMode === "BUY" ? "primary" : "secondary"}>
              {tradeMutation.isPending ? t("liveUpdating") : tradeMode === "BUY" ? t(copy.buy) : t(copy.sell)}
            </Button>
            {telegramAlertFailed && <p className="silver-form-error" role="alert">{t(copy.telegramFailed)}</p>}
            {tradeMutation.error && <p className="silver-form-error" role="alert">{tradeMutation.error.message}</p>}
          </form>
        </Card>
      </BottomSheet>

      <BottomSheet
        description={t(copy.description)}
        icon={<Bell size={17} />}
        onClose={() => setAlertsSheetOpen(false)}
        open={alertsSheetOpen}
        title={t(copy.alerts)}
      >
        <Card className="silver-alert-card">
          <form className="silver-alert-form" onSubmit={submitAlert}>
            <label>
              {t(copy.targetPrice)} · USD / {t(copy.troyOunce)}
              <input min="0.000001" onChange={(event) => setTargetPrice(event.target.value)} required step="any" type="number" value={targetPrice} />
            </label>
            <select aria-label={t(copy.alertDirection)} onChange={(event) => setAlertDirection(event.target.value as GoldDirection)} value={alertDirection}>
              <option value="ABOVE">{t(copy.above)}</option>
              <option value="BELOW">{t(copy.below)}</option>
            </select>
            <Button disabled={createAlertMutation.isPending} type="submit">{t(copy.addAlert)}</Button>
          </form>
          {alertsQuery.error && <p className="silver-form-error" role="alert">{alertsQuery.error.message}</p>}
          {createAlertMutation.error && <p className="silver-form-error" role="alert">{createAlertMutation.error.message}</p>}
          {deleteAlertMutation.error && <p className="silver-form-error" role="alert">{deleteAlertMutation.error.message}</p>}
          <div className="silver-alert-list">
            {alerts.map((alert) => (
              <div className="silver-alert-row" key={alert.id}>
                <span>{alert.direction === "ABOVE" ? t(copy.above) : t(copy.below)} <strong>{formatMoney(Number(alert.target_price_per_troy_ounce))}</strong> / {t(copy.troyOunce)}</span>
                <button aria-label={`${t("delete")} ${t(copy.alerts)}`} className="silver-icon-button" disabled={deleteAlertMutation.isPending} onClick={() => deleteAlertMutation.mutate(alert.id)} type="button">
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </BottomSheet>
    </main>
  );
}
