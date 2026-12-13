export interface TickPoint {
  t: number;
  p: number;
}

export interface OhlcCandle {
  t: number;
  open: number;
  high: number;
  low: number;
  close: number;
  ticks: number;
}

export type TimeframeId = "1m" | "2m" | "4m" | "15m" | "1h" | "4h" | "24h";

export interface TimeframeSpec {
  id: TimeframeId;
  label: string;
  windowSeconds: number;
  bucketSeconds: number;
}

export const LIVE_TIMEFRAMES: readonly TimeframeSpec[] = [
  { id: "1m", label: "1m", windowSeconds: 60, bucketSeconds: 2 },
  { id: "2m", label: "2m", windowSeconds: 120, bucketSeconds: 5 },
  { id: "4m", label: "4m", windowSeconds: 240, bucketSeconds: 10 },
  { id: "15m", label: "15m", windowSeconds: 900, bucketSeconds: 30 },
  { id: "1h", label: "1h", windowSeconds: 3_600, bucketSeconds: 120 },
  { id: "4h", label: "4h", windowSeconds: 14_400, bucketSeconds: 600 },
  { id: "24h", label: "24h", windowSeconds: 86_400, bucketSeconds: 1_800 },
] as const;

export function getTimeframeSpec(id: TimeframeId): TimeframeSpec {
  return LIVE_TIMEFRAMES.find((tf) => tf.id === id) ?? LIVE_TIMEFRAMES[1];
}

/**
 * Aggregates raw price ticks into chronological OHLC candles.
 * Bridges adjacent opens smoothly when ticks are sparse so candles stay visually cohesive.
 */
export function buildOhlcCandles(points: TickPoint[], bucketSeconds: number): OhlcCandle[] {
  if (points.length === 0) return [];
  const bucketMs = Math.max(1, bucketSeconds) * 1000;
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const candles: OhlcCandle[] = [];

  for (const pt of sorted) {
    if (!Number.isFinite(pt.p) || !Number.isFinite(pt.t)) continue;
    const bucketStart = Math.floor(pt.t / bucketMs) * bucketMs;
    const last = candles[candles.length - 1];
    if (last && last.t === bucketStart) {
      last.high = Math.max(last.high, pt.p);
      last.low = Math.min(last.low, pt.p);
      last.close = pt.p;
      last.ticks += 1;
    } else {
      const open = last ? last.close : pt.p;
      candles.push({
        t: bucketStart,
        open,
        high: Math.max(open, pt.p),
        low: Math.min(open, pt.p),
        close: pt.p,
        ticks: 1,
      });
    }
  }

  return candles;
}

export function computeSMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length === 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

export function computeEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length === 0) return out;
  const k = 2 / (period + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < values.length; i += 1) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export interface BollingerSeries {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
}

export function computeBollinger(values: number[], period = 20, multiplier = 2): BollingerSeries {
  const middle = computeSMA(values, period);
  const upper: (number | null)[] = new Array(values.length).fill(null);
  const lower: (number | null)[] = new Array(values.length).fill(null);

  for (let i = period - 1; i < values.length; i += 1) {
    const avg = middle[i];
    if (avg === null) continue;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const diff = values[j] - avg;
      variance += diff * diff;
    }
    const std = Math.sqrt(variance / period);
    upper[i] = avg + multiplier * std;
    lower[i] = avg - multiplier * std;
  }

  return { upper, middle, lower };
}

export function computeRSI(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= 1) return out;
  const effectivePeriod = Math.min(period, Math.max(2, values.length - 1));
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= effectivePeriod; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta >= 0) gains += delta;
    else losses -= delta;
  }

  let avgGain = gains / effectivePeriod;
  let avgLoss = losses / effectivePeriod;
  out[effectivePeriod] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = effectivePeriod + 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (effectivePeriod - 1) + gain) / effectivePeriod;
    avgLoss = (avgLoss * (effectivePeriod - 1) + loss) / effectivePeriod;
    out[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return out;
}

export interface TechnicalSentiment {
  label: "Strong Buy" | "Buy" | "Neutral" | "Sell" | "Strong Sell";
  tone: "up" | "down" | "flat";
  score: number; // 0..100 (50 = neutral)
  rsiValue: number | null;
  emaSignal: "bullish" | "bearish" | "neutral";
}

export function computeTechnicalSentiment(
  candles: OhlcCandle[],
  ema: (number | null)[],
  sma: (number | null)[],
  rsi: (number | null)[],
): TechnicalSentiment {
  if (candles.length < 2) {
    return { label: "Neutral", tone: "flat", score: 50, rsiValue: null, emaSignal: "neutral" };
  }
  const lastIdx = candles.length - 1;
  const lastClose = candles[lastIdx].close;
  const firstOpen = candles[0].open;
  const lastEma = ema[lastIdx];
  const lastSma = sma[lastIdx];
  const lastRsi = rsi[lastIdx];

  let score = 50;
  let emaSignal: "bullish" | "bearish" | "neutral" = "neutral";

  if (lastEma !== null) {
    if (lastClose > lastEma) {
      score += 14;
      emaSignal = "bullish";
    } else if (lastClose < lastEma) {
      score -= 14;
      emaSignal = "bearish";
    }
  }
  if (lastSma !== null && lastEma !== null) {
    if (lastEma > lastSma) score += 12;
    else if (lastEma < lastSma) score -= 12;
  }
  if (lastRsi !== null) {
    if (lastRsi >= 62) score += 12;
    else if (lastRsi >= 53) score += 6;
    else if (lastRsi <= 38) score -= 12;
    else if (lastRsi <= 47) score -= 6;
  }
  if (lastClose > firstOpen) score += 10;
  else if (lastClose < firstOpen) score -= 10;

  score = Math.max(5, Math.min(95, Math.round(score)));

  if (score >= 72) return { label: "Strong Buy", tone: "up", score, rsiValue: lastRsi, emaSignal };
  if (score >= 57) return { label: "Buy", tone: "up", score, rsiValue: lastRsi, emaSignal };
  if (score <= 28) return { label: "Strong Sell", tone: "down", score, rsiValue: lastRsi, emaSignal };
  if (score <= 43) return { label: "Sell", tone: "down", score, rsiValue: lastRsi, emaSignal };
  return { label: "Neutral", tone: "flat", score, rsiValue: lastRsi, emaSignal };
}

export function formatAxisTime(timestamp: number, windowSeconds: number, locale: string): string {
  const date = new Date(timestamp);
  if (windowSeconds >= 900) {
    return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}
