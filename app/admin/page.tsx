"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Globe2, LayoutDashboard, LogOut, Megaphone, Send, ShieldCheck, Timer } from "@/components/icons";
import { GoldIcon } from "@/components/icons/gold-icon";
import { AdminBackButton } from "@/components/admin/admin-back-button";
import { AppToast } from "@/components/app-toast";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { Button } from "@/components/ui/button";
import { ThemePicker } from "@/components/theme-picker";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useViewportLock } from "@/hooks/use-viewport-lock";
import { ActivitySheet, AdminLogin, SummaryTiles, useAdminSummary, isLoggedIn, logout } from "@/components/admin/admin-auth-summary";
import { ADMIN_TOKENS_CLEARED_EVENT } from "@/lib/api-client";
import { UserList } from "@/components/admin/user-list";
import { UserDetailSheet } from "@/components/admin/user-detail-panel";
import { GoldPriceSheet, formatPrice, useAdminGoldPriceQuery } from "@/components/admin/gold-price-automation";
import { AutoRedirectSheet, useAutoRedirectQuery } from "@/components/admin/auto-redirect-setting";
import { AdvertisementSheet, useAdvertisementQuery } from "@/components/admin/advertisement-setting";
import { GlobalSettingsSheet } from "@/components/admin/global-app-settings";
import { DatabaseBackupSheet, formatBytes, useDatabaseInventoryQuery } from "@/components/admin/database-backup";
import { MessageUserSheet } from "@/components/admin/telegram-user-notification";

type AdminSheetKind = "gold" | "redirect" | "ad" | "global" | "message" | "backup" | "activity" | "user";

interface AdminTileProps {
  icon: ComponentType<{ size?: number }>;
  tone: string;
  title: string;
  status: string;
  state?: "on" | "off" | "warn";
  onClick: () => void;
}

function AdminTile({ icon: Icon, tone, title, status, state, onClick }: AdminTileProps) {
  return (
    <button className="admin-tile" data-tone={tone} onClick={onClick} type="button">
      <span aria-hidden="true" className="admin-tile-icon"><Icon size={19} /></span>
      <span className="min-w-0 flex-1 text-left">
        <b className="block truncate text-sm font-semibold">{title}</b>
        <small className="admin-tile-status">
          {state && <i aria-hidden="true" className="admin-dot" data-state={state} />}
          <span>{status}</span>
        </small>
      </span>
    </button>
  );
}

function AdminDashboard({ onSignOut }: { onSignOut: () => void }) {
  const queryClient = useQueryClient();
  useViewportLock(true);
  const [sheet, setSheet] = useState<AdminSheetKind>("gold");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedChatId, setSelectedChatId] = useState<string | number | null>(null);
  const [notice, setNotice] = useState("");
  const { summary, error } = useAdminSummary(true);
  const priceQuery = useAdminGoldPriceQuery();
  const globalQuery = useGlobalAppSettings();
  const redirectQuery = useAutoRedirectQuery();
  const adQuery = useAdvertisementQuery();
  const backupQuery = useDatabaseInventoryQuery();

  const open = useCallback((kind: AdminSheetKind) => { setSheet(kind); setSheetOpen(true); }, []);
  const close = useCallback(() => setSheetOpen(false), []);
  const saved = useCallback((message: string) => { setNotice(message); setSheetOpen(false); }, []);
  const clearNotice = useCallback(() => setNotice(""), []);
  const refreshAll = useCallback(() => queryClient.refetchQueries({ type: "active" }), [queryClient]);

  const globalSettings = globalQuery.data;
  const redirectSeconds = redirectQuery.data?.seconds;
  const price = priceQuery.data ? formatPrice(priceQuery.data.price_per_damlung) : null;
  const sheetProps = { onClose: close, onSaved: saved };

  return (
    <PullToRefresh onRefresh={refreshAll}>
      <main className="admin-page mx-auto w-full max-w-[1100px] space-y-3 p-2 sm:space-y-4 sm:p-4">
        <AdminBackButton />
        <header className="admin-toolbar admin-menubar-v2 relative z-[60] flex flex-wrap items-center justify-between gap-3 rounded-[26px] border border-border px-4 py-3 shadow-glass sm:px-5">
          <div className="admin-toolbar-brand flex min-w-0 items-center gap-3">
            <span className="admin-toolbar-icon" aria-hidden="true"><LayoutDashboard size={21} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight sm:text-lg">Helper Management</h1>
                {globalSettings && (
                  <span
                    className="admin-live-pill"
                    data-state={globalSettings.maintenance_mode ? "warn" : "on"}
                  >
                    <i aria-hidden="true" />
                    {globalSettings.maintenance_mode ? "Maintenance" : "System live"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-muted sm:text-xs">Executive operations &amp; Telegram control center</p>
            </div>
          </div>
          <nav aria-label="Dashboard sections" className="admin-quick-nav">
            <a href="#admin-overview">Overview</a>
            <a href="#admin-controls">Controls</a>
            <a href="#admin-users">Users</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemePicker />
            <Button size="sm" onClick={onSignOut}><LogOut aria-hidden="true" size={15} /><span className="hidden sm:inline">Sign out</span></Button>
          </div>
        </header>

        {error && <p className="status-error flex items-center gap-2 rounded-xl px-3 py-2 text-xs" role="alert"><ShieldCheck aria-hidden="true" size={16} />{error}</p>}

        <div className="admin-section-label" id="admin-overview">Live overview</div>
        <SummaryTiles onOpenActivity={() => open("activity")} summary={summary} />

        <div className="admin-section-label" id="admin-controls">App controls</div>
        <section aria-label="Manage the app" className="admin-tiles">
          <AdminTile
            icon={GoldIcon}
            onClick={() => open("gold")}
            state={
              globalSettings
                ? globalSettings.github_gold_price_updates_enabled || globalSettings.frontend_gold_price_updates_enabled
                  ? "on"
                  : "off"
                : undefined
            }
            status={
              !globalSettings
                ? `Loading…${price ? ` · ${price}` : ""}`
                : `${
                    globalSettings.github_gold_price_updates_enabled
                      ? "GitHub sync on"
                      : globalSettings.frontend_gold_price_updates_enabled
                        ? "Frontend sync on"
                        : "Auto-update off"
                  }${price ? ` · ${price}` : ""}`
            }
            title="Gold feed"
            tone="gold"
          />
          <AdminTile
            icon={Timer}
            onClick={() => open("redirect")}
            state={redirectSeconds === undefined ? undefined : redirectSeconds > 0 ? "on" : "off"}
            status={redirectSeconds === undefined ? "Loading…" : redirectSeconds > 0 ? `${redirectSeconds}s delay` : "Off"}
            title="Redirect"
            tone="cyan"
          />
          <AdminTile
            icon={Megaphone}
            onClick={() => open("ad")}
            state={adQuery.data ? (adQuery.data.enabled ? "on" : "off") : undefined}
            status={adQuery.data ? (adQuery.data.enabled ? "Live on YouTube home" : "Hidden") : adQuery.isError ? "Unavailable" : "Loading…"}
            title="Ad banner"
            tone="violet"
          />
          <AdminTile
            icon={Globe2}
            onClick={() => open("global")}
            state={globalSettings ? (globalSettings.maintenance_mode ? "warn" : "on") : undefined}
            status={globalSettings ? (globalSettings.maintenance_mode ? "Maintenance ON" : "App is live") : "Loading…"}
            title="App settings"
            tone="blue"
          />
          <AdminTile icon={Send} onClick={() => open("message")} status="Private Telegram message" title="Message a user" tone="green" />
          <AdminTile
            icon={Download}
            onClick={() => open("backup")}
            state={backupQuery.data ? "on" : backupQuery.isError ? "warn" : undefined}
            status={
              backupQuery.data
                ? `${backupQuery.data.table_count} tables · ${formatBytes(backupQuery.data.total_size_bytes)}`
                : backupQuery.isError
                  ? "Inspect failed"
                  : "Export all MySQL tables"
            }
            title="Database backup"
            tone="cyan"
          />
        </section>

        <div className="admin-section-label" id="admin-users">User directory</div>
        <UserList onSelect={(chatId) => { setSelectedChatId(chatId); open("user"); }} />
      </main>

      <GoldPriceSheet {...sheetProps} open={sheetOpen && sheet === "gold"} />
      <AutoRedirectSheet {...sheetProps} open={sheetOpen && sheet === "redirect"} />
      <AdvertisementSheet {...sheetProps} open={sheetOpen && sheet === "ad"} />
      <GlobalSettingsSheet {...sheetProps} open={sheetOpen && sheet === "global"} />
      <DatabaseBackupSheet {...sheetProps} open={sheetOpen && sheet === "backup"} />
      <MessageUserSheet {...sheetProps} open={sheetOpen && sheet === "message"} />
      <ActivitySheet onClose={close} open={sheetOpen && sheet === "activity"} summary={summary} />
      <UserDetailSheet chatId={selectedChatId} onClose={close} open={sheetOpen && sheet === "user"} />
      <AppToast message={notice} onDone={clearNotice} />
    </PullToRefresh>
  );
}

export default function AdminPage() {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setLoggedIn(isLoggedIn());
    setReady(true);
    const onTokensCleared = () => {
      queryClient.removeQueries({ queryKey: ["admin"] });
      setLoggedIn(false);
    };
    window.addEventListener(ADMIN_TOKENS_CLEARED_EVENT, onTokensCleared);
    return () => window.removeEventListener(ADMIN_TOKENS_CLEARED_EVENT, onTokensCleared);
  }, [queryClient]);

  if (!ready) return null;
  if (!loggedIn) {
    return (
      <>
        <div className="mx-auto w-full max-w-sm px-4 pt-3">
          <AdminBackButton />
        </div>
        <AdminLogin onLoggedIn={() => setLoggedIn(true)} />
      </>
    );
  }

  return (
    <AdminDashboard
      onSignOut={() => {
        logout();
        queryClient.removeQueries({ queryKey: ["admin"] });
        setLoggedIn(false);
      }}
    />
  );
}
