"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, Coins, FileText, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AppHeader } from "@/components/app-header";
import { BottomSheet } from "@/components/bottom-sheet";
import { GoldKeepAwake } from "@/components/gold-keep-awake";
import { GoldLiveMode } from "@/components/gold-live-mode";
import { LiveTicker, type TickerPoint } from "@/components/live-ticker";
import { GoldPricePerformanceSummary } from "@/features/gold-trading/gold-price-performance";
import { MetalSummary } from "@/features/gold-trading/metal-summary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useTelegram } from "@/hooks/use-telegram";
import {
  getLiveModeActive,
  LIVE_MODE_REFRESH_MS,
  subscribeLiveMode,
} from "@/lib/live-mode-state";
import { formatProfit, formatUsd } from "@/features/gold-trading/gold-format";
import { useLanguage, type TranslationKey } from "@/providers/language-provider";
import {
  createPlatinumPriceAlert,
  createPlatinumPurchase,
  createPlatinumSale,
  deletePlatinumPriceAlert,
  deletePlatinumPurchase,
  getPlatinumAlerts,
  getPlatinumOverview,
  type GoldDirection,
  type PlatinumUnit,
  type PlatinumTradeInput,
} from "@/services/gold-trading-api";

const GRAMS_PER_TROY_OUNCE = 31.1034768;
const HISTORY_LIMIT = 240;
const PLATINUM_UNITS: PlatinumUnit[] = ["troy_ounce", "gram", "kilogram"];

function perUnitPrice(pricePerOunce: number, unit: PlatinumUnit) {
  if (unit === "gram") return pricePerOunce / GRAMS_PER_TROY_OUNCE;
  if (unit === "kilogram") return (pricePerOunce * 1000) / GRAMS_PER_TROY_OUNCE;
  return pricePerOunce;
}

function unitLabel(unit: PlatinumUnit, t: (key: TranslationKey) => string) {
  if (unit === "gram") return t("platinumGram");
  if (unit === "kilogram") return t("platinumKilogram");
  return t("platinumTroyOunce");
}

function usePlatinumHistory(price: number | null, updatedAt: number | null): TickerPoint[] {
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

export function PlatinumTrading({ onBack }: { onBack: () => void }) {
  const { telegram } = useTelegram();
  const { t, locale } = useLanguage();
  const queryClient = useQueryClient();
  const initData = telegram?.initData || "";
  const globalSettings = useGlobalAppSettings();
  const platinumPriceUpdatesEnabled = globalSettings.data?.frontend_gold_price_updates_enabled === true
    && globalSettings.data.github_gold_price_updates_enabled !== true;
  const [liveModeVisible, setLiveModeVisible] = useState(false);
  const [sortBy, setSortBy] = useState("profit_loss");
  const [order, setOrder] = useState("desc");
  const [tradeSheetOpen, setTradeSheetOpen] = useState(false);
  const [alertsSheetOpen, setAlertsSheetOpen] = useState(false);
  const [fabVisible, setFabVisible] = useState(false);
  const liveModeNeedsPolling = useSyncExternalStore(subscribeLiveMode, getLiveModeActive, () => false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const feed = useLiveGoldFeed(Boolean(initData) && !liveModeVisible, 1000, {
    includePlatinum: true,
    syncPlatinumToBackend: platinumPriceUpdatesEnabled,
  });
  const platinumFeedIsFresh = feed.platinumStatus === "live"
    && feed.platinumOuncePrice !== null
    && feed.platinumUpdatedAt !== null
    && Date.now() - feed.platinumUpdatedAt <= 60_000;
  const overviewQuery = useQuery({
    queryKey: ["platinum-overview", initData, sortBy, order],
    queryFn: () => getPlatinumOverview(initData, sortBy, order),
    enabled: Boolean(initData),
    placeholderData: keepPreviousData,
    refetchInterval: liveModeVisible
      ? liveModeNeedsPolling ? LIVE_MODE_REFRESH_MS : false
      : 30_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
  const alertsQuery = useQuery({
    queryKey: ["platinum-alerts", initData],
    queryFn: () => getPlatinumAlerts(initData),
    enabled: Boolean(initData),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const serverPrice = Number(overviewQuery.data?.current_price?.price_per_troy_ounce);
  const livePrice = platinumFeedIsFresh
    ? feed.platinumOuncePrice
    : Number.isFinite(serverPrice) && serverPrice > 0 ? serverPrice : null;
  const history = usePlatinumHistory(livePrice, feed.platinumUpdatedAt);
  const [unit, setUnit] = useState<PlatinumUnit>("troy_ounce");
  const [tradeMode, setTradeMode] = useState<"BUY" | "SELL">("BUY");
  const [telegramAlertFailed, setTelegramAlertFailed] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [note, setNote] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [alertDirection, setAlertDirection] = useState<GoldDirection>("ABOVE");
  const [activeTab, setActiveTab] = useState<"holdings" | "activity">("holdings");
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

  const displayedPrice = livePrice === null ? null : perUnitPrice(livePrice, unit);
  const formatMoney = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const statusText = feed.platinumStatus === "live"
    ? platinumFeedIsFresh ? t("platinumLiveSource") : t("platinumFeedUnavailable")
    : feed.platinumStatus === "failed" ? t("platinumFeedUnavailable") : t("platinumConnecting");
  const handleLiveModeVisibility = useCallback((visible: boolean) => {
    setLiveModeVisible(visible);
  }, []);

  const overview = overviewQuery.data;
  const summary = useMemo(() => {
    if (!overview) return null;
    const quantityGrams = Number(overview.summary.quantity_grams);
    const costBasis = Number(overview.summary.cost_basis);
    const realized = Number(overview.summary.realized_profit_loss);
    const marketValue = livePrice === null
      ? (overview.summary.market_value === null ? null : Number(overview.summary.market_value))
      : quantityGrams * (livePrice / GRAMS_PER_TROY_OUNCE);
    const unrealized = marketValue === null ? null : marketValue - costBasis;
    return {
      quantityGrams,
      costBasis,
      marketValue,
      realized,
      unrealized,
      profitLoss: unrealized === null ? null : realized + unrealized,
    };
  }, [livePrice, overview]);

  const tradeMutation = useMutation({
    mutationFn: (input: PlatinumTradeInput) => tradeMode === "BUY"
      ? createPlatinumPurchase(initData, input)
      : createPlatinumSale(initData, input),
    onSuccess: async (result) => {
      setTelegramAlertFailed(!result.telegram_alert_sent);
      setQuantity("");
      setNote("");
      await queryClient.invalidateQueries({ queryKey: ["platinum-overview", initData] });
      if (result.telegram_alert_sent) setTradeSheetOpen(false);
    },
  });
  const deletePurchaseMutation = useMutation({
    mutationFn: (id: number) => deletePlatinumPurchase(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["platinum-overview", initData] }),
  });
  const createAlertMutation = useMutation({
    mutationFn: () => createPlatinumPriceAlert(initData, targetPrice, alertDirection),
    onSuccess: async () => {
      setTargetPrice("");
      await queryClient.invalidateQueries({ queryKey: ["platinum-alerts", initData] });
    },
  });
  const deleteAlertMutation = useMutation({
    mutationFn: (id: number) => deletePlatinumPriceAlert(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["platinum-alerts", initData] }),
  });

  const submitTrade = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTelegramAlertFailed(false);
    tradeMutation.mutate({ unit, quantity, unit_price: unitPrice, note });
  };
  const submitAlert = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createAlertMutation.mutate();
  };
  const alerts = alertsQuery.data ?? [];
  const activeAlerts = alerts.filter((alert) => !alert.triggered_on).length;
  const holdings = overview?.holdings ?? [];
  const transactions = overview?.transactions ?? [];
  const summaryForCard = summary && overview ? {
    ...overview.summary,
    quantity_grams: String(summary.quantityGrams),
    cost_basis: String(summary.costBasis),
    market_value: summary.marketValue === null ? null : String(summary.marketValue),
    realized_profit_loss: String(summary.realized),
    unrealized_profit_loss: summary.unrealized === null ? null : String(summary.unrealized),
    total_profit_loss: summary.profitLoss === null ? null : String(summary.profitLoss),
  } : null;
  const onSortChange = (value: string) => {
    const [nextSort, nextOrder] = value.split(":");
    setSortBy(nextSort);
    setOrder(nextOrder);
  };

  return (
    <main className="gold-dashboard silver-dashboard mx-auto w-full max-w-[520px] space-y-4">
      <AppHeader brandIcon={Coins} brandVariant="gold" subtitle={t("platinumDescription")} title={t("platinumTrading")} />
      <button className="silver-back-button" onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" size={16} /> {t("goldTrading")}
      </button>

      <Card className="silver-price-card">
        <div className="silver-price-heading">
          <span className="silver-metal-mark"><Coins aria-hidden="true" size={22} /></span>
          <div>
            <strong>{t("platinumPrice")}</strong>
            <span data-live={platinumFeedIsFresh ? "true" : "false"}>
              <i />{statusText}
            </span>
          </div>
        </div>
        <div aria-label={t("platinumUnit")} className="silver-unit-switch" role="group">
          {PLATINUM_UNITS.map((option) => (
            <button
              aria-pressed={unit === option}
              key={option}
              onClick={() => {
                setUnit(option);
                setUnitPrice("");
              }}
              type="button"
            >
              {unitLabel(option, t)}
            </button>
          ))}
        </div>
        <LiveTicker
          chartLabel={t("platinumPrice")}
          chartWindowMs={120_000}
          formatPrice={formatMoney}
          price={displayedPrice}
          priceClassName="silver-live-price"
          series={history}
          waitingText={statusText}
        >
          <p className="silver-live-unit">/ {unitLabel(unit, t)}</p>
        </LiveTicker>
        {livePrice === null && !overviewQuery.isPending && (
          <p className="silver-feed-notice" role="status">{t("platinumFeedUnavailable")}</p>
        )}
      </Card>

      {summaryForCard && <MetalSummary metal="platinum" summary={summaryForCard} />}

      <div className="gold-actions" ref={actionsRef}>
        <Button
          className="gold-primary-action"
          onClick={() => {
            setTradeMode("BUY");
            setTelegramAlertFailed(false);
            setTradeSheetOpen(true);
          }}
          type="button"
          variant="primary"
        >
          <Plus aria-hidden="true" size={18} /> {t("platinumBuy")}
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
          frontendPriceUpdatesEnabled={platinumPriceUpdatesEnabled}
          history={history}
          metal="platinum"
          onOpenChange={handleLiveModeVisibility}
          price={livePrice}
          updatedOn={overview?.current_price?.updated_on}
          yesterdayPrice={null}
        />
      </div>
      {overview?.price_performance && (
        <GoldPricePerformanceSummary metal="platinum" performance={overview.price_performance} />
      )}
      {overviewQuery.error && <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{overviewQuery.error.message}</p>}
      {alertsQuery.error && <p className="status-error rounded-xl px-4 py-3 text-sm" role="alert">{alertsQuery.error.message}</p>}

      <Card className="gold-list-card silver-list-card">
        <div className="gold-list-head">
          <div className="gold-tabs" role="tablist">
            <button aria-selected={activeTab === "holdings"} className="gold-tab" onClick={() => setActiveTab("holdings")} role="tab" type="button">{t("platinumHoldings")} <span className="gold-tab-count">{holdings.length}</span></button>
            <button aria-selected={activeTab === "activity"} className="gold-tab" onClick={() => setActiveTab("activity")} role="tab" type="button">{t("tabHistory")} <span className="gold-tab-count">{transactions.length}</span></button>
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
          <div className="gold-list-body silver-record-list">
            {holdings.length === 0 ? <p className="silver-empty">{t("platinumNoHoldings")}</p> : holdings.map((holding) => (
              <article className="silver-record" key={holding.id}>
                <div className="silver-record-main">
                  <strong>{Number(holding.remaining_quantity).toLocaleString(locale, { maximumFractionDigits: 4 })} {unitLabel(holding.unit, t)}</strong>
                  <small>{new Date(holding.created_on).toLocaleDateString(locale)} · {formatMoney(Number(holding.unit_price))} / {unitLabel(holding.unit, t)}</small>
                </div>
                <div className="silver-record-value">
                  <strong className={holding.profit_loss === null ? "text-muted" : Number(holding.profit_loss) < 0 ? "pl-down" : "pl-up"}>
                    {formatProfit(holding.profit_loss, locale)}
                  </strong>
                  <small>
                    {holding.profit_loss === null || Number(holding.total_cost) <= 0
                      ? "—"
                      : `${Number(holding.profit_loss) > 0 ? "+" : ""}${((Number(holding.profit_loss) / Number(holding.total_cost)) * 100).toLocaleString(locale, { maximumFractionDigits: 2 })}%`}
                  </small>
                </div>
                {holding.can_edit && (
                  <button
                    aria-label={`${t("delete")} ${t("platinumBuy")}`}
                    className="silver-icon-button"
                    disabled={deletePurchaseMutation.isPending}
                    onClick={() => deletePurchaseMutation.mutate(holding.id)}
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={16} />
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="gold-list-body silver-record-list">
            {transactions.length === 0 ? <p className="silver-empty">{t("platinumNoActivity")}</p> : transactions.map((transaction) => (
              <article className="silver-record" key={transaction.id}>
                <div className="silver-record-main">
                  <strong>{transaction.type === "BUY" ? t("platinumBuy") : t("platinumSell")} · {transaction.quantity} {unitLabel(transaction.unit, t)}</strong>
                  <small>{new Date(transaction.created_on).toLocaleString(locale)}</small>
                </div>
                <div className="silver-record-value">
                  <strong>{formatMoney(Number(transaction.total))}</strong>
                  <small>{t("platinumProfitLoss")}: {transaction.profit_loss === null ? "—" : formatMoney(Number(transaction.profit_loss))}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <button
        aria-label={t("platinumBuy")}
        className="gold-fab"
        data-visible={fabVisible && !tradeSheetOpen && !alertsSheetOpen ? "true" : "false"}
        onClick={() => {
          setTradeMode("BUY");
          setTelegramAlertFailed(false);
          setTradeSheetOpen(true);
        }}
        tabIndex={fabVisible && !tradeSheetOpen && !alertsSheetOpen ? 0 : -1}
        type="button"
      >
        <Plus aria-hidden="true" size={24} strokeWidth={2.4} />
      </button>
      <BottomSheet
        description={t("platinumDescription")}
        icon={<FileText size={17} />}
        onClose={() => setTradeSheetOpen(false)}
        open={tradeSheetOpen}
        title={tradeMode === "BUY" ? t("platinumBuy") : t("platinumSell")}
      >
        <Card className="silver-trade-card">
          <div className="silver-trade-tabs" role="tablist">
            <button aria-pressed={tradeMode === "BUY"} onClick={() => setTradeMode("BUY")} type="button">{t("platinumBuy")}</button>
            <button aria-pressed={tradeMode === "SELL"} onClick={() => setTradeMode("SELL")} type="button">{t("platinumSell")}</button>
          </div>
          <form className="silver-trade-form" onSubmit={submitTrade}>
            <label>
              {t("platinumQuantity")} · {unitLabel(unit, t)}
              <input min="0.00000001" onChange={(event) => setQuantity(event.target.value)} required step="any" type="number" value={quantity} />
            </label>
            <label>
              {t("platinumUnitPrice")} · USD / {unitLabel(unit, t)}
              <input
                min="0.00000001"
                onChange={(event) => setUnitPrice(event.target.value)}
                required
                step="any"
                type="number"
                value={unitPrice || (displayedPrice === null ? "" : displayedPrice.toFixed(unit === "gram" ? 4 : 2))}
              />
            </label>
            <label className="silver-note-field">
              {t("platinumNote")}
              <input maxLength={500} onChange={(event) => setNote(event.target.value)} value={note} />
            </label>
            <Button disabled={tradeMutation.isPending || (livePrice === null && !unitPrice)} type="submit" variant={tradeMode === "BUY" ? "primary" : "secondary"}>
              {tradeMutation.isPending ? t("liveUpdating") : tradeMode === "BUY" ? t("platinumBuy") : t("platinumSell")}
            </Button>
            {telegramAlertFailed && <p className="silver-form-error" role="alert">{t("platinumTelegramFailed")}</p>}
            {tradeMutation.error && <p className="silver-form-error" role="alert">{tradeMutation.error.message}</p>}
          </form>
        </Card>
      </BottomSheet>
      <BottomSheet
        description={t("platinumDescription")}
        icon={<Bell size={17} />}
        onClose={() => setAlertsSheetOpen(false)}
        open={alertsSheetOpen}
        title={t("platinumAlerts")}
      >
        <Card className="silver-alert-card">
          <form className="silver-alert-form" onSubmit={submitAlert}>
            <label>
              {t("platinumTargetPrice")} · USD / {t("platinumTroyOunce")}
              <input min="0.000001" onChange={(event) => setTargetPrice(event.target.value)} required step="any" type="number" value={targetPrice} />
            </label>
            <select aria-label={t("platinumAlertDirection")} onChange={(event) => setAlertDirection(event.target.value as GoldDirection)} value={alertDirection}>
              <option value="ABOVE">{t("platinumAbove")}</option>
              <option value="BELOW">{t("platinumBelow")}</option>
            </select>
            <Button disabled={createAlertMutation.isPending} type="submit">{t("platinumAddAlert")}</Button>
          </form>
          {alertsQuery.error && <p className="silver-form-error" role="alert">{alertsQuery.error.message}</p>}
          {createAlertMutation.error && <p className="silver-form-error" role="alert">{createAlertMutation.error.message}</p>}
          {deleteAlertMutation.error && <p className="silver-form-error" role="alert">{deleteAlertMutation.error.message}</p>}
          <div className="silver-alert-list">
            {alerts.map((alert) => (
              <div className="silver-alert-row" key={alert.id}>
                <span>{alert.direction === "ABOVE" ? t("platinumAbove") : t("platinumBelow")} <strong>{formatMoney(Number(alert.target_price_per_troy_ounce))}</strong> / {t("platinumTroyOunce")}</span>
                <button aria-label={`${t("delete")} ${t("platinumAlerts")}`} className="silver-icon-button" disabled={deleteAlertMutation.isPending} onClick={() => deleteAlertMutation.mutate(alert.id)} type="button">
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
