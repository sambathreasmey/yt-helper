"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Bell, Coins, Minus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/app-header";
import { LiveTicker, type TickerPoint } from "@/components/live-ticker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useLiveGoldFeed } from "@/hooks/use-live-gold-feed";
import { useTelegram } from "@/hooks/use-telegram";
import { formatUsd } from "@/features/gold-trading/gold-format";
import { useLanguage, type TranslationKey } from "@/providers/language-provider";
import {
  createSilverPriceAlert,
  createSilverPurchase,
  createSilverSale,
  deleteSilverPriceAlert,
  deleteSilverPurchase,
  getSilverAlerts,
  getSilverOverview,
  type GoldDirection,
  type SilverUnit,
  type SilverTradeInput,
} from "@/services/gold-trading-api";

const GRAMS_PER_TROY_OUNCE = 31.1034768;
const HISTORY_LIMIT = 120;
const SILVER_UNITS: SilverUnit[] = ["troy_ounce", "gram", "kilogram"];

function perUnitPrice(pricePerOunce: number, unit: SilverUnit) {
  if (unit === "gram") return pricePerOunce / GRAMS_PER_TROY_OUNCE;
  if (unit === "kilogram") return (pricePerOunce * 1000) / GRAMS_PER_TROY_OUNCE;
  return pricePerOunce;
}

function unitLabel(unit: SilverUnit, t: (key: TranslationKey) => string) {
  if (unit === "gram") return t("silverGram");
  if (unit === "kilogram") return t("silverKilogram");
  return t("silverTroyOunce");
}

function useSilverHistory(price: number | null, updatedAt: number | null): TickerPoint[] {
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

export function SilverTrading({ onBack }: { onBack: () => void }) {
  const { telegram } = useTelegram();
  const { t, locale } = useLanguage();
  const queryClient = useQueryClient();
  const initData = telegram?.initData || "";
  const globalSettings = useGlobalAppSettings();
  const silverPriceUpdatesEnabled = globalSettings.data?.frontend_gold_price_updates_enabled === true
    && globalSettings.data.github_gold_price_updates_enabled !== true;
  const feed = useLiveGoldFeed(Boolean(initData), 1000, {
    syncSilverToBackend: silverPriceUpdatesEnabled,
  });
  const overviewQuery = useQuery({
    queryKey: ["silver-overview", initData],
    queryFn: () => getSilverOverview(initData),
    enabled: Boolean(initData),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
  const alertsQuery = useQuery({
    queryKey: ["silver-alerts", initData],
    queryFn: () => getSilverAlerts(initData),
    enabled: Boolean(initData),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const serverPrice = Number(overviewQuery.data?.current_price?.price_per_troy_ounce);
  const silverFeedIsFresh = feed.status === "live"
    && feed.silverOuncePrice !== null
    && feed.silverUpdatedAt !== null
    && feed.updatedAt !== null
    && feed.updatedAt - feed.silverUpdatedAt <= 60_000;
  const livePrice = silverFeedIsFresh
    ? feed.silverOuncePrice
    : Number.isFinite(serverPrice) && serverPrice > 0 ? serverPrice : null;
  const history = useSilverHistory(livePrice, feed.updatedAt);
  const [unit, setUnit] = useState<SilverUnit>("troy_ounce");
  const [tradeMode, setTradeMode] = useState<"BUY" | "SELL">("BUY");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [note, setNote] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [alertDirection, setAlertDirection] = useState<GoldDirection>("ABOVE");
  const [activeTab, setActiveTab] = useState<"holdings" | "activity">("holdings");

  const displayedPrice = livePrice === null ? null : perUnitPrice(livePrice, unit);
  const formatMoney = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const statusText = feed.status === "live"
    ? silverFeedIsFresh ? t("silverLiveSource") : t("silverFeedUnavailable")
    : feed.status === "failed" ? t("silverFeedUnavailable") : t("silverConnecting");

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
    mutationFn: (input: SilverTradeInput) => tradeMode === "BUY"
      ? createSilverPurchase(initData, input)
      : createSilverSale(initData, input),
    onSuccess: async () => {
      setQuantity("");
      setNote("");
      await queryClient.invalidateQueries({ queryKey: ["silver-overview", initData] });
    },
  });
  const deletePurchaseMutation = useMutation({
    mutationFn: (id: number) => deleteSilverPurchase(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["silver-overview", initData] }),
  });
  const createAlertMutation = useMutation({
    mutationFn: () => createSilverPriceAlert(initData, targetPrice, alertDirection),
    onSuccess: async () => {
      setTargetPrice("");
      await queryClient.invalidateQueries({ queryKey: ["silver-alerts", initData] });
    },
  });
  const deleteAlertMutation = useMutation({
    mutationFn: (id: number) => deleteSilverPriceAlert(initData, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["silver-alerts", initData] }),
  });

  const submitTrade = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    tradeMutation.mutate({ unit, quantity, unit_price: unitPrice, note });
  };
  const submitAlert = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createAlertMutation.mutate();
  };
  const alerts = alertsQuery.data ?? [];
  const holdings = overview?.holdings ?? [];
  const transactions = overview?.transactions ?? [];

  return (
    <main className="gold-dashboard silver-dashboard mx-auto w-full max-w-[520px] space-y-4">
      <AppHeader brandIcon={Coins} brandVariant="gold" subtitle={t("silverDescription")} title={t("silverTrading")} />
      <button className="silver-back-button" onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" size={16} /> {t("goldTrading")}
      </button>

      <Card className="silver-price-card">
        <div className="silver-price-heading">
          <span className="silver-metal-mark"><Coins aria-hidden="true" size={22} /></span>
          <div>
            <strong>{t("silverPrice")}</strong>
            <span data-live={silverFeedIsFresh ? "true" : "false"}>
              <i />{statusText}
            </span>
          </div>
        </div>
        <div aria-label={t("silverUnit")} className="silver-unit-switch" role="group">
          {SILVER_UNITS.map((option) => (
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
          chartLabel={t("silverPrice")}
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
          <p className="silver-feed-notice" role="status">{t("silverFeedUnavailable")}</p>
        )}
      </Card>

      <Card className="silver-summary-card">
        <h2>{t("silverPortfolio")}</h2>
        <div className="silver-summary-grid">
          <div><span>{t("silverQuantity")}</span><strong>{summary ? `${summary.quantityGrams.toLocaleString(locale, { maximumFractionDigits: 3 })} ${t("silverGram")}` : "—"}</strong></div>
          <div><span>{t("silverMarketValue")}</span><strong>{summary?.marketValue === null || !summary ? "—" : formatMoney(summary.marketValue)}</strong></div>
          <div><span>{t("silverCostBasis")}</span><strong>{summary ? formatMoney(summary.costBasis) : "—"}</strong></div>
          <div data-trend={summary?.profitLoss === null || !summary ? "flat" : summary.profitLoss >= 0 ? "up" : "down"}>
            <span>{t("silverProfitLoss")}</span>
            <strong>
              {summary?.profitLoss === null || !summary ? "—" : (
                <>
                  {summary.profitLoss > 0 ? <ArrowUpRight aria-hidden="true" size={15} /> : summary.profitLoss < 0 ? <ArrowDownRight aria-hidden="true" size={15} /> : <Minus aria-hidden="true" size={15} />}
                  {formatMoney(summary.profitLoss)}
                </>
              )}
            </strong>
          </div>
        </div>
      </Card>

      <Card className="silver-trade-card">
        <div className="silver-trade-tabs" role="tablist">
          <button aria-pressed={tradeMode === "BUY"} onClick={() => setTradeMode("BUY")} type="button">{t("silverBuy")}</button>
          <button aria-pressed={tradeMode === "SELL"} onClick={() => setTradeMode("SELL")} type="button">{t("silverSell")}</button>
        </div>
        <form className="silver-trade-form" onSubmit={submitTrade}>
          <label>
            {t("silverQuantity")} · {unitLabel(unit, t)}
            <input min="0.00000001" onChange={(event) => setQuantity(event.target.value)} required step="any" type="number" value={quantity} />
          </label>
          <label>
            {t("silverUnitPrice")} · USD / {unitLabel(unit, t)}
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
            {t("silverNote")}
            <input maxLength={500} onChange={(event) => setNote(event.target.value)} value={note} />
          </label>
          <Button disabled={tradeMutation.isPending || livePrice === null} type="submit" variant={tradeMode === "BUY" ? "primary" : "secondary"}>
            {tradeMutation.isPending ? t("liveUpdating") : tradeMode === "BUY" ? t("silverBuy") : t("silverSell")}
          </Button>
          {tradeMutation.error && <p className="silver-form-error" role="alert">{tradeMutation.error.message}</p>}
        </form>
      </Card>

      <Card className="silver-list-card">
        <div className="silver-list-tabs" role="tablist">
          <button aria-selected={activeTab === "holdings"} onClick={() => setActiveTab("holdings")} role="tab" type="button">{t("silverHoldings")} <span>{holdings.length}</span></button>
          <button aria-selected={activeTab === "activity"} onClick={() => setActiveTab("activity")} role="tab" type="button">{t("silverActivity")} <span>{transactions.length}</span></button>
        </div>
        {activeTab === "holdings" ? (
          <div className="silver-record-list">
            {holdings.length === 0 ? <p className="silver-empty">{t("silverNoHoldings")}</p> : holdings.map((holding) => (
              <article className="silver-record" key={holding.id}>
                <div className="silver-record-main">
                  <strong>{holding.quantity} {unitLabel(holding.unit, t)}</strong>
                  <small>{new Date(holding.created_on).toLocaleDateString(locale)} · {formatMoney(Number(holding.unit_price))} / {unitLabel(holding.unit, t)}</small>
                </div>
                <div className="silver-record-value">
                  <strong>{holding.market_value === null ? "—" : formatMoney(Number(holding.market_value))}</strong>
                  <small>{t("silverRemaining")}: {Number(holding.remaining_quantity).toLocaleString(locale, { maximumFractionDigits: 4 })}</small>
                </div>
                {holding.can_edit && (
                  <button
                    aria-label={`${t("delete")} ${t("silverBuy")}`}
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
          <div className="silver-record-list">
            {transactions.length === 0 ? <p className="silver-empty">{t("silverNoActivity")}</p> : transactions.map((transaction) => (
              <article className="silver-record" key={transaction.id}>
                <div className="silver-record-main">
                  <strong>{transaction.type === "BUY" ? t("silverBuy") : t("silverSell")} · {transaction.quantity} {unitLabel(transaction.unit, t)}</strong>
                  <small>{new Date(transaction.created_on).toLocaleString(locale)}</small>
                </div>
                <div className="silver-record-value">
                  <strong>{formatMoney(Number(transaction.total))}</strong>
                  <small>{t("silverProfitLoss")}: {transaction.profit_loss === null ? "—" : formatMoney(Number(transaction.profit_loss))}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <Card className="silver-alert-card">
        <h2><Bell aria-hidden="true" size={18} />{t("silverAlerts")}</h2>
        <form className="silver-alert-form" onSubmit={submitAlert}>
          <label>
            {t("silverTargetPrice")} · USD / {t("silverTroyOunce")}
            <input min="0.000001" onChange={(event) => setTargetPrice(event.target.value)} required step="any" type="number" value={targetPrice} />
          </label>
          <select aria-label={t("silverAlertDirection")} onChange={(event) => setAlertDirection(event.target.value as GoldDirection)} value={alertDirection}>
            <option value="ABOVE">{t("silverAbove")}</option>
            <option value="BELOW">{t("silverBelow")}</option>
          </select>
          <Button disabled={createAlertMutation.isPending} type="submit">{t("silverAddAlert")}</Button>
        </form>
        {createAlertMutation.error && <p className="silver-form-error" role="alert">{createAlertMutation.error.message}</p>}
        <div className="silver-alert-list">
          {alerts.map((alert) => (
            <div className="silver-alert-row" key={alert.id}>
              <span>{alert.direction === "ABOVE" ? t("silverAbove") : t("silverBelow")} <strong>{formatMoney(Number(alert.target_price_per_troy_ounce))}</strong> / {t("silverTroyOunce")}</span>
              <button aria-label={`${t("delete")} ${t("silverAlerts")}`} className="silver-icon-button" disabled={deleteAlertMutation.isPending} onClick={() => deleteAlertMutation.mutate(alert.id)} type="button">
                <Trash2 aria-hidden="true" size={15} />
              </button>
            </div>
          ))}
        </div>
        {deletePurchaseMutation.error && <p className="silver-form-error" role="alert">{deletePurchaseMutation.error.message}</p>}
        {deleteAlertMutation.error && <p className="silver-form-error" role="alert">{deleteAlertMutation.error.message}</p>}
      </Card>
    </main>
  );
}
