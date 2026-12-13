import { API_BASE_URL } from "@/lib/api-config";
import { fetchWithTimeout } from "@/lib/api-client";

export type GoldUnit = "damlung" | "chi" | "hun";
export type SilverUnit = "troy_ounce" | "gram" | "kilogram";
export type PlatinumUnit = "troy_ounce" | "gram" | "kilogram";
export type GoldDirection = "ABOVE" | "BELOW";

export type GoldPrice = {
  price_per_damlung: string;
  source: string;
  updated_on: string;
  /** Yesterday's price per damlung. Optional: older backends do not send it yet. */
  previous_price_per_damlung?: string | null;
  /** Date (YYYY-MM-DD) that previous_price_per_damlung belongs to. */
  previous_price_on?: string | null;
};

export type GoldPriceHistoryPoint = {
  price_per_damlung: string;
  created_on: string;
};

export type GoldPricePerformancePeriod =
  | "today"
  | "yesterday"
  | "7_days"
  | "30_days"
  | "6_months"
  | "1_year"
  | "5_years";

export type GoldPricePerformance = Record<
  GoldPricePerformancePeriod,
  { amount: string | null; percentage: string | null }
>;

export type GoldHolding = {
  id: number;
  unit: GoldUnit;
  quantity: string;
  remaining_quantity: string;
  remaining_hun: string;
  unit_price_per_damlung: string;
  total_cost: string;
  cost_basis: string;
  market_value: string | null;
  realized_profit_loss: string;
  unrealized_profit_loss: string | null;
  profit_loss: string | null;
  can_edit: boolean;
  note: string;
  created_on: string;
};

export type GoldTransaction = {
  id: string;
  record_id: number;
  type: "BUY" | "SELL";
  unit: GoldUnit;
  quantity: string;
  unit_price_per_damlung: string;
  total: string;
  profit_loss: string | null;
  note: string;
  created_on: string;
};

export type GoldOverview = {
  current_price: GoldPrice | null;
  price_performance?: GoldPricePerformance;
  summary: {
    quantity_hun: string;
    cost_basis: string;
    market_value: string | null;
    realized_profit_loss: string;
    unrealized_profit_loss: string | null;
    total_profit_loss: string | null;
    total_purchase_cost: string;
  };
  holdings: GoldHolding[];
  transactions: GoldTransaction[];
};

export type SilverPrice = {
  price_per_troy_ounce: string;
  source: string;
  updated_on: string;
};

export type SilverHolding = {
  id: number;
  unit: SilverUnit;
  quantity: string;
  remaining_quantity: string;
  quantity_grams: string;
  remaining_grams: string;
  unit_price: string;
  total_cost: string;
  cost_basis: string;
  market_value: string | null;
  realized_profit_loss: string;
  unrealized_profit_loss: string | null;
  profit_loss: string | null;
  can_edit: boolean;
  note: string;
  created_on: string;
};

export type SilverTransaction = {
  id: string;
  record_id: number;
  type: "BUY" | "SELL";
  unit: SilverUnit;
  quantity: string;
  unit_price: string;
  total: string;
  profit_loss: string | null;
  note: string;
  created_on: string;
};

export type SilverOverview = {
  current_price: SilverPrice | null;
  price_performance?: GoldPricePerformance;
  summary: {
    quantity_grams: string;
    cost_basis: string;
    market_value: string | null;
    realized_profit_loss: string;
    unrealized_profit_loss: string | null;
    total_profit_loss: string | null;
    total_purchase_cost: string;
  };
  holdings: SilverHolding[];
  transactions: SilverTransaction[];
};

export type SilverPriceAlert = {
  id: number;
  target_price_per_troy_ounce: string;
  direction: GoldDirection;
  created_on: string;
  triggered_on: string | null;
};

export type SilverTradeInput = {
  unit: SilverUnit;
  quantity: string;
  unit_price: string;
  note: string;
};

export type PlatinumPrice = SilverPrice;
export type PlatinumHolding = Omit<SilverHolding, "unit"> & { unit: PlatinumUnit };
export type PlatinumTransaction = Omit<SilverTransaction, "unit"> & { unit: PlatinumUnit };
export type PlatinumOverview = Omit<SilverOverview, "current_price" | "holdings" | "transactions"> & {
  current_price: PlatinumPrice | null;
  holdings: PlatinumHolding[];
  transactions: PlatinumTransaction[];
};
export type PlatinumPriceAlert = SilverPriceAlert;
export type PlatinumTradeInput = Omit<SilverTradeInput, "unit"> & { unit: PlatinumUnit };

export type GoldPriceAlert = {
  id: number;
  target_price_per_damlung: string;
  direction: GoldDirection;
  created_on: string;
  triggered_on: string | null;
};

export type GoldNewsItem = {
  id: string;
  title: string;
  url: string;
  domain: string;
  language: string;
  seen_at: string | null;
};

export type GoldNewsResponse = {
  status: "ok" | "stale" | "empty";
  stale: boolean;
  fetched_at: string;
  attribution: {
    provider: string;
    url: string;
  };
  items: GoldNewsItem[];
};

export type GoldTradeInput = {
  unit: GoldUnit;
  quantity: string;
  unit_price: string;
  note: string;
};

type ApiEnvelope<T> = {
  data?: T | null;
  message?: string;
};

async function request<T>(
  initData: string,
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
  basePath = "/api/gold",
): Promise<T> {
  if (!initData) throw new Error("Telegram session is not ready");

  let response: Response;
  try {
    response = await fetchWithTimeout(`${API_BASE_URL}${basePath}${path}`, {
      method: options.method || "GET",
      headers: {
        "X-Telegram-Init-Data": initData,
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The trading service request timed out");
    }
    throw new Error("Could not connect to the gold trading service");
  }

  let result: ApiEnvelope<T>;
  try {
    result = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new Error("The gold trading service returned an invalid response");
  }
  if (!response.ok) {
    throw new Error(
      typeof result.message === "string"
        ? result.message
        : `Request failed (${response.status})`,
    );
  }
  if (result.data === undefined) {
    throw new Error("The gold trading service response is missing data");
  }
  return result.data as T;
}

export const getGoldOverview = (
  initData: string,
  sortBy = "profit_loss",
  order = "desc",
): Promise<GoldOverview> => {
  const params = new URLSearchParams({ sort_by: sortBy, order });
  return request(initData, `/overview?${params.toString()}`);
};

export const getSilverOverview = (
  initData: string,
  sortBy = "profit_loss",
  order = "desc",
): Promise<SilverOverview> => {
  const params = new URLSearchParams({ sort_by: sortBy, order });
  return request(initData, `/overview?${params.toString()}`, {}, "/api/silver");
};

export const getSilverAlerts = (initData: string): Promise<SilverPriceAlert[]> =>
  request(initData, "/alerts", {}, "/api/silver");

export const createSilverPurchase = (
  initData: string,
  input: SilverTradeInput,
): Promise<{ id: number; telegram_alert_sent: boolean }> =>
  request(initData, "/purchases", { method: "POST", body: input }, "/api/silver");

export const updateSilverPurchase = (
  initData: string,
  id: number,
  input: SilverTradeInput,
): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}`, { method: "PUT", body: input }, "/api/silver");

export const deleteSilverPurchase = (
  initData: string,
  id: number,
): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}`, { method: "DELETE" }, "/api/silver");

export const createSilverSale = (
  initData: string,
  input: SilverTradeInput,
): Promise<{ id: number; realized_profit_loss: string; telegram_alert_sent: boolean }> =>
  request(initData, "/sales", { method: "POST", body: input }, "/api/silver");

export const createSilverPriceAlert = (
  initData: string,
  targetPricePerTroyOunce: string,
  direction: GoldDirection,
): Promise<{ id: number }> =>
  request(initData, "/alerts", {
    method: "POST",
    body: { target_price_per_troy_ounce: targetPricePerTroyOunce, direction },
  }, "/api/silver");

export const deleteSilverPriceAlert = (
  initData: string,
  id: number,
): Promise<{ id: number }> =>
  request(initData, `/alerts/${id}`, { method: "DELETE" }, "/api/silver");

export const getPlatinumOverview = (
  initData: string,
  sortBy = "profit_loss",
  order = "desc",
): Promise<PlatinumOverview> => {
  const params = new URLSearchParams({ sort_by: sortBy, order });
  return request(initData, `/overview?${params.toString()}`, {}, "/api/platinum");
};

export const getPlatinumAlerts = (initData: string): Promise<PlatinumPriceAlert[]> =>
  request(initData, "/alerts", {}, "/api/platinum");

export const createPlatinumPurchase = (
  initData: string,
  input: PlatinumTradeInput,
): Promise<{ id: number; telegram_alert_sent: boolean }> =>
  request(initData, "/purchases", { method: "POST", body: input }, "/api/platinum");

export const deletePlatinumPurchase = (initData: string, id: number): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}`, { method: "DELETE" }, "/api/platinum");

export const createPlatinumSale = (
  initData: string,
  input: PlatinumTradeInput,
): Promise<{ id: number; realized_profit_loss: string; telegram_alert_sent: boolean }> =>
  request(initData, "/sales", { method: "POST", body: input }, "/api/platinum");

export const createPlatinumPriceAlert = (
  initData: string,
  targetPricePerTroyOunce: string,
  direction: GoldDirection,
): Promise<{ id: number }> =>
  request(initData, "/alerts", {
    method: "POST",
    body: { target_price_per_troy_ounce: targetPricePerTroyOunce, direction },
  }, "/api/platinum");

export const deletePlatinumPriceAlert = (initData: string, id: number): Promise<{ id: number }> =>
  request(initData, `/alerts/${id}`, { method: "DELETE" }, "/api/platinum");

export const getGoldPriceHistory = (initData: string): Promise<GoldPriceHistoryPoint[]> =>
  request(initData, "/price/history");

export const getGoldAlerts = (initData: string): Promise<GoldPriceAlert[]> =>
  request(initData, "/alerts");

export const getGoldNews = (initData: string): Promise<GoldNewsResponse> =>
  request(initData, "/news");

export const createGoldPurchase = (
  initData: string,
  input: GoldTradeInput,
): Promise<{ id: number; telegram_alert_sent: boolean }> =>
  request(initData, "/purchases", { method: "POST", body: input });

export const updateGoldPurchase = (
  initData: string,
  id: number,
  input: GoldTradeInput,
): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}`, { method: "PUT", body: input });

export const deleteGoldPurchase = (initData: string, id: number): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}`, { method: "DELETE" });

export const forceDeleteGoldPurchase = (
  initData: string,
  id: number,
  reason: string,
): Promise<{ id: number }> =>
  request(initData, `/purchases/${id}/force-delete`, {
    method: "POST",
    body: { reason },
  });

export const sellGoldPurchase = (
  initData: string,
  id: number,
  unitPrice: string,
): Promise<{ realized_profit_loss: string; telegram_alert_sent: boolean }> =>
  request(initData, `/purchases/${id}/sell`, {
    method: "POST",
    body: { unit_price: unitPrice },
  });

export const createGoldPriceAlert = (
  initData: string,
  targetPrice: string,
  direction: GoldDirection,
): Promise<{ id: number }> =>
  request(initData, "/alerts", {
    method: "POST",
    body: { target_price_per_damlung: targetPrice, direction },
  });

export const deleteGoldPriceAlert = (initData: string, id: number): Promise<{ id: number }> =>
  request(initData, `/alerts/${id}`, { method: "DELETE" });
