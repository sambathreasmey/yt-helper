"use client";

import { ChartNoAxesCombined, ChevronDown } from "@/components/icons";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type {
  GoldPricePerformance,
  GoldPricePerformancePeriod,
  GoldUnit,
  SilverUnit,
} from "@/services/gold-trading-api";
import { pricePerUnit, unitLabelKey } from "@/features/gold-trading/gold-format";
import { formatSigned } from "@/lib/number-format";

type PerformanceMetal = "gold" | "silver" | "platinum";
type PerformanceUnit = GoldUnit | SilverUnit;

const periods: Array<{
  key: GoldPricePerformancePeriod;
  label: "performanceToday" | "performanceYesterday" | "performance30Days"
    | "performance7Days" | "performance6Months" | "performance1Year" | "performance5Years";
}> = [
  { key: "today", label: "performanceToday" },
  { key: "yesterday", label: "performanceYesterday" },
  { key: "7_days", label: "performance7Days" },
  { key: "30_days", label: "performance30Days" },
  { key: "6_months", label: "performance6Months" },
  { key: "1_year", label: "performance1Year" },
  { key: "5_years", label: "performance5Years" },
];

function trendClass(value: number | null): string {
  if (value === null || value === 0) return "text-muted";
  return value < 0 ? "pl-down" : "pl-up";
}

const OPEN_KEY = "helper-performance-open";
/** Periods shown in the compact one-line view. */
const compactKeys: GoldPricePerformancePeriod[] = ["today", "7_days", "30_days"];

function readOpen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

const PERCENT_FORMAT = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

function formatPercent(value: number, locale: string): string {
  return formatSigned(value, locale, PERCENT_FORMAT, "%");
}

function formatAmount(value: number, locale: string, fractionDigits: number): string {
  return formatSigned(value, locale, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });
}

export function GoldPricePerformanceSummary({
  performance,
  metal = "gold",
}: {
  performance: GoldPricePerformance;
  metal?: PerformanceMetal;
}) {
  const { t, locale } = useLanguage();
  const [unit, setUnit] = useState<PerformanceUnit>(metal === "gold" ? "damlung" : "troy_ounce");
  const [open, setOpen] = useState(readOpen);
  const title = t(
    metal === "gold"
      ? "goldPricePerformance"
      : metal === "silver" ? "silverPricePerformance" : "platinumPricePerformance",
  );
  const toggleOpen = () => {
    setOpen((current) => {
      try {
        window.localStorage.setItem(OPEN_KEY, current ? "0" : "1");
      } catch {
        // Ignore storage errors: the choice just is not remembered.
      }
      return !current;
    });
  };
  const selectableUnits: PerformanceUnit[] = metal === "gold"
    ? ["damlung", "chi", "hun"]
    : ["troy_ounce", "gram", "kilogram"];
  const fractionDigits = unit === "damlung" || unit === "troy_ounce"
    ? 2
    : unit === "chi" ? 3 : unit === "hun" || unit === "gram" ? 4 : 2;
  const performanceUnitLabel = (option: PerformanceUnit) => {
    if (option === "damlung" || option === "chi" || option === "hun") {
      return t(unitLabelKey(option));
    }
    if (option === "troy_ounce") return t(metal === "platinum" ? "platinumTroyOunce" : "silverTroyOunce");
    if (option === "gram") return t(metal === "platinum" ? "platinumGram" : "silverGram");
    return t(metal === "platinum" ? "platinumKilogram" : "silverKilogram");
  };
  const convertAmountForUnit = (amount: number) => {
    if (unit === "damlung" || unit === "chi" || unit === "hun") {
      return Number(pricePerUnit(String(amount), unit));
    }
    if (unit === "gram") return amount / 31.1034768;
    if (unit === "kilogram") return amount * (1000 / 31.1034768);
    return amount;
  };
  const availablePeriods = periods.filter(({ key }) => {
    const change = performance[key];
    if (!change || change.amount === null || change.percentage === null) return false;
    return Number.isFinite(Number(change.amount)) && Number.isFinite(Number(change.percentage));
  });

  if (availablePeriods.length === 0) return null;

  return (
    <Card
      aria-label={title}
      className="gold-performance-card"
      role="region"
    >
      <h2 className="gold-performance-h">
        <button
          aria-expanded={open}
          className="gold-performance-toggle"
          data-open={open ? "true" : "false"}
          onClick={toggleOpen}
          type="button"
        >
          <span className="gold-performance-heading">
            <ChartNoAxesCombined aria-hidden="true" size={18} />
            <span>{title}</span>
          </span>
          {!open && (
            <span className="gold-performance-glance">
              {/* Always the same three tiles. A period the server has no number for yet shows a dash. */}
              {compactKeys.map((key) => {
                const period = periods.find((item) => item.key === key)!;
                const available = availablePeriods.some((item) => item.key === key);
                const value = available ? Number(performance[key].percentage) : null;
                return (
                  <span
                    className="gold-performance-chip"
                    data-empty={available ? undefined : "true"}
                    key={key}
                    title={available ? undefined : t("performanceNotEnoughData")}
                  >
                    <small>{t(period.label)}</small>
                    <strong className={trendClass(value)}>{value === null ? "\u2014" : formatPercent(value, locale)}</strong>
                  </span>
                );
              })}
            </span>
          )}
          <ChevronDown aria-hidden="true" className="gold-performance-chevron" size={18} />
        </button>
      </h2>
      {open && (
        <>
      <div className="gold-performance-controls">
        <span>{t("performanceUnit")}</span>
        <div aria-label={t("performanceUnit")} className="gold-performance-units" role="group">
          {selectableUnits.map((option) => (
            <button
              aria-pressed={unit === option}
              key={option}
              onClick={() => setUnit(option)}
              type="button"
            >
              {performanceUnitLabel(option)}
            </button>
          ))}
        </div>
      </div>
      <table className="gold-performance-table">
        <thead>
          <tr>
            <th scope="col">{t("performanceChange")}</th>
            <th scope="col">{t("performanceAmount")}</th>
            <th scope="col">{t("performancePercent")}</th>
          </tr>
        </thead>
        <tbody>
          {availablePeriods.map(({ key, label }) => {
            const change = performance[key];
            const amount = change.amount === null ? null : Number(change.amount);
            const percentage = change.percentage === null
              ? null
              : Number(change.percentage);
            const validAmount = amount !== null && Number.isFinite(amount) ? amount : null;
            const validPercentage = percentage !== null && Number.isFinite(percentage)
              ? percentage
              : null;
            const amountForUnit = validAmount === null
              ? null
              : convertAmountForUnit(validAmount);

            return (
              <tr key={key}>
                <th scope="row">{t(label)}</th>
                <td className={cn(trendClass(amountForUnit))}>
                  {amountForUnit === null
                    ? "—"
                    : formatAmount(amountForUnit, locale, fractionDigits)}
                </td>
                <td className={cn(trendClass(validPercentage))}>
                  {validPercentage === null
                    ? "—"
                    : formatPercent(validPercentage, locale)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
        </>
      )}
    </Card>
  );
}
