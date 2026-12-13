"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChartNoAxesCombined, ChevronRight, PlatinumIcon, Plus, SilverIcon } from "@/components/icons";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AppHeader } from "@/components/app-header";
import { GoldIcon } from "@/components/icons/gold-icon";
import { GoldBullionArt } from "@/components/gold-bullion-art";
import { UserProfileSheet } from "@/components/user-profile-sheet";
import { GoldLivePrice, usePriceHistory } from "@/components/gold-live-price";
import { GoldKeepAwake } from "@/components/gold-keep-awake";
import { GoldLiveMode } from "@/components/gold-live-mode";
import { GoldShareButton } from "@/components/gold-share-button";
import { GoldHoldingsSkeleton, GoldSummarySkeleton } from "@/components/gold-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useTelegram } from "@/hooks/use-telegram";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import { useTheme } from "@/providers/theme-provider";
import { impactTelegram } from "@/services/telegram-client";
import {
  createGoldPriceAlert,
  createGoldPurchase,
  deleteGoldPriceAlert,
  deleteGoldPurchase,
  getGoldAlerts,
  getGoldNews,
  getGoldOverview,
  getGoldPriceHistory,
  sellGoldPurchase,
  updateGoldPurchase,
  type GoldDirection,
  type GoldTradeInput,
} from "@/services/gold-trading-api";
import {
  formatProfit,
  formatQuantity,
  formatShortDate,
  formatUsd,
  pricePerUnit,
  profitClass,
  unitLabelKey,
} from "@/features/gold-trading/gold-format";
import { GoldSummary } from "@/features/gold-trading/gold-summary";
import { GoldPricePerformanceSummary } from "@/features/gold-trading/gold-price-performance";
import { SilverTrading } from "@/features/gold-trading/silver-trading";
import { PlatinumTrading } from "@/features/gold-trading/platinum-trading";
import { revalueGoldOverview } from "@/features/gold-trading/gold-valuation";
import { GoldNewsBar, GoldNewsScreen } from "@/features/gold-trading/gold-news-section";
import {
  LIVE_MODE_REFRESH_MS,
  getLiveModeActive,
  setLiveModeActive,
  subscribeLiveMode,
} from "@/lib/live-mode-state";
import {
  AlertsSheet,
  HoldingSheet,
  PurchaseSheet,
  SellSheet,
} from "@/features/gold-trading/gold-sheets";
import { getNumberFormat } from "@/lib/number-format";

type SheetKind = "buy" | "edit" | "sell" | "holding" | "alerts";
type Tab = "holdings" | "history";
type GoldScreen = "trading" | "news";

const TOAST_MS = 3400;

const METAL_ORDER: Record<"gold" | "silver" | "platinum", number> = {
  gold: 0,
  silver: 1,
  platinum: 2,
};

export function GoldTrading() {
  const [selectedMetal, setSelectedMetal] = useState<"gold" | "silver" | "platinum">("gold");
  const [metalDir, setMetalDir] = useState<"next" | "prev">("next");
  const handleSelectMetal = useCallback((metal: "gold" | "silver" | "platinum") => {
    setSelectedMetal((prev) => {
      if (prev === metal) return prev;
      setMetalDir(METAL_ORDER[metal] >= METAL_ORDER[prev] ? "next" : "prev");
      return metal;
    });
  }, []);

  return (
    <div className="metal-view-slide" data-dir={metalDir} key={selectedMetal}>
      {selectedMetal === "silver" ? (
        <SilverTrading onBack={() => handleSelectMetal("gold")} onSelectMetal={handleSelectMetal} />
      ) : selectedMetal === "platinum" ? (
        <PlatinumTrading onBack={() => handleSelectMetal("gold")} onSelectMetal={handleSelectMetal} />
      ) : (
        <GoldTradingView onSelectMetal={handleSelectMetal} />
      )}
    </div>
  );
}

function GoldTradingView({
  onSelectMetal,
}: {
  onSelectMetal: (metal: "gold" | "silver" | "platinum") => void;
}) {
  const { telegram, profile } = useTelegram();
  const { t, locale } = useLanguage();
  const { appearance } = useTheme();
  const initData = telegram?.initData || "";
  const queryClient = useQueryClient();

  const [sortBy, setSortBy] = useState("profit_loss");
  const [order, setOrder] = useState("desc");
  const [tab, setTab] = useState<Tab>("holdings");
  const [screen, setScreen] = useState<GoldScreen>("trading");
  const [liveModeVisible, setLiveModeVisible] = useState(false);
  // `sheet` keeps its last value after closing so the sheet can finish its exit animation with the same content.
  const [sheet, setSheet] = useState<{ kind: SheetKind; id: number | null }>({ kind: "buy", id: null });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [fabVisible, setFabVisible] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const globalSettings = useGlobalAppSettings();
  const frontendPriceUpdatesEnabled = globalSettings.data?.frontend_gold_price_updates_enabled === true
    && globalSettings.data.github_gold_price_updates_enabled !== true;
  const feed = useLiveGoldFeed(
    screen === "trading" && frontendPriceUpdatesEnabled && !liveModeVisible,
    1000,
    { syncToBackend: true },
  );
  const feedLive = frontendPriceUpdatesEnabled && !liveModeVisible
    && feed.status === "live" && feed.price !== null;

  const refreshMs = appearance.refreshInterval * 1000;
  const liveModeNeedsPolling = useSyncExternalStore(subscribeLiveMode, getLiveModeActive, () => false);
  const liveModeUsingFeed = liveModeVisible && frontendPriceUpdatesEnabled && !liveModeNeedsPolling;
  const handleLiveModeVisibility = useCallback((visible: boolean) => {
    setLiveModeVisible(visible);
    if (!visible) setLiveModeActive(false);
  }, []);
  const overviewQuery = useQuery({
    queryKey: ["gold-overview", initData, sortBy, order],
    queryFn: () => getGoldOverview(initData, sortBy, order),
    enabled: Boolean(initData),
    // Keep the old numbers on screen while a new sort order loads, so the page never flashes empty.
    placeholderData: keepPreviousData,
    refetchInterval: screen !== "trading" || feedLive || liveModeUsingFeed
      ? false
      : liveModeVisible && liveModeNeedsPolling
        ? LIVE_MODE_REFRESH_MS
        : refreshMs > 0
          ? refreshMs
          : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: screen === "trading" && !liveModeUsingFeed,
    staleTime: 5_000,
  });
  const priceHistoryQuery = useQuery({
    queryKey: ["gold-price-history-24h", initData],
    queryFn: () => getGoldPriceHistory(initData),
    enabled: Boolean(initData),
    refetchInterval: 5 * 60 * 1000,
    refetchIntervalInBackground: false,
    staleTime: 60_000,
  });
  const goldNewsQuery = useQuery({
    queryKey: ["gold-news", initData],
    queryFn: () => getGoldNews(initData),
    enabled: Boolean(initData),
    refetchInterval: 15 * 60 * 1000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000,
  });
  const alertsQuery = useQuery({
    queryKey: ["gold-price-alerts", initData],
    queryFn: () => getGoldAlerts(initData),
    enabled: Boolean(initData),
    refetchInterval: 60_000,
  });

  const invalidateGoldData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["gold-overview", initData] }),
      queryClient.invalidateQueries({ queryKey: ["gold-price-alerts", initData] }),
    ]);
  };
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  const savePurchase = useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: GoldTradeInput }) =>
      id ? updateGoldPurchase(initData, id, input) : createGoldPurchase(initData, input),
    onSuccess: async (result) => {
      const alerted = "telegram_alert_sent" in result ? result.telegram_alert_sent : true;
      setNotice(alerted ? t("purchaseSaved") : t("purchaseSavedNoAlert"));
      closeSheet();
      await invalidateGoldData();
    },
  });
  const removePurchase = useMutation({
    mutationFn: (id: number) => deleteGoldPurchase(initData, id),
    onSuccess: async () => {
      setNotice(t("purchaseDeleted"));
      closeSheet();
      await invalidateGoldData();
    },
  });
  const sellPurchase = useMutation({
    mutationFn: ({ id, unitPrice }: { id: number; unitPrice: string }) =>
      sellGoldPurchase(initData, id, unitPrice),
    onSuccess: async (result) => {
      setNotice(
        result.telegram_alert_sent
          ? t("saleRecorded", { amount: formatUsd(result.realized_profit_loss, locale) })
          : t("saleRecordedNoAlert", { amount: formatUsd(result.realized_profit_loss, locale) }),
      );
      closeSheet();
      await invalidateGoldData();
    },
  });
  const saveAlert = useMutation({
    mutationFn: ({ target, direction }: { target: string; direction: GoldDirection }) =>
      createGoldPriceAlert(initData, target, direction),
    onSuccess: async () => {
      setNotice(t("alertCreated"));
      await invalidateGoldData();
    },
  });
  const removeAlert = useMutation({
    mutationFn: (id: number) => deleteGoldPriceAlert(initData, id),
    onSuccess: async () => {
      setNotice(t("alertDeleted"));
      await invalidateGoldData();
    },
  });

  const openSheet = useCallback((kind: SheetKind, id: number | null = null) => {
    savePurchase.reset();
    removePurchase.reset();
    sellPurchase.reset();
    saveAlert.reset();
    removeAlert.reset();
    setSheet({ kind, id });
    setSheetOpen(true);
  // The mutation objects are stable for the component's lifetime.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const serverOverview = overviewQuery.data;
  const livePrice = feedLive
    ? feed.price
    : serverOverview?.current_price
      ? Number(serverOverview.current_price.price_per_damlung)
      : null;
  const overview = useMemo(
    () => serverOverview && feedLive && livePrice !== null
      ? revalueGoldOverview(serverOverview, livePrice, sortBy, order)
      : serverOverview,
    [feedLive, livePrice, order, serverOverview, sortBy],
  );
  const summary = overview?.summary;
  const holdings = overview?.holdings;
  const focusedHolding = holdings?.find((holding) => holding.id === sheet.id) ?? null;
  const currentPriceUpdatedOn = feedLive && feed.updatedAt !== null
    ? new Date(feed.updatedAt).toISOString()
    : overview?.current_price?.updated_on;
  const priceSeries = usePriceHistory(livePrice, feedLive ? feed.updatedAt ?? 0 : overviewQuery.dataUpdatedAt);
  const chartHistory = useMemo(() => {
    const points = new Map<number, { t: number; p: number }>();
    for (const point of priceHistoryQuery.data ?? []) {
      const t = Date.parse(point.created_on);
      const p = Number(point.price_per_damlung);
      if (Number.isFinite(t) && Number.isFinite(p)) points.set(t, { t, p });
    }
    for (const point of priceSeries) points.set(point.t, point);
    return [...points.values()].sort((a, b) => a.t - b.t);
  }, [priceHistoryQuery.data, priceSeries]);
  const priceHistory = useMemo(() => priceSeries.map((point) => point.p), [priceSeries]);
  // Optional: only present once the backend sends previous_price_per_damlung.
  const rawYesterday = Number(overview?.current_price?.previous_price_per_damlung);
  const yesterdayPrice = Number.isFinite(rawYesterday) && rawYesterday > 0 ? rawYesterday : null;
  const animatePrice = appearance.priceAnimation && appearance.motion;
  const animatePortfolio = animatePrice && !frontendPriceUpdatesEnabled;
  const formatMoney = useCallback((value: number) => formatUsd(String(value), locale), [locale]);

  // Soft haptic when the live price moves.
  const lastPrice = useRef<number | null>(null);
  const { haptics } = appearance;
  useEffect(() => {
    if (livePrice === null) return;
    if (
      lastPrice.current !== null &&
      lastPrice.current !== livePrice &&
      haptics &&
      !frontendPriceUpdatesEnabled
    ) impactTelegram(telegram, "soft");
    lastPrice.current = livePrice;
  }, [frontendPriceUpdatesEnabled, haptics, livePrice, telegram]);

  // Toast: auto-dismiss.
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Show a floating "+" shortcut once the action buttons have scrolled out of view.
  useEffect(() => {
    if (screen !== "trading") {
      setFabVisible(false);
      return undefined;
    }
    const element = actionsRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setFabVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [overviewQuery.isPending, screen]);

  const [profileOpen, setProfileOpen] = useState(false);
  const headerAvatar = useMemo(
    () => ({
      photoUrl: profile?.photoUrl ?? null,
      fallback: profile?.name?.charAt(0).toUpperCase() ?? "",
      label: t("viewMyProfile"),
      onClick: () => setProfileOpen(true),
      badge: <GoldIcon size={12} strokeWidth={2.6} />,
    }),
    [profile, t],
  );
  const pendingAny = savePurchase.isPending || removePurchase.isPending || sellPurchase.isPending
    || saveAlert.isPending || removeAlert.isPending;
  const activeAlerts = alertsQuery.data?.filter((alert) => !alert.triggered_on).length ?? 0;
  const onSortChange = (value: string) => {
    const [nextSort, nextOrder] = value.split(":");
    setSortBy(nextSort);
    setOrder(nextOrder);
  };

  if (screen === "news") {
    return (
      <main className="gold-dashboard mx-auto w-full max-w-[520px] space-y-4">
        <GoldNewsScreen
          data={goldNewsQuery.data}
          error={goldNewsQuery.error}
          isFetching={goldNewsQuery.isFetching}
          isPending={goldNewsQuery.isPending}
          onBack={() => setScreen("trading")}
          onRetry={() => void goldNewsQuery.refetch()}
        />
      </main>
    );
  }

  return (
    <main className="gold-dashboard mx-auto w-full max-w-[520px] space-y-4">
      <AppHeader avatar={headerAvatar} title={t("goldTrading")} subtitle={t("goldSubtitle")} brandIcon={GoldIcon} brandVariant="gold" />
      <div aria-label={t("silverChooseMetal")} className="silver-metal-tabs metal-switcher" data-active-metal="gold" role="group">
        <button aria-pressed="true" data-metal="gold" type="button">
          <GoldIcon aria-hidden="true" size={15} />{t("goldTrading")}
        </button>
        <button aria-pressed="false" data-metal="silver" onClick={() => onSelectMetal("silver")} type="button">
          <SilverIcon aria-hidden="true" size={15} />{t("silverTrading")}
        </button>
        <button aria-pressed="false" data-metal="platinum" onClick={() => onSelectMetal("platinum")} type="button">
          <PlatinumIcon aria-hidden="true" size={15} />{t("platinumTrading")}
        </button>
      </div>
      <GoldNewsBar
        data={goldNewsQuery.data}
        error={goldNewsQuery.error}
        isPending={goldNewsQuery.isPending}
        onOpen={() => setScreen("news")}
      />

      <Card className="gold-price-hero">
        <div className="gold-price-content">
          <div aria-hidden="true" className="gold-price-bullion">
            <GoldBullionArt />
          </div>
          <div className="gold-price-header">
            <span className="gold-price-icon gold-price-brand-mark" aria-hidden="true">
              <GoldIcon size={28} strokeWidth={1.8} />
            </span>
            <div className="gold-price-brand-copy">
              <p>{t("goldPrice")}</p>
              <span>
                <svg aria-hidden="true" className="gold-price-flag" viewBox="0 0 30 20">
                  <rect fill="#032ea1" height="20" rx="1.5" width="30" />
                  <path d="M0 5h30v10H0z" fill="#e00025" />
                  <path d="M8 14h14v-1h-1v-3h-2V8h-1V6h-1V4h-1V2h-1v2h-1v2h-1v2h-2v2h-1v3H8z" fill="#fff" />
                </svg>
                {t("nationalGoldPrice")}
              </span>
            </div>
          </div>
          <div className="gold-price-body">
            {overviewQuery.isPending && !feedLive ? (
              <div className="mt-1.5 space-y-2">
                <Skeleton className="h-7 w-48 rounded-full bg-white/15" />
                <Skeleton className="h-2.5 w-32 rounded-full bg-white/15" />
              </div>
            ) : livePrice !== null ? (
              <GoldLivePrice
                animate={animatePrice}
                fetching={!feedLive && overviewQuery.isFetching}
                formatDelta={formatMoney}
                formatPrice={formatMoney}
                history={priceSeries}
                chartHistory={chartHistory}
                historicalRangesEnabled={Boolean(priceHistoryQuery.data?.length)}
                historyLoading={priceHistoryQuery.isPending}
                intervalSeconds={appearance.refreshInterval}
                liveStream={feedLive}
                price={livePrice}
                priceUpdatedAt={feedLive ? feed.updatedAt ?? overviewQuery.dataUpdatedAt : overviewQuery.dataUpdatedAt}
                yesterdayPrice={yesterdayPrice}
              />
            ) : (
              <p className="gold-price-amount">{t("priceUnavailable")}</p>
            )}
            {!overviewQuery.isPending && !overview?.current_price && !feedLive && (
              <p className="mt-1 text-xs text-white/70">{t("adminMustSetPrice")}</p>
            )}
          </div>
        </div>
        {livePrice !== null && (
          <GoldShareButton
            history={priceHistory}
            price={livePrice}
            updatedOn={currentPriceUpdatedOn}
            yesterdayPrice={yesterdayPrice}
          />
        )}
      </Card>

      {overviewQuery.isPending && <GoldSummarySkeleton />}
      {summary && <GoldSummary animate={animatePortfolio} summary={summary} />}

      <div className="gold-actions" ref={actionsRef}>
        <Button className="gold-primary-action" onClick={() => openSheet("buy")} type="button" variant="primary">
          <Plus aria-hidden="true" size={18} /> {t("quickBuy")}
        </Button>
        <Button className="gold-alert-button" onClick={() => openSheet("alerts")} type="button">
          <Bell aria-hidden="true" size={17} /> {t("quickAlert")}
          {activeAlerts > 0 && <span className="gold-badge">{activeAlerts}</span>}
        </Button>
      </div>

      {/* Portfolio first: the price, then the portfolio and its actions; tools and market details follow. */}
      <div className="gold-tools-row">
        <GoldKeepAwake />
        <GoldLiveMode
          dataUpdatedAt={overviewQuery.dataUpdatedAt}
          frontendPriceUpdatesEnabled={frontendPriceUpdatesEnabled}
          history={chartHistory}
          onOpenChange={handleLiveModeVisibility}
          price={livePrice}
          updatedOn={currentPriceUpdatedOn}
          yesterdayPrice={yesterdayPrice}
        />
      </div>

      {overview?.price_performance && (
        <GoldPricePerformanceSummary performance={overview.price_performance} />
      )}

      {overviewQuery.error && (
        <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{overviewQuery.error.message}</p>
      )}
      {alertsQuery.error && (
        <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{alertsQuery.error.message}</p>
      )}
      {priceHistoryQuery.error && (
        <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{priceHistoryQuery.error.message}</p>
      )}
      {priceHistoryQuery.isSuccess && priceHistoryQuery.data.length === 0 && (
        <p className="gold-history-unavailable" role="status">{t("goldHistoryUnavailable")}</p>
      )}

      <Card className="gold-list-card">
        <div className="gold-list-head">
          <div className="gold-tabs" role="tablist">
            {(["holdings", "history"] as const).map((id) => (
              <button
                aria-selected={tab === id}
                className="gold-tab"
                key={id}
                onClick={() => setTab(id)}
                role="tab"
                type="button"
              >
                {id === "holdings" ? t("tabHoldings") : t("tabHistory")}
                {overview && (
                  <span className="gold-tab-count">
                    {id === "holdings" ? overview.holdings.length : overview.transactions.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <select
            aria-label={t(tab === "holdings" ? "sortHoldings" : "sortTransactions")}
            className="gold-sort-select"
            onChange={(event) => onSortChange(event.target.value)}
            value={`${sortBy}:${order}`}
          >
            <option value="profit_loss:desc">{t(tab === "holdings" ? "bestPL" : "highestPL")}</option>
            <option value="profit_loss:asc">{t(tab === "holdings" ? "worstPL" : "lowestPL")}</option>
            <option value="created_on:desc">{t("newestFirst")}</option>
            <option value="created_on:asc">{t("oldestFirst")}</option>
          </select>
        </div>

        <div className="gold-list-body tab-slide-enter" data-dir={tab === "history" ? "next" : "prev"} key={tab} role="tabpanel">
          {overviewQuery.isPending && <GoldHoldingsSkeleton />}

          {tab === "holdings" && overview && (
            <>
              {overview.holdings.length === 0 && (
                <div className="empty-portfolio-card">
                  <span aria-hidden="true" className="empty-portfolio-icon">
                    <GoldIcon size={24} strokeWidth={1.9} />
                  </span>
                  <p className="text-sm font-medium text-muted">{t("noPurchases")}</p>
                  <Button className="empty-portfolio-cta" onClick={() => openSheet("buy")} size="sm" type="button" variant="primary">
                    <Plus aria-hidden="true" size={15} /> {t("firstPurchaseCta")}
                  </Button>
                </div>
              )}
              {overview.holdings.map((holding, index) => {
                const unit = t(unitLabelKey(holding.unit));
                const profitLoss = holding.profit_loss === null ? Number.NaN : Number(holding.profit_loss);
                const totalCost = Number(holding.total_cost);
                const returnPercent =
                  Number.isFinite(profitLoss) && Number.isFinite(totalCost) && totalCost > 0
                    ? (profitLoss / totalCost) * 100
                    : null;
                return (
                  <button
                    className="gold-holding-row stagger-slide-item"
                    key={holding.id}
                    onClick={() => openSheet("holding", holding.id)}
                    style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                    type="button"
                  >
                    <span aria-hidden="true" className="gold-row-badge">#{holding.id}</span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-semibold">
                        {formatQuantity(holding.remaining_quantity, locale)} {unit}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {formatShortDate(holding.created_on, locale)} · {formatUsd(pricePerUnit(holding.unit_price_per_damlung, holding.unit), locale)} / {unit}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={cn("block text-sm font-bold tabular-nums", profitClass(holding.profit_loss))}>
                        {formatProfit(holding.profit_loss, locale)}
                      </span>
                      <span className="block text-[11px] tabular-nums text-muted">
                        {returnPercent === null
                          ? "—"
                          : `${returnPercent > 0 ? "+" : ""}${getNumberFormat(locale, { maximumFractionDigits: 2 }).format(returnPercent)}%`}
                      </span>
                    </span>
                    <ChevronRight aria-hidden="true" className="shrink-0 text-muted" size={16} />
                  </button>
                );
              })}
            </>
          )}

          {tab === "history" && overview && (
            <>
              {overview.transactions.length === 0 && (
                <p className="gold-empty-state text-sm text-muted">{t("historyEmpty")}</p>
              )}
              {overview.transactions.map((transaction, index) => {
                const unit = t(unitLabelKey(transaction.unit));
                return (
                  <div
                    key={transaction.id}
                    className="gold-transaction-row stagger-slide-item flex items-center justify-between gap-3"
                    style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        <span className="gold-transaction-type" data-type={transaction.type}>
                          {transaction.type === "BUY" ? t("bought") : t("sold")}
                        </span>
                        {transaction.quantity} {unit}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {formatShortDate(transaction.created_on, locale)} · {formatUsd(pricePerUnit(transaction.unit_price_per_damlung, transaction.unit), locale)} / {unit}
                      </p>
                    </div>
                    <p
                      className={cn("gold-transaction-result shrink-0 text-sm font-semibold", profitClass(transaction.profit_loss))}
                      data-result={transaction.profit_loss === null ? "neutral" : Number(transaction.profit_loss) < 0 ? "loss" : "profit"}
                    >
                      {formatUsd(transaction.profit_loss, locale)}
                    </p>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </Card>

      <button
        aria-label={t("quickBuy")}
        className="gold-fab"
        data-visible={fabVisible && !sheetOpen ? "true" : "false"}
        onClick={() => openSheet("buy")}
        tabIndex={fabVisible && !sheetOpen ? 0 : -1}
        type="button"
      >
        <Plus aria-hidden="true" size={24} strokeWidth={2.4} />
      </button>

      <PurchaseSheet
        error={savePurchase.error?.message}
        holding={sheet.kind === "edit" ? focusedHolding : null}
        onClose={closeSheet}
        onSubmit={(input) => savePurchase.mutate({ id: sheet.kind === "edit" ? sheet.id : null, input })}
        open={sheetOpen && (sheet.kind === "buy" || sheet.kind === "edit")}
        pending={savePurchase.isPending}
      />
      <HoldingSheet
        error={removePurchase.error?.message}
        holding={focusedHolding}
        onClose={closeSheet}
        onDelete={() => {
          if (focusedHolding && window.confirm(t("deletePurchaseConfirm"))) removePurchase.mutate(focusedHolding.id);
        }}
        onEdit={() => focusedHolding && openSheet("edit", focusedHolding.id)}
        onSell={() => focusedHolding && openSheet("sell", focusedHolding.id)}
        open={sheetOpen && sheet.kind === "holding"}
        pending={pendingAny}
      />
      <SellSheet
        currentPricePerDamlung={livePrice === null
          ? overview?.current_price?.price_per_damlung ?? null
          : String(livePrice)}
        error={sellPurchase.error?.message}
        holding={focusedHolding}
        onClose={closeSheet}
        onSubmit={(unitPrice) => focusedHolding && sellPurchase.mutate({ id: focusedHolding.id, unitPrice })}
        open={sheetOpen && sheet.kind === "sell"}
        pending={sellPurchase.isPending}
      />
      <AlertsSheet
        alerts={alertsQuery.data}
        error={(saveAlert.error || removeAlert.error)?.message}
        loading={alertsQuery.isPending && alertsQuery.fetchStatus !== "idle"}
        onClose={closeSheet}
        onCreate={async (target, direction) => {
          try {
            await saveAlert.mutateAsync({ target, direction });
            return true;
          } catch {
            return false;
          }
        }}
        onDelete={(id) => removeAlert.mutate(id)}
        open={sheetOpen && sheet.kind === "alerts"}
        pending={saveAlert.isPending || removeAlert.isPending}
      />

      {typeof document !== "undefined" && createPortal(
        <div aria-live="polite" className="app-toast" data-visible={notice ? "true" : "false"} role="status">
          {notice}
        </div>,
        document.body,
      )}
      <UserProfileSheet onClose={() => setProfileOpen(false)} open={profileOpen} />
    </main>
  );
}
