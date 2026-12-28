import { apiRequest, fetchWithTimeout, getStoredTokens, type ApiResult } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/api-config";

const BASE = "/api/telegram/dashboard";

export type AdminLoginResponse = {
  access_token: string;
  refresh_token: string;
};

export type DashboardSummary = {
  users?: Record<string, number>;
  sessions?: Record<string, number>;
  recent_sessions?: RecentDashboardSession[];
};

export type RecentDashboardSession = {
  id: string | number;
  chat_id: string | number;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  platform?: string | null;
  session_start?: string | null;
  session_end?: string | null;
  duration_seconds: number;
};

export type DashboardUser = {
  id: string | number;
  chat_id: string | number;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  photo_url?: string | null;
  plan_type?: string | null;
  status: string;
  total_sessions: number;
  is_premium?: boolean;
  language_code?: string | null;
  created_on?: string | null;
  last_active_on?: string | null;
};

export type UserListParams = {
  search?: string;
  status?: string;
  is_premium?: string;
  page?: number;
  page_size?: number;
};

export type UserListResponse = {
  items: DashboardUser[];
  total: number;
};

export type UserDetail = {
  user: DashboardUser;
  subscription?: {
    plan_type?: string | null;
    status?: string | null;
    subscription_ends_on?: string | null;
    trial_ends_on?: string | null;
  } | null;
  session_stats?: {
    total_sessions?: number;
    total_duration_seconds?: number;
    last_session?: string | null;
  };
  referrals?: {
    total?: number;
    completed?: number;
  };
  settings: Array<{
    setting_key: string;
    setting_value: unknown;
  }>;
};

export type UserEvent = {
  id: string | number;
  event_name?: string | null;
  event_type?: string | null;
  created_on?: string | null;
};

export type SettingInput = {
  value: unknown;
  type: string;
  description?: string;
};

export type AdminGoldPrice = {
  price_per_damlung: string;
  source: string;
  updated_on: string;
};

export type GoldPriceUpdateResult = {
  price: AdminGoldPrice;
  triggered_alerts: number;
  notification_failures: number;
};

export type AutoRedirectSetting = {
  seconds: number;
};

export type AdvertisementSetting = {
  enabled: boolean;
  title: string;
  message: string;
  image_url: string;
  link_url: string;
};

export type AppDefaultLanguage = "KH" | "EN" | "CN";

export type GlobalAppSettings = {
  maintenance_mode: boolean;
  maintenance_message: string;
  announcement_enabled: boolean;
  announcement_title: string;
  announcement_message: string;
  announcement_link_url: string;
  youtube_enabled: boolean;
  gold_trade_enabled: boolean;
  support_url: string;
  default_language: AppDefaultLanguage;
  github_gold_price_updates_enabled: boolean;
  frontend_gold_price_updates_enabled: boolean;
};

export type TelegramBroadcastKind = "maintenance" | "announcement" | "platinum_update";

export type TelegramBroadcastResult = {
  total: number;
  sent: number;
  failed: number;
};

export const GLOBAL_APP_SETTINGS_QUERY_KEY = ["app-settings", "global"] as const;
export const DEFAULT_GLOBAL_APP_SETTINGS: GlobalAppSettings = {
  maintenance_mode: false,
  maintenance_message: "We are performing maintenance. Please check back soon.",
  announcement_enabled: false,
  announcement_title: "",
  announcement_message: "",
  announcement_link_url: "",
  youtube_enabled: true,
  gold_trade_enabled: true,
  support_url: "",
  default_language: "KH",
  github_gold_price_updates_enabled: false,
  frontend_gold_price_updates_enabled: true,
};

export const getAutoRedirectSetting = (): Promise<ApiResult<AutoRedirectSetting>> =>
  apiRequest(`${BASE}/auto-redirect`, { useAuth: false });

export const updateAutoRedirectSetting = (
  seconds: number,
): Promise<ApiResult<AutoRedirectSetting>> =>
  apiRequest(`${BASE}/auto-redirect`, {
    method: "PUT",
    body: { seconds },
  });

export const getAdvertisementSetting = (): Promise<ApiResult<AdvertisementSetting>> =>
  apiRequest(`${BASE}/advertisement`, { useAuth: false });

export const updateAdvertisementSetting = (
  setting: AdvertisementSetting,
): Promise<ApiResult<AdvertisementSetting>> =>
  apiRequest(`${BASE}/advertisement`, {
    method: "PUT",
    body: setting,
  });

export const getGlobalAppSettings = (): Promise<ApiResult<GlobalAppSettings>> =>
  apiRequest(`${BASE}/global-settings`, { useAuth: false });

export const updateGlobalAppSettings = (
  settings: GlobalAppSettings,
): Promise<ApiResult<GlobalAppSettings>> =>
  apiRequest(`${BASE}/global-settings`, {
    method: "PUT",
    body: settings,
  });

export const updateGoldPriceFromLiveFeed = (
  pricePerDamlung: number,
): Promise<ApiResult<{ updated: boolean; reason?: string }>> =>
  apiRequest("/api/gold/price/frontend", {
    method: "POST",
    body: { price_per_damlung: pricePerDamlung },
    retry: false,
    useAuth: false,
  });

export const updateSilverPriceFromLiveFeed = (
  pricePerTroyOunce: number,
): Promise<ApiResult<{ updated: boolean; reason?: string }>> =>
  apiRequest("/api/silver/price/frontend", {
    method: "POST",
    body: { price_per_troy_ounce: pricePerTroyOunce },
    retry: false,
    useAuth: false,
  });

export const updatePlatinumPriceFromLiveFeed = (
  pricePerTroyOunce: number,
): Promise<ApiResult<{ updated: boolean; reason?: string }>> =>
  apiRequest("/api/platinum/price/frontend", {
    method: "POST",
    body: { price_per_troy_ounce: pricePerTroyOunce },
    retry: false,
    useAuth: false,
  });

export const sendGlobalTelegramNotification = (
  kind: TelegramBroadcastKind,
): Promise<ApiResult<TelegramBroadcastResult>> =>
  apiRequest(`${BASE}/notifications/broadcast`, {
    method: "POST",
    body: { kind },
  });

export const sendUserTelegramNotification = (
  chatId: string | number,
  message: string,
): Promise<ApiResult<{ sent: boolean }>> =>
  apiRequest(`${BASE}/notifications/user`, {
    method: "POST",
    body: { chat_id: chatId, message },
  });

export const AUTO_REDIRECT_QUERY_KEY = ["app-settings", "auto-redirect"] as const;

export const adminLogin = (
  username: string,
  password: string,
): Promise<ApiResult<AdminLoginResponse>> =>
  apiRequest("/api/login", {
    method: "POST",
    body: { username, password },
    retry: false,
    useAuth: false,
  });

export const getAdminGoldPrice = (): Promise<ApiResult<AdminGoldPrice>> =>
  apiRequest("/api/gold/price/admin");

export const updateAdminGoldPrice = (
  pricePerDamlung: string,
): Promise<ApiResult<GoldPriceUpdateResult>> =>
  apiRequest("/api/gold/price", {
    method: "POST",
    body: { price_per_damlung: pricePerDamlung, source: "manual" },
  });

export const getSummary = (): Promise<ApiResult<DashboardSummary>> =>
  apiRequest(`${BASE}/summary`);

export const listUsers = (
  params?: UserListParams,
): Promise<ApiResult<UserListResponse>> =>
  apiRequest(`${BASE}/users`, { query: params });

export const getUserDetail = (
  chatId: string | number,
): Promise<ApiResult<UserDetail>> =>
  apiRequest(`${BASE}/users/${encodeURIComponent(String(chatId))}`);

export const getUserEvents = (
  chatId: string | number,
  params?: { limit?: number },
): Promise<ApiResult<UserEvent[]>> =>
  apiRequest(
    `${BASE}/users/${encodeURIComponent(String(chatId))}/events`,
    { query: params },
  );

export const setUserStatus = (
  chatId: string | number,
  status: string,
): Promise<ApiResult<unknown>> =>
  apiRequest(`${BASE}/users/${encodeURIComponent(String(chatId))}/status`, {
    method: "POST",
    body: { status },
  });

export const grantPremium = (
  chatId: string | number,
  body: { plan_type: string; duration_days: number; payment_provider: string },
): Promise<ApiResult<unknown>> =>
  apiRequest(`${BASE}/users/${encodeURIComponent(String(chatId))}/premium`, {
    method: "POST",
    body,
  });

export const cancelPremium = (
  chatId: string | number,
  reason: string,
): Promise<ApiResult<unknown>> =>
  apiRequest(
    `${BASE}/users/${encodeURIComponent(String(chatId))}/premium/cancel`,
    { method: "POST", body: { reason } },
  );

export const startTrial = (
  chatId: string | number,
  trialDays: number,
): Promise<ApiResult<unknown>> =>
  apiRequest(`${BASE}/users/${encodeURIComponent(String(chatId))}/trial`, {
    method: "POST",
    body: { trial_days: trialDays },
  });

export const saveSetting = (
  chatId: string | number,
  key: string,
  { value, type, description }: SettingInput,
): Promise<ApiResult<unknown>> =>
  apiRequest(
    `${BASE}/users/${encodeURIComponent(String(chatId))}/settings/${encodeURIComponent(key)}`,
    {
      method: "PUT",
      body: { value, type, description },
    },
  );

export const deleteSetting = (
  chatId: string | number,
  key: string,
): Promise<ApiResult<unknown>> =>
  apiRequest(
    `${BASE}/users/${encodeURIComponent(String(chatId))}/settings/${encodeURIComponent(key)}`,
    { method: "DELETE" },
  );

export type BackupFormat = "zip.enc" | "zip" | "sql.gz" | "sql" | "json.gz" | "json";

export type DatabaseTableInfo = {
  name: string;
  rows: number;
  size_bytes: number;
  engine: string;
  updated_at?: string | null;
};

export type DatabaseInventory = {
  database: string;
  table_count: number;
  total_rows: number;
  total_size_bytes: number;
  encryption_key_configured?: boolean;
  tables: DatabaseTableInfo[];
};

export type BackupDownloadMeta = {
  filename: string;
  sizeBytes: number;
  tableCount: number;
  totalRows: number;
  sha256: string;
  encrypted: boolean;
};

export type BackupTelegramResult = {
  database: string;
  format: BackupFormat;
  encrypted: boolean;
  filename: string;
  exported_at_utc: string;
  table_count: number;
  total_rows: number;
  size_bytes: number;
  sha256: string;
  chat_id: string;
};

export type BackupVerifyReport = {
  valid: boolean;
  encrypted: boolean;
  checksums_verified: boolean;
  statement_count: number;
  database: string | null;
  exported_at_utc: string | null;
  table_count: number | null;
  total_rows: number | null;
  tables: Array<{ name: string; rows: number }>;
  sha256: string;
};

export type BackupRestoreResult = {
  restored: boolean;
  encrypted: boolean;
  checksums_verified: boolean;
  statements_executed: number;
  verified_exact_match: boolean;
  tables_verified: Array<{
    name: string;
    expected_rows: number;
    actual_rows: number;
    match: boolean;
  }>;
  safety_backup?: BackupTelegramResult | null;
};

export const getDatabaseBackupTables = (): Promise<ApiResult<DatabaseInventory>> =>
  apiRequest(`${BASE}/backup/tables`);

export const sendDatabaseBackupToTelegram = (body: {
  format: BackupFormat;
  tables?: string[];
  chat_id?: string;
  passphrase?: string;
}): Promise<ApiResult<BackupTelegramResult>> =>
  apiRequest(`${BASE}/backup/send-telegram`, {
    method: "POST",
    body,
    timeoutMs: 60_000,
  });

function parseFilenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(header);
  return match?.[1]?.trim() || fallback;
}

async function fetchAdminMultipart<T>(
  path: string,
  formData: FormData,
  timeoutMs = 90_000,
): Promise<ApiResult<T>> {
  const perform = async () => {
    const { access } = getStoredTokens();
    return fetchWithTimeout(
      `${API_BASE_URL}${path}`,
      {
        method: "POST",
        headers: access ? { Authorization: `Bearer ${access}` } : {},
        body: formData,
      },
      timeoutMs,
    );
  };

  let response: Response;
  try {
    response = await perform();
    if (response.status === 401) {
      const probe = await getDatabaseBackupTables();
      if (!probe.ok) {
        return { ok: false, status: probe.status, data: null, message: probe.message };
      }
      response = await perform();
    }
  } catch (error) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "Operation timed out. Please retry."
      : "Network error while communicating with server.";
    return { ok: false, status: 0, data: null, message };
  }

  const json = (await response.json().catch(() => null)) as {
    data?: T;
    message?: string;
    msg?: string;
  } | null;

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data: null,
      message: json?.message || json?.msg || `Request failed (${response.status})`,
    };
  }

  return {
    ok: true,
    status: response.status,
    data: (json?.data ?? null) as T | null,
    message: json?.message || "",
  };
}

export const verifyDatabaseBackupFile = (
  file: File,
  passphrase?: string,
): Promise<ApiResult<BackupVerifyReport>> => {
  const form = new FormData();
  form.append("file", file);
  if (passphrase?.trim()) form.append("passphrase", passphrase.trim());
  return fetchAdminMultipart<BackupVerifyReport>(`${BASE}/backup/verify`, form, 60_000);
};

export const restoreDatabaseBackupFile = ({
  file,
  passphrase,
  confirm,
  safetyBackupTelegram,
  safetyChatId,
}: {
  file: File;
  passphrase?: string;
  confirm: string;
  safetyBackupTelegram: boolean;
  safetyChatId?: string;
}): Promise<ApiResult<BackupRestoreResult>> => {
  const form = new FormData();
  form.append("file", file);
  form.append("confirm", confirm);
  form.append("safety_backup_telegram", safetyBackupTelegram ? "true" : "false");
  if (passphrase?.trim()) form.append("passphrase", passphrase.trim());
  if (safetyChatId?.trim()) form.append("safety_chat_id", safetyChatId.trim());
  return fetchAdminMultipart<BackupRestoreResult>(`${BASE}/backup/restore`, form, 120_000);
};

export async function downloadDatabaseBackupFile(
  format: BackupFormat,
  tables?: string[],
  passphrase?: string,
): Promise<ApiResult<BackupDownloadMeta>> {
  const performDownload = async () => {
    const { access } = getStoredTokens();
    return fetchWithTimeout(
      `${API_BASE_URL}${BASE}/backup/download`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
        },
        body: JSON.stringify({
          format,
          ...(tables && tables.length > 0 ? { tables } : {}),
          ...(passphrase?.trim() ? { passphrase: passphrase.trim() } : {}),
        }),
      },
      60_000,
    );
  };

  let response: Response;
  try {
    response = await performDownload();
    if (response.status === 401) {
      const probe = await getDatabaseBackupTables();
      if (!probe.ok) {
        return { ok: false, status: probe.status, data: null, message: probe.message };
      }
      response = await performDownload();
    }
  } catch (error) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "Backup timed out. Try compressing as .zip.enc or selecting fewer tables."
      : "Network error while downloading backup.";
    return { ok: false, status: 0, data: null, message };
  }

  if (!response.ok) {
    const errJson = (await response.json().catch(() => null)) as { message?: string; msg?: string } | null;
    return {
      ok: false,
      status: response.status,
      data: null,
      message: errJson?.message || errJson?.msg || `Backup download failed (${response.status})`,
    };
  }

  const blob = await response.blob();
  const fallbackName = `database_backup.${format}`;
  const filename = parseFilenameFromDisposition(response.headers.get("Content-Disposition"), fallbackName);
  const tableCount = Number(response.headers.get("X-Backup-Tables") || 0);
  const totalRows = Number(response.headers.get("X-Backup-Rows") || 0);
  const sha256 = response.headers.get("X-Backup-Sha256") || "";
  const encrypted = response.headers.get("X-Backup-Encrypted") === "true";

  if (typeof window !== "undefined") {
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 10_000);
  }

  return {
    ok: true,
    status: 200,
    data: {
      filename,
      sizeBytes: blob.size,
      tableCount,
      totalRows,
      sha256,
      encrypted,
    },
    message: "Backup downloaded",
  };
}
