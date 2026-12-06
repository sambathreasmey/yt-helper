"use client";

import { ArrowUpFromLine, ChartNoAxesCombined } from "lucide-react";
import { useCallback } from "react";
import { AnimatedNumber } from "@/components/animated-number";
import { GoldSummaryMenu } from "@/components/gold-summary-menu";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type { SilverOverview } from "@/services/gold-trading-api";
import { formatProfit, formatQuantity, formatUsd } from "@/features/gold-trading/gold-format";

type Metal = "silver" | "platinum";

function plClass(value: number | null): string {
  if (value === null) return "text-muted";
  return value < 0 ? "pl-down" : "pl-up";
}

export function MetalSummary({
  metal,
  summary,
}: {
  metal: Metal;
  summary: SilverOverview["summary"];
}) {
  const { t, locale } = useLanguage();
  const formatMoney = useCallback((value: number) => formatUsd(String(value), locale), [locale]);
  const formatPL = useCallback((value: number) => formatProfit(String(value), locale), [locale]);
  const quantityKey = metal === "silver" ? "silverQuantity" : "platinumQuantity";
  const gramKey = metal === "silver" ? "silverGram" : "platinumGram";
  const portfolioLabel = metal === "silver" ? t("silverPortfolio") : t("platinumPortfolio");
  const profitLossLabel = metal === "silver" ? t("silverProfitLoss") : t("platinumProfitLoss");
  const total = summary.total_profit_loss === null ? null : Number(summary.total_profit_loss);
  const unrealized = summary.unrealized_profit_loss === null
    ? null
    : Number(summary.unrealized_profit_loss);
  const realized = Number(summary.realized_profit_loss);
  const value = summary.market_value === null ? null : Number(summary.market_value);

  return (
    <Card aria-label={portfolioLabel} className="gold-summary" role="region">
      <GoldSummaryMenu metal={metal} summary={summary} />
      <div className="gold-summary-top">
        <span aria-hidden="true" className="gold-summary-icon">
          <ChartNoAxesCombined size={22} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="gold-summary-label">{profitLossLabel}</p>
          <p className={cn("gold-summary-total", plClass(total))}>
            {total === null ? "—" : <AnimatedNumber format={formatPL} value={total} />}
          </p>
        </div>
      </div>
      <dl className="gold-summary-stats">
        <div>
          <dt>{t(quantityKey)}</dt>
          <dd>
            <AnimatedNumber
              format={(amount) => `${formatQuantity(amount, locale)} ${t(gramKey)}`}
              value={Number(summary.quantity_grams)}
            />
          </dd>
        </div>
        <div>
          <dt>{t("costBasis")}</dt>
          <dd><AnimatedNumber format={formatMoney} value={Number(summary.cost_basis)} /></dd>
        </div>
        <div>
          <dt>{t("currentValue")}</dt>
          <dd>{value === null ? "—" : <AnimatedNumber format={formatMoney} value={value} />}</dd>
        </div>
      </dl>
      <div className="gold-summary-chips">
        <span className="gold-chip">
          <ArrowUpFromLine aria-hidden="true" size={13} />
          <span className="gold-chip-label">{t("realizedPL")}</span>
          <b className={plClass(realized)}><AnimatedNumber format={formatPL} value={realized} /></b>
        </span>
        <span className="gold-chip">
          <ChartNoAxesCombined aria-hidden="true" size={13} />
          <span className="gold-chip-label">{t("unrealizedPL")}</span>
          <b className={plClass(unrealized)}>
            {unrealized === null ? "—" : <AnimatedNumber format={formatPL} value={unrealized} />}
          </b>
        </span>
      </div>
    </Card>
  );
}
