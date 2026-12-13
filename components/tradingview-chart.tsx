"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import {
  computeBollinger,
  computeEMA,
  computeRSI,
  computeSMA,
  formatAxisTime,
  type OhlcCandle,
} from "@/components/live-chart-math";

export type ChartStyleMode = "candles" | "area" | "line";

export interface ChartIndicators {
  ema: boolean;
  sma: boolean;
  bollinger: boolean;
  rsi: boolean;
}

export interface CrosshairReadout {
  index: number;
  candle: OhlcCandle;
  ema: number | null;
  sma: number | null;
  rsi: number | null;
  change: number;
  changePercent: number;
}

interface TradingViewChartProps {
  candles: OhlcCandle[];
  livePrice: number | null;
  baseline: number | null;
  pinnedPrice: number | null;
  onPinPrice: (price: number | null) => void;
  chartStyle: ChartStyleMode;
  indicators: ChartIndicators;
  metal: "gold" | "silver" | "platinum";
  windowSeconds: number;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  formatPrice: (value: number) => string;
  locale: string;
  waitingText: string;
  onCrosshairChange?: (readout: CrosshairReadout | null) => void;
}

const BULL_COLOR = "#26A69A";
const BEAR_COLOR = "#EF5350";
const EMA_COLOR = "#38BDF8";
const SMA_COLOR = "#F59E0B";
const BB_COLOR = "#818CF8";
const PIN_COLOR = "#A78BFA";

function metalAccent(metal: "gold" | "silver" | "platinum"): string {
  if (metal === "silver") return "#CBD5E1";
  if (metal === "platinum") return "#38BDF8";
  return "#FBBF24";
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function TradingViewChart({
  candles,
  livePrice,
  baseline,
  pinnedPrice,
  onPinPrice,
  chartStyle,
  indicators,
  metal,
  windowSeconds,
  zoom,
  onZoomChange,
  formatPrice,
  locale,
  waitingText,
  onCrosshairChange,
}: TradingViewChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  // Watch container size & theme changes cleanly.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setThemeTick((n) => n + 1));
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  // Slice visible candles according to zoom (zoom 1 = all, zoom > 1 = zoomed in on newest candles).
  const visibleCandles = useMemo(() => {
    if (candles.length === 0) return [];
    const targetCount = Math.max(8, Math.round(candles.length / Math.max(1, zoom)));
    return candles.slice(-targetCount);
  }, [candles, zoom]);

  const closes = useMemo(() => visibleCandles.map((c) => c.close), [visibleCandles]);
  const ema9 = useMemo(() => computeEMA(closes, 9), [closes]);
  const sma20 = useMemo(() => computeSMA(closes, Math.min(20, Math.max(4, Math.floor(closes.length / 2)))), [closes]);
  const bollinger = useMemo(
    () => computeBollinger(closes, Math.min(20, Math.max(5, Math.floor(closes.length / 2))), 2),
    [closes],
  );
  const rsi14 = useMemo(() => computeRSI(closes, 14), [closes]);

  const axisWidth = size.width < 460 ? 78 : 88;
  const timeAxisHeight = 30;
  const rsiHeight = indicators.rsi ? Math.min(92, Math.max(68, Math.round(size.height * 0.22))) : 0;
  const plotLeft = 14;
  const plotTop = 16;
  const plotRight = Math.max(plotLeft + 40, size.width - axisWidth);
  const plotWidth = Math.max(1, plotRight - plotLeft);
  const mainBottom = Math.max(plotTop + 60, size.height - timeAxisHeight - rsiHeight - (indicators.rsi ? 10 : 0));
  const mainHeight = Math.max(1, mainBottom - plotTop);

  // Compute vertical domain covering visible candles, bands, baseline, pinned line, and live price.
  const priceDomain = useMemo(() => {
    const values: number[] = [];
    for (let i = 0; i < visibleCandles.length; i += 1) {
      values.push(visibleCandles[i].high, visibleCandles[i].low);
      if (indicators.bollinger) {
        const up = bollinger.upper[i];
        const lo = bollinger.lower[i];
        if (up !== null) values.push(up);
        if (lo !== null) values.push(lo);
      }
    }
    if (livePrice !== null && Number.isFinite(livePrice)) values.push(livePrice);
    if (pinnedPrice !== null && Number.isFinite(pinnedPrice)) values.push(pinnedPrice);
    if (baseline !== null && Number.isFinite(baseline) && values.length > 0) {
      const cMin = Math.min(...values);
      const cMax = Math.max(...values);
      const span = Math.max(cMax - cMin, Math.abs(cMax) * 0.002 || 1);
      if (Math.abs(baseline - (cMin + cMax) / 2) < span * 2.5) {
        values.push(baseline);
      }
    }
    if (values.length === 0) return { min: 0, max: 1 };
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const pad = Math.max((rawMax - rawMin) * 0.14, Math.abs(rawMax) * 0.0006 || 0.25);
    return { min: rawMin - pad, max: rawMax + pad };
  }, [baseline, bollinger.lower, bollinger.upper, indicators.bollinger, livePrice, pinnedPrice, visibleCandles]);

  const yToPrice = useCallback(
    (y: number) => {
      const ratio = 1 - (y - plotTop) / mainHeight;
      return priceDomain.min + ratio * (priceDomain.max - priceDomain.min);
    },
    [mainHeight, plotTop, priceDomain.max, priceDomain.min],
  );

  const activeIndex = useMemo(() => {
    if (visibleCandles.length === 0) return null;
    if (hoverPos) {
      const rel = (hoverPos.x - plotLeft) / plotWidth;
      const idx = Math.round(rel * Math.max(0, visibleCandles.length - 1));
      return Math.max(0, Math.min(visibleCandles.length - 1, idx));
    }
    if (focusedIndex !== null) {
      return Math.max(0, Math.min(visibleCandles.length - 1, focusedIndex));
    }
    return null;
  }, [focusedIndex, hoverPos, plotLeft, plotWidth, visibleCandles.length]);

  useEffect(() => {
    if (!onCrosshairChange) return;
    if (activeIndex === null || !visibleCandles[activeIndex]) {
      onCrosshairChange(null);
      return;
    }
    const candle = visibleCandles[activeIndex];
    const change = candle.close - candle.open;
    const changePercent = candle.open > 0 ? (change / candle.open) * 100 : 0;
    onCrosshairChange({
      index: activeIndex,
      candle,
      ema: ema9[activeIndex] ?? null,
      sma: sma20[activeIndex] ?? null,
      rsi: rsi14[activeIndex] ?? null,
      change,
      changePercent,
    });
  }, [activeIndex, ema9, onCrosshairChange, rsi14, sma20, visibleCandles]);

  // Draw crisp retina canvas frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width === 0 || size.height === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.dataset.theme === "light";
    const bg = isLight ? "#f8fafc" : "#060a13";
    const gridColor = isLight ? "rgba(15, 23, 42, 0.075)" : "rgba(148, 163, 184, 0.095)";
    const axisBorder = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(148, 163, 184, 0.18)";
    const axisText = isLight ? "#475569" : "#8b9cb5";
    const crosshairColor = isLight ? "rgba(15, 23, 42, 0.42)" : "rgba(226, 232, 240, 0.42)";
    const accent = metalAccent(metal);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size.width, size.height);

    const priceToY = (price: number) =>
      plotTop + (1 - (price - priceDomain.min) / Math.max(1e-9, priceDomain.max - priceDomain.min)) * mainHeight;

    const count = visibleCandles.length;
    const slotW = count > 1 ? plotWidth / count : plotWidth;
    const indexToX = (i: number) => (count === 1 ? plotLeft + plotWidth * 0.5 : plotLeft + (i + 0.5) * slotW);

    // 1. Horizontal price grid + Y-axis labels
    const yTicks = size.height < 320 ? 4 : 6;
    const axisFontSize = size.width < 460 ? 10 : 11;
    ctx.font = `600 ${axisFontSize}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    for (let i = 0; i <= yTicks; i += 1) {
      const ratio = i / yTicks;
      const y = plotTop + ratio * mainHeight;
      const val = priceDomain.max - ratio * (priceDomain.max - priceDomain.min);
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, y);
      ctx.lineTo(plotRight, y);
      ctx.stroke();

      ctx.fillStyle = axisText;
      ctx.textAlign = "left";
      ctx.fillText(formatPrice(val), plotRight + 8, y);
    }

    // 2. Vertical time grid + non-overlapping X-axis labels
    const maxLabels = Math.max(2, Math.min(6, Math.floor(plotWidth / 76)));
    const xTicks = Math.min(count, maxLabels);
    if (count > 0 && xTicks > 0) {
      let lastLabelRight = -Infinity;
      for (let t = 0; t < xTicks; t += 1) {
        const idx = xTicks === 1 ? 0 : Math.round((t / (xTicks - 1)) * (count - 1));
        const x = indexToX(idx);
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, plotTop);
        ctx.lineTo(x, size.height - timeAxisHeight);
        ctx.stroke();

        const label = formatAxisTime(visibleCandles[idx].t, windowSeconds, locale);
        const labelW = ctx.measureText(label).width;
        const align: CanvasTextAlign = t === 0 ? "left" : t === xTicks - 1 ? "right" : "center";
        const drawX = t === 0 ? Math.max(plotLeft, x) : t === xTicks - 1 ? Math.min(plotRight - 2, x) : x;
        const leftEdge = align === "left" ? drawX : align === "right" ? drawX - labelW : drawX - labelW / 2;
        if (leftEdge < lastLabelRight + 10) continue;

        ctx.fillStyle = axisText;
        ctx.textAlign = align;
        ctx.fillText(label, drawX, size.height - timeAxisHeight / 2);
        lastLabelRight = leftEdge + labelW;
      }
    }

    // Axis separator lines
    ctx.strokeStyle = axisBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotRight, 0);
    ctx.lineTo(plotRight, size.height - timeAxisHeight);
    ctx.moveTo(0, size.height - timeAxisHeight);
    ctx.lineTo(size.width, size.height - timeAxisHeight);
    ctx.stroke();

    if (count === 0) {
      ctx.fillStyle = axisText;
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(waitingText, plotLeft + plotWidth / 2, plotTop + mainHeight / 2);
      return;
    }

    // Clip to main price plot area
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotLeft, plotTop - 2, plotWidth, mainHeight + 4);
    ctx.clip();

    // 3. Yesterday / Session baseline ray
    if (baseline !== null && Number.isFinite(baseline)) {
      const by = priceToY(baseline);
      if (by >= plotTop && by <= mainBottom) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = isLight ? "rgba(100, 116, 139, 0.5)" : "rgba(148, 163, 184, 0.36)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plotLeft, by);
        ctx.lineTo(plotRight, by);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Bollinger Bands (if active)
    if (indicators.bollinger) {
      const upperPts: { x: number; y: number }[] = [];
      const lowerPts: { x: number; y: number }[] = [];
      for (let i = 0; i < count; i += 1) {
        const up = bollinger.upper[i];
        const lo = bollinger.lower[i];
        if (up !== null && lo !== null) {
          upperPts.push({ x: indexToX(i), y: priceToY(up) });
          lowerPts.push({ x: indexToX(i), y: priceToY(lo) });
        }
      }
      if (upperPts.length > 1) {
        ctx.fillStyle = isLight ? "rgba(99, 102, 241, 0.1)" : "rgba(129, 140, 248, 0.11)";
        ctx.beginPath();
        ctx.moveTo(upperPts[0].x, upperPts[0].y);
        for (let i = 1; i < upperPts.length; i += 1) ctx.lineTo(upperPts[i].x, upperPts[i].y);
        for (let i = lowerPts.length - 1; i >= 0; i -= 1) ctx.lineTo(lowerPts[i].x, lowerPts[i].y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "rgba(129, 140, 248, 0.65)";
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        upperPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.beginPath();
        lowerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
    }

    // 5. Primary Price Series (Candles / Area / Line)
    if (chartStyle === "candles") {
      const bodyWidth = Math.max(3, Math.min(18, slotW * 0.66));
      for (let i = 0; i < count; i += 1) {
        const c = visibleCandles[i];
        const x = indexToX(i);
        const yHigh = priceToY(c.high);
        const yLow = priceToY(c.low);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);
        const bullish = c.close >= c.open;
        const color = bullish ? BULL_COLOR : BEAR_COLOR;

        // Wick
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.2, Math.min(2, bodyWidth * 0.16));
        ctx.beginPath();
        ctx.moveTo(x, yHigh);
        ctx.lineTo(x, yLow);
        ctx.stroke();

        // Body (Bullish filled, Bearish hollow-outlined + subtle translucent fill per ui-ux-pro-max)
        const top = Math.min(yOpen, yClose);
        const bodyH = Math.max(2, Math.abs(yClose - yOpen));
        ctx.fillStyle = bullish ? color : "rgba(239, 83, 80, 0.24)";
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.35;
        drawRoundedRect(ctx, x - bodyWidth / 2, top, bodyWidth, bodyH, 1.5);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      const pts = visibleCandles.map((c, i) => ({ x: indexToX(i), y: priceToY(c.close) }));
      if (chartStyle === "area" && pts.length > 0) {
        const grad = ctx.createLinearGradient(0, plotTop, 0, mainBottom);
        grad.addColorStop(0, metal === "platinum" ? "rgba(56, 189, 248, 0.34)" : metal === "silver" ? "rgba(203, 213, 225, 0.3)" : "rgba(251, 191, 36, 0.34)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, mainBottom);
        pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(pts[pts.length - 1].x, mainBottom);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.1;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      // Live glowing head dot
      const head = pts[pts.length - 1];
      if (head) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isLight ? "#ffffff" : "#060a13";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 6. EMA 9 & SMA 20 overlays
    const drawOverlay = (series: (number | null)[], color: string, dashed: boolean) => {
      ctx.save();
      if (dashed) ctx.setLineDash([5, 3]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < count; i += 1) {
        const val = series[i];
        if (val === null) continue;
        const x = indexToX(i);
        const y = priceToY(val);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    if (indicators.ema) drawOverlay(ema9, EMA_COLOR, true);
    if (indicators.sma) drawOverlay(sma20, SMA_COLOR, false);

    // 7. Pinned horizontal price target line
    if (pinnedPrice !== null && Number.isFinite(pinnedPrice)) {
      const py = priceToY(pinnedPrice);
      if (py >= plotTop && py <= mainBottom) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = PIN_COLOR;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(plotLeft, py);
        ctx.lineTo(plotRight, py);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Live spot price ray
    const effectiveLive = livePrice ?? visibleCandles[count - 1].close;
    const liveY = Math.max(plotTop + 10, Math.min(mainBottom - 10, priceToY(effectiveLive)));
    const lastCandle = visibleCandles[count - 1];
    const liveColor = lastCandle.close >= lastCandle.open ? BULL_COLOR : BEAR_COLOR;
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = liveColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(plotLeft, liveY);
    ctx.lineTo(plotRight, liveY);
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // End main plot clip

    // 9. Pinned Price Tag on Right Axis
    const pillMarginX = 4;
    const pillWidth = Math.max(40, axisWidth - pillMarginX * 2);
    const pillFontSize = size.width < 460 ? 10 : 10.5;
    if (pinnedPrice !== null && Number.isFinite(pinnedPrice)) {
      const py = Math.max(plotTop + 10, Math.min(mainBottom - 10, priceToY(pinnedPrice)));
      drawRoundedRect(ctx, plotRight + pillMarginX, py - 10, pillWidth, 20, 5);
      ctx.fillStyle = PIN_COLOR;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${pillFontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(formatPrice(pinnedPrice), plotRight + pillMarginX + pillWidth / 2, py + 0.5);
    }

    // 10. Live Price Tag on Right Axis
    drawRoundedRect(ctx, plotRight + pillMarginX, liveY - 11, pillWidth, 22, 6);
    ctx.fillStyle = liveColor;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${pillFontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(formatPrice(effectiveLive), plotRight + pillMarginX + pillWidth / 2, liveY + 0.5);

    // 11. RSI(14) Sub-Pane (if active)
    if (indicators.rsi && rsiHeight > 0) {
      const rsiTop = mainBottom + 8;
      const rsiBottom = rsiTop + rsiHeight;
      const rsiToY = (val: number) => rsiTop + (1 - val / 100) * rsiHeight;

      ctx.strokeStyle = axisBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, rsiTop);
      ctx.lineTo(size.width, rsiTop);
      ctx.stroke();

      // 30..70 neutral band tint
      ctx.fillStyle = isLight ? "rgba(129, 140, 248, 0.08)" : "rgba(129, 140, 248, 0.09)";
      ctx.fillRect(plotLeft, rsiToY(70), plotWidth, rsiToY(30) - rsiToY(70));

      [70, 50, 30].forEach((lvl) => {
        const y = rsiToY(lvl);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = gridColor;
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(plotRight, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = axisText;
        ctx.font = "600 10px Inter, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(String(lvl), plotRight + 8, y);
      });

      ctx.strokeStyle = "#A78BFA";
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < count; i += 1) {
        const val = rsi14[i];
        if (val === null) continue;
        const x = indexToX(i);
        const y = rsiToY(val);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // RSI badge label inside pane
      const latestRsi = rsi14[count - 1];
      ctx.fillStyle = "#A78BFA";
      ctx.font = "700 10px Inter, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(
        `RSI(14) ${latestRsi === null ? "—" : latestRsi.toFixed(1)}`,
        plotLeft + 6,
        rsiTop + 12,
      );
    }

    // 12. Interactive Crosshair (Pointer or Keyboard focus)
    if (activeIndex !== null && visibleCandles[activeIndex]) {
      const cx = indexToX(activeIndex);
      const cy = hoverPos
        ? Math.max(plotTop, Math.min(mainBottom, hoverPos.y))
        : priceToY(visibleCandles[activeIndex].close);
      const cPrice = hoverPos ? yToPrice(cy) : visibleCandles[activeIndex].close;

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = crosshairColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, plotTop);
      ctx.lineTo(cx, size.height - timeAxisHeight);
      ctx.moveTo(plotLeft, cy);
      ctx.lineTo(plotRight, cy);
      ctx.stroke();
      ctx.restore();

      // Crosshair Y-axis price pill
      drawRoundedRect(ctx, plotRight + pillMarginX, cy - 10, pillWidth, 20, 5);
      ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
      ctx.fill();
      ctx.fillStyle = isLight ? "#ffffff" : "#0f172a";
      ctx.font = `700 ${pillFontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(formatPrice(cPrice), plotRight + pillMarginX + pillWidth / 2, cy + 0.5);

      // Crosshair X-axis time pill
      const timeLabel = formatAxisTime(visibleCandles[activeIndex].t, windowSeconds, locale);
      const pillW = Math.max(62, ctx.measureText(timeLabel).width + 16);
      const pillX = Math.max(plotLeft, Math.min(plotRight - pillW, cx - pillW / 2));
      drawRoundedRect(ctx, pillX, size.height - timeAxisHeight + 5, pillW, 20, 5);
      ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
      ctx.fill();
      ctx.fillStyle = isLight ? "#ffffff" : "#0f172a";
      ctx.textAlign = "center";
      ctx.fillText(timeLabel, pillX + pillW / 2, size.height - timeAxisHeight + 15.5);
    }
  }, [
    activeIndex,
    axisWidth,
    baseline,
    bollinger,
    chartStyle,
    ema9,
    formatPrice,
    hoverPos,
    indicators.bollinger,
    indicators.ema,
    indicators.rsi,
    indicators.sma,
    livePrice,
    locale,
    mainBottom,
    mainHeight,
    metal,
    pinnedPrice,
    plotLeft,
    plotRight,
    plotTop,
    plotWidth,
    priceDomain,
    rsi14,
    rsiHeight,
    size.height,
    size.width,
    sma20,
    themeTick,
    timeAxisHeight,
    visibleCandles,
    waitingText,
    windowSeconds,
    yToPrice,
  ]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < plotLeft || x > plotRight) {
      setHoverPos(null);
      return;
    }
    setFocusedIndex(null);
    setHoverPos({ x, y });
  };

  const handleDoubleClick = () => {
    if (hoverPos && hoverPos.y >= plotTop && hoverPos.y <= mainBottom) {
      onPinPrice(Math.round(yToPrice(hoverPos.y) * 100) / 100);
    }
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && Math.abs(event.deltaY) < 4) return;
    const factor = event.deltaY < 0 ? 1.18 : 1 / 1.18;
    const next = Math.max(1, Math.min(6, Math.round(zoom * factor * 100) / 100));
    if (next !== zoom) onZoomChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (visibleCandles.length === 0) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setHoverPos(null);
      setFocusedIndex((prev) => (prev === null ? visibleCandles.length - 1 : Math.max(0, prev - 1)));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setHoverPos(null);
      setFocusedIndex((prev) => (prev === null ? visibleCandles.length - 1 : Math.min(visibleCandles.length - 1, prev + 1)));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      onZoomChange(Math.min(6, Math.round(zoom * 1.25 * 100) / 100));
    } else if (event.key === "-") {
      event.preventDefault();
      onZoomChange(Math.max(1, Math.round((zoom / 1.25) * 100) / 100));
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      onZoomChange(1);
      setFocusedIndex(null);
      setHoverPos(null);
    }
  };

  return (
    <div
      aria-label="Interactive TradingView price chart. Use Left and Right arrows to inspect candles, plus and minus to zoom, R to reset, or double-click to pin a target price line."
      className="tv-canvas-wrap"
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onPointerLeave={() => setHoverPos(null)}
      onPointerMove={handlePointerMove}
      onWheel={handleWheel}
      ref={wrapRef}
      role="img"
      tabIndex={0}
    >
      <canvas className="tv-canvas" ref={canvasRef} />
    </div>
  );
}
