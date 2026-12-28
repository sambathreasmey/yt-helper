import { fetchWithTimeout } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/api-config";

export const CSX_DIRECT_API_URL =
  "https://api.csx.com.kh/home/api/v1/website/home/main-and-growth-board-stocks-trades?lang=en";

export const CSX_WEBSOCKET_URL =
  "wss://api.csx.com.kh/tradingview/raw_websockets?webSocketToken=AacCeEsStOk3n1";

export type CsxBoardId = "main" | "growth";
export type CsxDirection = "up" | "down" | "equal";

export interface CsxRawTrade {
  issueName: string;
  currentPrice: string | number | null;
  percentChange: string | number | null;
  change: number | string | null;
  changeUpDown: string | null;
  value?: number | string | null;
  volume?: number | string | null;
  date?: string | null;
  boardId?: string | null;
  icode?: string | null;
}

export interface CsxApiPayload {
  timestamp?: string | null;
  status?: number;
  data?: {
    mainBoardStockTrades?: CsxRawTrade[] | null;
    growthBoardStockTrades?: CsxRawTrade[] | null;
  } | null;
}

export interface CsxStockItem {
  symbol: string;
  companyName: string;
  sector: string;
  board: CsxBoardId;
  icode: string;
  price: number;
  priceFormatted: string;
  signedChange: number;
  absChange: number;
  signedPercent: number;
  absPercent: number;
  direction: CsxDirection;
  previousClose: number;
  volume: number | null;
  value: number | null;
  orderIndex: number;
}

export interface CsxMarketSnapshot {
  timestamp: string | null;
  fetchedAt: number;
  source: "direct" | "proxy";
  mainBoard: CsxStockItem[];
  growthBoard: CsxStockItem[];
  allStocks: CsxStockItem[];
}

interface CsxCompanyMeta {
  name: string;
  sector: string;
}

const CSX_COMPANY_META: Record<string, CsxCompanyMeta> = {
  PWSA: { name: "Phnom Penh Water Supply Authority", sector: "Utilities" },
  GTI: { name: "Grand Twins International (Cambodia)", sector: "Apparel & Manufacturing" },
  PPAP: { name: "Phnom Penh Autonomous Port", sector: "Marine & Logistics" },
  PPSP: { name: "Royal Group Phnom Penh SEZ", sector: "Industrial Estate" },
  PAS: { name: "Sihanoukville Autonomous Port", sector: "Marine & Logistics" },
  ABC: { name: "ACLEDA Bank Plc.", sector: "Banking & Finance" },
  PEPC: { name: "PESTECH (Cambodia) Plc.", sector: "Power & Infrastructure" },
  MJQE: { name: "Mengly J. Quach Education Plc.", sector: "Education" },
  CGSM: { name: "CAMGSM Plc. (Cellcard)", sector: "Telecommunications" },
  BVS: { name: "B.V.S. Plc.", sector: "Services" },
  DBDE: { name: "DBD Engineering Plc.", sector: "Engineering & Construction" },
  JSL: { name: "JS Land Plc.", sector: "Real Estate" },
  PCG: { name: "Picasso City Garden Development", sector: "Real Estate" },
};

function parseNumeric(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string") return 0;
  const cleaned = value.replace(/,/g, "").trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseOptionalNumeric(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = parseNumeric(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeDirection(raw: string | null | undefined, change: number): CsxDirection {
  const lowered = (raw ?? "").trim().toLowerCase();
  if (lowered === "up" || lowered === "gain" || lowered === "positive") return "up";
  if (lowered === "down" || lowered === "loss" || lowered === "negative") return "down";
  if (lowered === "equal" || lowered === "flat" || lowered === "unchanged") return "equal";
  if (change > 0) return "up";
  if (change < 0) return "down";
  return "equal";
}

function normalizeTrade(raw: CsxRawTrade, board: CsxBoardId, orderIndex: number): CsxStockItem {
  const symbol = (raw.issueName || "").trim().toUpperCase();
  const meta = CSX_COMPANY_META[symbol];
  const price = parseNumeric(raw.currentPrice);
  const absChange = Math.abs(parseNumeric(raw.change));
  const absPercent = Math.abs(parseNumeric(raw.percentChange));
  const direction = normalizeDirection(raw.changeUpDown, parseNumeric(raw.change));
  const sign = direction === "up" ? 1 : direction === "down" ? -1 : 0;
  const signedChange = sign * absChange;
  const signedPercent = sign * absPercent;
  const previousClose = Math.max(0, price - signedChange);

  return {
    symbol,
    companyName: meta?.name ?? `${symbol} Plc.`,
    sector: meta?.sector ?? (board === "growth" ? "Growth Board Equity" : "Main Board Equity"),
    board: raw.boardId === "growth" ? "growth" : board,
    icode: (raw.icode ?? "").trim(),
    price,
    priceFormatted: price.toLocaleString("en-US"),
    signedChange,
    absChange,
    signedPercent,
    absPercent,
    direction,
    previousClose,
    volume: parseOptionalNumeric(raw.volume),
    value: parseOptionalNumeric(raw.value),
    orderIndex,
  };
}

function parseSnapshot(payload: CsxApiPayload, source: "direct" | "proxy"): CsxMarketSnapshot {
  const mainRaw = payload.data?.mainBoardStockTrades ?? [];
  const growthRaw = payload.data?.growthBoardStockTrades ?? [];

  if (mainRaw.length === 0 && growthRaw.length === 0) {
    throw new Error("CSX feed returned no stock listings.");
  }

  const mainBoard = mainRaw.map((item, idx) => normalizeTrade(item, "main", idx));
  const growthBoard = growthRaw.map((item, idx) => normalizeTrade(item, "growth", mainBoard.length + idx));

  return {
    timestamp: payload.timestamp ?? null,
    fetchedAt: Date.now(),
    source,
    mainBoard,
    growthBoard,
    allStocks: [...mainBoard, ...growthBoard],
  };
}

/**
 * Fetches live CSX Main & Growth Board stock prices directly from CSX first,
 * falling back cleanly to the stateless Flask pass-through endpoint if CORS blocks direct fetch.
 */
export async function fetchCsxStockSnapshot(signal?: AbortSignal): Promise<CsxMarketSnapshot> {
  let directError: unknown = null;

  // 1. Try direct browser fetch to CSX API first (no middleman needed when CORS allows).
  try {
    const directRes = await fetchWithTimeout(
      CSX_DIRECT_API_URL,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal,
      },
      7_500,
    );
    if (directRes.ok) {
      const json = (await directRes.json()) as CsxApiPayload;
      return parseSnapshot(json, "direct");
    }
    directError = new Error(`CSX direct feed returned HTTP ${directRes.status}`);
  } catch (err) {
    if (signal?.aborted) throw err;
    directError = err;
  }

  // 2. Fallback to stateless backend pass-through (zero DB storage).
  const proxyRes = await fetchWithTimeout(
    `${API_BASE_URL}/api/csx/live-stock-price?lang=en`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    },
    12_000,
  );

  if (!proxyRes.ok) {
    const errJson = (await proxyRes.json().catch(() => null)) as { message?: string } | null;
    const detail = errJson?.message || (directError instanceof Error ? directError.message : "CSX feed unavailable");
    throw new Error(detail);
  }

  const proxyJson = (await proxyRes.json()) as CsxApiPayload;
  return parseSnapshot(proxyJson, "proxy");
}

export interface CsxTickUpdate {
  symbol: string;
  price: number;
  volume?: number;
  timestamp: number;
}

/**
 * Parses incoming CSX TradingView WebSocket frames.
 * Supports CryptoCompare-style tilde-delimited strings (`0~CSX~PWSA~KHR~...~PRICE~...`)
 * as well as JSON payloads (`{ symbol, price }` / `{ issueName, currentPrice }`).
 */
export function parseCsxWsMessage(raw: string): CsxTickUpdate | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const sym = String(parsed.symbol ?? parsed.issueName ?? parsed.ticker ?? "").trim().toUpperCase();
      const price = parseNumeric((parsed.price ?? parsed.currentPrice ?? parsed.last ?? parsed.p) as string | number);
      if (sym && price > 0) {
        return {
          symbol: sym,
          price,
          volume: parseOptionalNumeric((parsed.volume ?? parsed.v) as string | number) ?? undefined,
          timestamp: Date.now(),
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  // Tilde format used by CSX TradingView raw_websockets: e.g. `0~CSX~PWSA~KHR~<flag>~<ts>~<vol>~<price>`
  if (trimmed.includes("~CSX~")) {
    const parts = trimmed.split("~");
    const symbol = (parts[2] ?? "").trim().toUpperCase();
    if (!symbol) return null;
    // Price is typically parts[8] or parts[7] or the last positive integer/float in KHR (>= 100)
    const candidates = [parts[8], parts[7], parts[5], parts[4]].map((v) => parseNumeric(v));
    const price = candidates.find((n) => n >= 100 && n < 10_000_000);
    if (!price) return null;
    return {
      symbol,
      price,
      timestamp: Date.now(),
    };
  }

  return null;
}

export interface CsxSessionStatus {
  isOpen: boolean;
  label: string;
  detail: string;
  ictTime: string;
  ictDate: string;
}

/**
 * Computes current Cambodia Securities Exchange trading session status (Mon–Fri, 08:00–15:00 ICT).
 */
export function getCsxMarketSession(now = new Date()): CsxSessionStatus {
  const ictParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Phnom_Penh",
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const getPart = (type: string) => ictParts.find((p) => p.type === type)?.value ?? "";
  const weekday = getPart("weekday");
  const hour = Number(getPart("hour")) || 0;
  const minute = Number(getPart("minute")) || 0;
  const second = getPart("second") || "00";
  const month = getPart("month");
  const day = getPart("day");
  const year = getPart("year");

  const isWeekday = !["Sat", "Sun"].includes(weekday);
  const minutesOfDay = hour * 60 + minute;
  const isOpen = isWeekday && minutesOfDay >= 8 * 60 && minutesOfDay < 15 * 60;

  return {
    isOpen,
    label: isOpen ? "Market Open" : "Market Closed",
    detail: isOpen ? "Trading Session · 08:00–15:00 ICT" : "CSX Hours · Mon–Fri 08:00–15:00 ICT",
    ictTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${second} ICT`,
    ictDate: `${weekday}, ${day} ${month} ${year}`,
  };
}
