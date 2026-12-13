"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Megaphone, ShieldCheck, YouTubeIcon } from "@/components/icons";
import { GoldIcon } from "@/components/icons/gold-icon";
import { GoldPageSkeleton } from "@/components/gold-skeleton";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { YouTubeHelper } from "@/features/youtube-helper/youtube-helper";
import { useTelegram } from "@/hooks/use-telegram";
import { useGlobalAppSettings } from "@/hooks/use-global-app-settings";
import { useViewportLock } from "@/hooks/use-viewport-lock";
import { useLanguage } from "@/providers/language-provider";
import { DEFAULT_GLOBAL_APP_SETTINGS } from "@/services/dashboard-api";
import { getTelegramClient } from "@/services/telegram-client";

type AppFeature = "youtube" | "gold";

const LAST_FEATURE_KEY = "helper-last-feature";

/** Page to open first: the one the user used last time (YouTube on the very first visit). */
function readInitialFeature(): AppFeature {
  if (typeof window === "undefined") return "youtube";
  try {
    // Opened from a shared video link: always start on YouTube.
    if (getTelegramClient()?.initDataUnsafe?.start_param) return "youtube";
    const saved = window.localStorage.getItem(LAST_FEATURE_KEY);
    if (saved === "gold" || saved === "youtube") return saved;
  } catch {
    // Storage can be unavailable; fall back to the default.
  }
  return "youtube";
}

function rememberFeature(feature: AppFeature) {
  try {
    window.localStorage.setItem(LAST_FEATURE_KEY, feature);
  } catch {
    // Ignore storage errors: the choice just is not remembered.
  }
}

const loadGoldTrading = () => import("@/features/gold-trading/gold-trading");
const GoldTrading = dynamic(
  () => loadGoldTrading().then((module) => module.GoldTrading),
  { loading: GoldPageSkeleton },
);

export function AppFeatureShell() {
  const [feature, setFeature] = useState<AppFeature>(readInitialFeature);
  const [switchDirection, setSwitchDirection] = useState<AppFeature | null>(null);
  const [navVisible, setNavVisible] = useState(true);
  const { telegram } = useTelegram();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  useViewportLock();
  // Pull-to-refresh re-fetches everything on screen (prices, settings, lists) in one go.
  const refreshAll = useCallback(() => queryClient.refetchQueries({ type: "active" }), [queryClient]);
  const globalSettingsQuery = useGlobalAppSettings();
  const globalSettings = globalSettingsQuery.data ?? DEFAULT_GLOBAL_APP_SETTINGS;
  const youtubeEnabled = globalSettings.youtube_enabled;
  const goldEnabled = globalSettings.gold_trade_enabled;
  const maintenanceMode = globalSettings.maintenance_mode;
  const isAdmin = telegram?.initDataUnsafe?.user?.id === 762808963;
  const visibleFeature: AppFeature = feature === "youtube" && youtubeEnabled
    ? "youtube"
    : feature === "gold" && goldEnabled
      ? "gold"
      : youtubeEnabled
        ? "youtube"
        : "gold";

  useEffect(() => {
    let previousScrollY = window.scrollY;
    let inputFocused = false;
    let scrollFrame = 0;
    let focusFrame = 0;

    const isTextEntry = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.matches("input, textarea, [contenteditable='true']"));

    const handleScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - previousScrollY;

        if (inputFocused) {
          setNavVisible(false);
        } else if (currentScrollY < 48) {
          setNavVisible(true);
        } else if (Math.abs(delta) >= 6) {
          setNavVisible(delta < 0);
        }

        previousScrollY = currentScrollY;
      });
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!isTextEntry(event.target)) return;
      inputFocused = true;
      setNavVisible(false);
    };

    const handleFocusOut = () => {
      if (focusFrame) window.cancelAnimationFrame(focusFrame);
      focusFrame = window.requestAnimationFrame(() => {
        focusFrame = 0;
        inputFocused = isTextEntry(document.activeElement);
        if (!inputFocused) setNavVisible(true);
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.visualViewport?.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.visualViewport?.removeEventListener("scroll", handleScroll);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      if (focusFrame) window.cancelAnimationFrame(focusFrame);
    };
  }, []);

  // Download the gold page in the background so switching tabs is instant.
  useEffect(() => {
    if (!goldEnabled || maintenanceMode) return undefined;
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(() => { void loadGoldTrading(); });
      return () => window.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(() => { void loadGoldTrading(); }, 2000);
    return () => window.clearTimeout(timer);
  }, [goldEnabled, maintenanceMode]);

  useEffect(() => {
    if (maintenanceMode) return;
    if (feature === "youtube" && !youtubeEnabled && goldEnabled) setFeature("gold");
    else if (feature === "gold" && !goldEnabled && youtubeEnabled) setFeature("youtube");
  }, [feature, goldEnabled, maintenanceMode, youtubeEnabled]);

  const featureButtonClass =
    "feature-nav-button transition-all duration-200";
  const selectedFeatureStyle = {
    color: "var(--accent)",
  };

  function selectFeature(nextFeature: AppFeature) {
    if (nextFeature === visibleFeature) return;
    if (nextFeature === "youtube" && !youtubeEnabled) return;
    if (nextFeature === "gold" && !goldEnabled) return;
    setSwitchDirection(nextFeature);
    setFeature(nextFeature);
    rememberFeature(nextFeature);
  }

  return (
    <>
      <PullToRefresh disabled={maintenanceMode} onRefresh={refreshAll}>
      {maintenanceMode ? (
        <main className="global-maintenance mx-auto my-8 w-[min(520px,calc(100%-32px))]">
          <span className="global-maintenance-icon"><AlertTriangle aria-hidden="true" size={24} /></span>
          <h1>{t("maintenanceTitle")}</h1>
          <p>{globalSettings.maintenance_message}</p>
          {globalSettings.support_url && (
            <a href={globalSettings.support_url} rel="noreferrer" target="_blank">
              {t("contactSupport")} <ArrowUpRight aria-hidden="true" size={15} />
            </a>
          )}
        </main>
      ) : (
        <>
          {globalSettingsQuery.isError && (
            <p className="global-settings-error mx-auto mb-3 w-[min(520px,calc(100%-32px))]" role="status">
              {t("globalSettingsUnavailable")}
            </p>
          )}
          {globalSettings.announcement_enabled && (
            <aside className="global-announcement mx-auto mb-3 w-[min(520px,calc(100%-32px))]" aria-label={t("announcement")}>
              <span className="global-announcement-icon"><Megaphone aria-hidden="true" size={18} /></span>
              <div className="min-w-0 flex-1">
                <h2>{globalSettings.announcement_title}</h2>
                <p>{globalSettings.announcement_message}</p>
              </div>
              {globalSettings.announcement_link_url && (
                <a aria-label={t("learnMore")} href={globalSettings.announcement_link_url} rel="noreferrer" target="_blank">
                  <ArrowUpRight aria-hidden="true" size={18} />
                </a>
              )}
            </aside>
          )}
          {youtubeEnabled || goldEnabled ? (
            <div className="content-shell mx-auto w-full max-w-[520px] pb-24">
              <div className="feature-page-enter" data-dir={switchDirection ?? undefined} key={visibleFeature}>
                {visibleFeature === "gold" ? <GoldTrading /> : <YouTubeHelper />}
              </div>
            </div>
          ) : (
            <main className="global-maintenance mx-auto my-8 w-[min(520px,calc(100%-32px))]">
              <h1>{t("featuresUnavailable")}</h1>
              {globalSettings.support_url && (
                <a href={globalSettings.support_url} rel="noreferrer" target="_blank">
                  {t("contactSupport")} <ArrowUpRight aria-hidden="true" size={15} />
                </a>
              )}
            </main>
          )}
        </>
      )}
      </PullToRefresh>
      {(!maintenanceMode || isAdmin) && (() => {
        const dockItems = [
          ...(!maintenanceMode && youtubeEnabled ? ["youtube" as const] : []),
          ...(!maintenanceMode && goldEnabled ? ["gold" as const] : []),
          ...(isAdmin ? ["admin" as const] : []),
        ];
        const activeDockIndex = Math.max(
          0,
          dockItems.indexOf(maintenanceMode ? "admin" : visibleFeature),
        );
        return (
          <nav
            className="feature-nav-dock nav-dock-v2 glass fixed bottom-[calc(var(--tg-safe-area-inset-bottom,0px)+12px)] left-1/2 z-40 w-[min(460px,calc(100vw-24px))] -translate-x-1/2 rounded-full p-1.5"
            aria-label={t("featureNavigation")}
            data-active-feature={maintenanceMode ? "admin" : visibleFeature}
            data-switch-direction={switchDirection ?? undefined}
            data-hidden={!navVisible ? "true" : undefined}
            data-item-count={dockItems.length}
            style={
              {
                "--dock-cols": dockItems.length,
                "--dock-index": activeDockIndex,
              } as React.CSSProperties
            }
            aria-hidden={!navVisible}
            inert={!navVisible}
          >
            {dockItems.length > 1 && (
              <span
                aria-hidden="true"
                className="nav-dock-slider"
                data-feature={maintenanceMode ? "admin" : visibleFeature}
              />
            )}
            {!maintenanceMode && youtubeEnabled && (
              <button
                className={`${featureButtonClass} nav-dock-item ${visibleFeature === "youtube" ? "is-active" : "text-muted hover:text-foreground"}`}
                data-tab="youtube"
                style={visibleFeature === "youtube" ? selectedFeatureStyle : undefined}
                onClick={() => selectFeature("youtube")}
                type="button"
                aria-current={visibleFeature === "youtube" ? "page" : undefined}
              >
                <span aria-hidden="true" className="nav-dock-pod">
                  <YouTubeIcon size={22} />
                </span>
                <span className="nav-dock-label">{t("youtube")}</span>
              </button>
            )}
            {!maintenanceMode && goldEnabled && (
              <button
                className={`${featureButtonClass} nav-dock-item ${visibleFeature === "gold" ? "is-active" : "text-muted hover:text-foreground"}`}
                data-tab="gold"
                style={visibleFeature === "gold" ? selectedFeatureStyle : undefined}
                onClick={() => selectFeature("gold")}
                type="button"
                aria-current={visibleFeature === "gold" ? "page" : undefined}
              >
                <span aria-hidden="true" className="nav-dock-pod">
                  <GoldIcon size={22} />
                </span>
                <span className="nav-dock-label">{t("goldTrading")}</span>
              </button>
            )}
            {isAdmin && (
              <Link
                className={`${featureButtonClass} nav-dock-item text-muted hover:text-foreground`}
                data-tab="admin"
                href="/admin"
              >
                <span aria-hidden="true" className="nav-dock-pod">
                  <ShieldCheck size={21} strokeWidth={2} />
                </span>
                <span className="nav-dock-label">{t("adminMenu")}</span>
              </Link>
            )}
          </nav>
        );
      })()}
    </>
  );
}
