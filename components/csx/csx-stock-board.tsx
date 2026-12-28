"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  Grid2X2,
  Radio,
  RefreshCw,
  Rows3,
  Search,
  Share2,
  TrendingDown,
  TrendingUp,
  X,
} from "@/components/icons";
import { ThemePicker } from "@/components/theme-picker";
import {
  CSX_WEBSOCKET_URL,
  fetchCsxStockSnapshot,
  getCsxMarketSession,
  parseCsxWsMessage,
  type CsxBoardId,
  type CsxDirection,
  type CsxStockItem,
} from "@/services/csx-stock-api";

type BoardFilter = "all" | CsxBoardId;
type DirectionFilter = "all" | CsxDirection;
type SortKey = "default" | "gainers" | "losers" | "price_desc" | "price_asc" | "symbol";
type ViewMode = "table" | "cards";
type WsStatus = "connecting" | "live" | "standby";

const AUTO_REFRESH_MS = 15_000;

function CsxExchangeEmblem() {
  return (
    <svg aria-hidden="true" className="helper-icon" fill="none" height={28} viewBox="0 0 32 32" width={28}>
      <defs>
        <linearGradient id="csx-brand-grad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="csx-gold-line" x1="6" y1="22" x2="26" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="8.5" fill="url(#csx-brand-grad)" />
      <rect x="7" y="18.5" width="3.4" height="6.5" rx="1" fill="#FFFFFF" fillOpacity="0.4" />
      <rect x="12.5" y="15" width="3.4" height="10" rx="1" fill="#FFFFFF" fillOpacity="0.65" />
      <rect x="18" y="16.8" width="3.4" height="8.2" rx="1" fill="#FFFFFF" fillOpacity="0.52" />
      <rect x="23.5" y="11.5" width="3.4" height="13.5" rx="1" fill="#FFFFFF" fillOpacity="0.85" />
      <path
        d="M6.8 16.5 13.5 11.4l4.6 2.8 7-6.4"
        stroke="url(#csx-gold-line)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.3"
      />
      <path
        d="M21.8 7.6h3.5v3.5"
        stroke="#FEF08A"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.1"
      />
    </svg>
  );
}

function formatKhr(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ៛`;
}

function formatSignedKhr(value: number): string {
  if (value === 0) return "0 ៛";
  return `${value > 0 ? "+" : "\u2212"}${Math.abs(Math.round(value)).toLocaleString("en-US")} ៛`;
}

function formatSignedPct(value: number): string {
  if (value === 0) return "0.00%";
  return `${value > 0 ? "+" : "\u2212"}${Math.abs(value).toFixed(2)}%`;
}

export function CsxStockBoard() {
  const [boardFilter, setBoardFilter] = useState<BoardFilter>("all");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("default");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [session, setSession] = useState(() => getCsxMarketSession());

  // Real-time WebSocket tick overrides & flash states
  const [liveOverrides, setLiveOverrides] = useState<Record<string, { price: number; at: number }>>({});
  const [flashMap, setFlashMap] = useState<Record<string, "up" | "down">>({});
  const [wsStatus, setWsStatus] = useState<WsStatus>("standby");
  const prevPriceRef = useRef<Record<string, number>>({});

  // Tick ICT market clock every second
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setSession(getCsxMarketSession());
    }, 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const snapshotQuery = useQuery({
    queryKey: ["csx-live-stock-price"],
    queryFn: ({ signal }) => fetchCsxStockSnapshot(signal),
    refetchInterval: (query) => (query.state.status === "error" ? false : AUTO_REFRESH_MS),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 0,
    staleTime: 8_000,
  });

  const snapshot = snapshotQuery.data;

  // Trigger subtle flash when polled prices change
  useEffect(() => {
    if (!snapshot) return;
    const nextFlash: Record<string, "up" | "down"> = {};
    for (const item of snapshot.allStocks) {
      const prev = prevPriceRef.current[item.symbol];
      if (prev !== undefined && prev !== item.price) {
        nextFlash[item.symbol] = item.price > prev ? "up" : "down";
      }
      prevPriceRef.current[item.symbol] = item.price;
    }
    if (Object.keys(nextFlash).length > 0) {
      setFlashMap((curr) => ({ ...curr, ...nextFlash }));
      const timer = window.setTimeout(() => {
        setFlashMap((curr) => {
          const copy = { ...curr };
          for (const key of Object.keys(nextFlash)) delete copy[key];
          return copy;
        });
      }, 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [snapshot]);

  // Subscribe to CSX TradingView raw WebSocket for instant real-time ticks
  const symbolsKey = useMemo(
    () => (snapshot?.allStocks ?? []).map((s) => s.symbol).join(","),
    [snapshot?.allStocks],
  );

  useEffect(() => {
    if (!symbolsKey || typeof WebSocket === "undefined") return undefined;
    const symbols = symbolsKey.split(",").filter(Boolean);
    if (symbols.length === 0) return undefined;

    let socket: WebSocket | null = null;
    let closed = false;

    try {
      setWsStatus("connecting");
      socket = new WebSocket(CSX_WEBSOCKET_URL);

      socket.onopen = () => {
        if (closed || !socket) return;
        setWsStatus("live");
        const subs = symbols.map((sym) => `0~CSX~${sym}~KHR`);
        socket.send(JSON.stringify({ action: "SubAdd", subs }));
      };

      socket.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        const tick = parseCsxWsMessage(event.data);
        if (!tick) return;
        const prev = prevPriceRef.current[tick.symbol];
        prevPriceRef.current[tick.symbol] = tick.price;

        setLiveOverrides((curr) => ({
          ...curr,
          [tick.symbol]: { price: tick.price, at: tick.timestamp },
        }));

        if (prev !== undefined && prev !== tick.price) {
          const dir: "up" | "down" = tick.price > prev ? "up" : "down";
          setFlashMap((curr) => ({ ...curr, [tick.symbol]: dir }));
          window.setTimeout(() => {
            setFlashMap((curr) => {
              if (curr[tick.symbol] !== dir) return curr;
              const copy = { ...curr };
              delete copy[tick.symbol];
              return copy;
            });
          }, 950);
        }
      };

      socket.onerror = () => {
        if (!closed) setWsStatus("standby");
      };
      socket.onclose = () => {
        if (!closed) setWsStatus("standby");
      };
    } catch {
      setWsStatus("standby");
    }

    return () => {
      closed = true;
      try {
        socket?.close();
      } catch {
        // ignore close errors
      }
    };
  }, [symbolsKey]);

  // Merge REST snapshot with any newer live WebSocket tick prices
  const stocks: CsxStockItem[] = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.allStocks.map((item) => {
      const override = liveOverrides[item.symbol];
      if (!override || override.at < snapshot.fetchedAt) return item;
      const signedChange = override.price - item.previousClose;
      const absChange = Math.abs(signedChange);
      const signedPercent = item.previousClose > 0 ? (signedChange / item.previousClose) * 100 : 0;
      const direction: CsxDirection = signedChange > 0 ? "up" : signedChange < 0 ? "down" : "equal";
      return {
        ...item,
        price: override.price,
        priceFormatted: Math.round(override.price).toLocaleString("en-US"),
        signedChange,
        absChange,
        signedPercent,
        absPercent: Math.abs(signedPercent),
        direction,
      };
    });
  }, [liveOverrides, snapshot]);

  // Market breadth & top movers summary
  const summary = useMemo(() => {
    const mainCount = stocks.filter((s) => s.board === "main").length;
    const growthCount = stocks.filter((s) => s.board === "growth").length;
    const up = stocks.filter((s) => s.direction === "up");
    const down = stocks.filter((s) => s.direction === "down");
    const equal = stocks.filter((s) => s.direction === "equal");
    const topGainer = [...up].sort((a, b) => b.signedPercent - a.signedPercent)[0] ?? null;
    const topLoser = [...down].sort((a, b) => a.signedPercent - b.signedPercent)[0] ?? null;
    return {
      total: stocks.length,
      mainCount,
      growthCount,
      upCount: up.length,
      downCount: down.length,
      equalCount: equal.length,
      topGainer,
      topLoser,
    };
  }, [stocks]);

  // Filter & sort stocks
  const visibleStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = stocks.filter((stock) => {
      if (boardFilter !== "all" && stock.board !== boardFilter) return false;
      if (directionFilter !== "all" && stock.direction !== directionFilter) return false;
      if (!q) return true;
      return (
        stock.symbol.toLowerCase().includes(q)
        || stock.companyName.toLowerCase().includes(q)
        || stock.sector.toLowerCase().includes(q)
        || stock.icode.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    switch (sortBy) {
      case "gainers":
        sorted.sort((a, b) => b.signedPercent - a.signedPercent || b.signedChange - a.signedChange);
        break;
      case "losers":
        sorted.sort((a, b) => a.signedPercent - b.signedPercent || a.signedChange - b.signedChange);
        break;
      case "price_desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "price_asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "symbol":
        sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
        break;
      default:
        sorted.sort((a, b) => a.orderIndex - b.orderIndex);
        break;
    }
    return sorted;
  }, [boardFilter, directionFilter, searchQuery, sortBy, stocks]);

  const selectedStock = useMemo(
    () => stocks.find((s) => s.symbol === selectedSymbol) ?? null,
    [selectedSymbol, stocks],
  );

  const handleCopyShareLink = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  }, []);

  const updatedLabel = useMemo(() => {
    if (snapshot?.timestamp) {
      const parsed = new Date(snapshot.timestamp);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleTimeString("en-US", {
          timeZone: "Asia/Phnom_Penh",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });
      }
    }
    if (snapshot?.fetchedAt) {
      return new Date(snapshot.fetchedAt).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    }
    return "—";
  }, [snapshot?.fetchedAt, snapshot?.timestamp]);

  return (
    <main className="csx-page">
      <div className="csx-container">
        {/* 1. Executive CSX Exchange Top Bar */}
        <header className="csx-header glass">
          <div className="csx-brand-cluster">
            <span className="csx-emblem">
              <CsxExchangeEmblem />
            </span>
            <div className="min-w-0">
              <div className="csx-title-row">
                <h1>CSX Live Stock Board</h1>
                <span className="csx-session-pill" data-open={session.isOpen ? "true" : "false"}>
                  <i aria-hidden="true" />
                  {session.label}
                </span>
                {wsStatus === "live" && (
                  <span className="csx-ws-pill" title="Connected to CSX live WebSocket stream">
                    <Radio aria-hidden="true" size={12} />
                    WS Live
                  </span>
                )}
              </div>
              <p className="csx-subtitle">
                Cambodia Securities Exchange · Main &amp; Growth Board (KHR) · {session.ictDate}
              </p>
            </div>
          </div>

          <div className="csx-header-actions">
            <div className="csx-clock-pill" title={session.detail}>
              <Clock3 aria-hidden="true" size={14} />
              <span className="tabular-nums">{session.ictTime}</span>
            </div>
            <button
              aria-label="Copy shareable link for team"
              className="csx-action-btn"
              onClick={() => void handleCopyShareLink()}
              type="button"
            >
              {copiedLink ? <Check aria-hidden="true" size={15} /> : <Share2 aria-hidden="true" size={15} />}
              <span>{copiedLink ? "Link Copied" : "Share"}</span>
            </button>
            <button
              aria-label="Refresh CSX stock prices"
              className="csx-icon-btn"
              disabled={snapshotQuery.isFetching}
              onClick={() => void snapshotQuery.refetch()}
              title="Refresh prices"
              type="button"
            >
              <RefreshCw
                aria-hidden="true"
                className={snapshotQuery.isFetching ? "csx-spin" : undefined}
                size={16}
              />
            </button>
            <ThemePicker />
          </div>
        </header>

        {/* 2. Bento Market Overview KPI Strip */}
        <section aria-label="CSX market overview" className="csx-kpi-strip">
          {/* Breadth Card */}
          <article className="csx-kpi-card glass">
            <div className="csx-kpi-head">
              <span>Market Breadth</span>
              <Activity aria-hidden="true" size={15} />
            </div>
            <div className="csx-breadth-nums tabular-nums">
              <span className="is-up">▲ {summary.upCount}</span>
              <span className="is-flat">• {summary.equalCount}</span>
              <span className="is-down">▼ {summary.downCount}</span>
            </div>
            <div aria-hidden="true" className="csx-breadth-bar">
              <span
                className="is-up"
                style={{ width: `${summary.total ? (summary.upCount / summary.total) * 100 : 0}%` }}
              />
              <span
                className="is-flat"
                style={{ width: `${summary.total ? (summary.equalCount / summary.total) * 100 : 0}%` }}
              />
              <span
                className="is-down"
                style={{ width: `${summary.total ? (summary.downCount / summary.total) * 100 : 0}%` }}
              />
            </div>
          </article>

          {/* Top Gainer Card */}
          <button
            className="csx-kpi-card csx-kpi-interactive glass"
            disabled={!summary.topGainer}
            onClick={() => summary.topGainer && setSelectedSymbol(summary.topGainer.symbol)}
            type="button"
          >
            <div className="csx-kpi-head">
              <span>Top Gainer</span>
              <TrendingUp aria-hidden="true" className="is-up" size={15} />
            </div>
            {summary.topGainer ? (
              <>
                <div className="csx-kpi-mover">
                  <strong>{summary.topGainer.symbol}</strong>
                  <span className="csx-change-pill" data-dir="up">
                    {formatSignedPct(summary.topGainer.signedPercent)}
                  </span>
                </div>
                <p className="csx-kpi-sub tabular-nums">
                  {formatKhr(summary.topGainer.price)} ({formatSignedKhr(summary.topGainer.signedChange)})
                </p>
              </>
            ) : (
              <p className="csx-kpi-sub">No gainers today</p>
            )}
          </button>

          {/* Top Decliner Card */}
          <button
            className="csx-kpi-card csx-kpi-interactive glass"
            disabled={!summary.topLoser}
            onClick={() => summary.topLoser && setSelectedSymbol(summary.topLoser.symbol)}
            type="button"
          >
            <div className="csx-kpi-head">
              <span>Top Decliner</span>
              <TrendingDown aria-hidden="true" className="is-down" size={15} />
            </div>
            {summary.topLoser ? (
              <>
                <div className="csx-kpi-mover">
                  <strong>{summary.topLoser.symbol}</strong>
                  <span className="csx-change-pill" data-dir="down">
                    {formatSignedPct(summary.topLoser.signedPercent)}
                  </span>
                </div>
                <p className="csx-kpi-sub tabular-nums">
                  {formatKhr(summary.topLoser.price)} ({formatSignedKhr(summary.topLoser.signedChange)})
                </p>
              </>
            ) : (
              <p className="csx-kpi-sub">No decliners today</p>
            )}
          </button>

          {/* Feed Status & Board Count Card */}
          <article className="csx-kpi-card glass">
            <div className="csx-kpi-head">
              <span>Listed Equities</span>
              <ChartNoAxesCombined aria-hidden="true" size={15} />
            </div>
            <div className="csx-kpi-mover">
              <strong className="tabular-nums">{summary.total || "—"}</strong>
              <span className="csx-board-meta">
                {summary.mainCount} Main · {summary.growthCount} Growth
              </span>
            </div>
            <p className="csx-kpi-sub tabular-nums">
              Updated {updatedLabel} · Auto 15s
            </p>
          </article>
        </section>

        {/* 3. Controls & Filter Command Strip */}
        <section aria-label="Filter and search CSX stocks" className="csx-controls glass">
          <div className="csx-controls-top">
            <div aria-label="Board filter" className="csx-board-tabs" role="tablist">
              {([
                { id: "all", label: "All Boards", count: summary.total },
                { id: "main", label: "Main Board", count: summary.mainCount },
                { id: "growth", label: "Growth Board", count: summary.growthCount },
              ] as const).map((tab) => (
                <button
                  aria-selected={boardFilter === tab.id}
                  className="csx-board-tab"
                  data-active={boardFilter === tab.id ? "true" : "false"}
                  key={tab.id}
                  onClick={() => setBoardFilter(tab.id)}
                  role="tab"
                  type="button"
                >
                  <span>{tab.label}</span>
                  <small className="tabular-nums">{tab.count}</small>
                </button>
              ))}
            </div>

            <div className="csx-search-wrap">
              <Search aria-hidden="true" className="csx-search-icon" size={16} />
              <input
                aria-label="Search by symbol, company, sector, or ISIN"
                className="csx-search-input"
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PWSA, ABC, PAS, ISIN..."
                type="search"
                value={searchQuery}
              />
              {searchQuery && (
                <button
                  aria-label="Clear search"
                  className="csx-search-clear"
                  onClick={() => setSearchQuery("")}
                  type="button"
                >
                  <X aria-hidden="true" size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="csx-controls-bottom">
            <div aria-label="Price direction filter" className="csx-dir-pills" role="group">
              {([
                { id: "all", label: "All" },
                { id: "up", label: "Gainers" },
                { id: "down", label: "Losers" },
                { id: "equal", label: "Unchanged" },
              ] as const).map((pill) => (
                <button
                  aria-pressed={directionFilter === pill.id}
                  className="csx-dir-pill"
                  data-active={directionFilter === pill.id ? "true" : "false"}
                  data-dir={pill.id}
                  key={pill.id}
                  onClick={() => setDirectionFilter(pill.id)}
                  type="button"
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="csx-view-tools">
              <select
                aria-label="Sort stocks"
                className="csx-sort-select"
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                value={sortBy}
              >
                <option value="default">Sort: Board Order</option>
                <option value="gainers">Sort: Top Gainers %</option>
                <option value="losers">Sort: Top Losers %</option>
                <option value="price_desc">Sort: Highest Price</option>
                <option value="price_asc">Sort: Lowest Price</option>
                <option value="symbol">Sort: Ticker A–Z</option>
              </select>

              <div aria-label="Layout view mode" className="csx-view-switch" role="group">
                <button
                  aria-label="Table view"
                  aria-pressed={viewMode === "table"}
                  data-active={viewMode === "table" ? "true" : "false"}
                  onClick={() => setViewMode("table")}
                  type="button"
                >
                  <Rows3 aria-hidden="true" size={15} />
                </button>
                <button
                  aria-label="Card grid view"
                  aria-pressed={viewMode === "cards"}
                  data-active={viewMode === "cards" ? "true" : "false"}
                  onClick={() => setViewMode("cards")}
                  type="button"
                >
                  <Grid2X2 aria-hidden="true" size={15} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Error Banner if Feed Temporarily Unavailable */}
        {snapshotQuery.isError && (
          <div className="csx-error-banner" role="alert">
            <div>
              <strong>Unable to load live CSX prices</strong>
              <p>
                {snapshotQuery.error instanceof Error
                  ? snapshotQuery.error.message
                  : "CSX API is currently unreachable. Please retry in a moment."}
              </p>
            </div>
            <button
              className="csx-retry-btn"
              onClick={() => void snapshotQuery.refetch()}
              type="button"
            >
              <RefreshCw aria-hidden="true" size={14} />
              Retry
            </button>
          </div>
        )}

        {/* 5. Selected Stock Quick-Inspect Panel */}
        {selectedStock && (
          <section aria-label={`${selectedStock.symbol} details`} className="csx-inspect-card glass">
            <div className="csx-inspect-head">
              <div className="csx-inspect-title">
                <span className="csx-ticker-badge" data-board={selectedStock.board}>
                  {selectedStock.symbol}
                </span>
                <div>
                  <h2>{selectedStock.companyName}</h2>
                  <p>
                    {selectedStock.board === "main" ? "Main Board" : "Growth Board"} · {selectedStock.sector} · ISIN{" "}
                    <code className="tabular-nums">{selectedStock.icode || "—"}</code>
                  </p>
                </div>
              </div>
              <button
                aria-label="Close stock details"
                className="csx-icon-btn"
                onClick={() => setSelectedSymbol(null)}
                type="button"
              >
                <X aria-hidden="true" size={16} />
              </button>
            </div>

            <div className="csx-inspect-metrics tabular-nums">
              <div>
                <span>Current Price</span>
                <strong>{formatKhr(selectedStock.price)}</strong>
              </div>
              <div>
                <span>Previous Close</span>
                <strong>{formatKhr(selectedStock.previousClose)}</strong>
              </div>
              <div>
                <span>Day Change</span>
                <strong data-dir={selectedStock.direction}>
                  {formatSignedKhr(selectedStock.signedChange)} ({formatSignedPct(selectedStock.signedPercent)})
                </strong>
              </div>
              <div className="csx-inspect-cta-cell">
                <a
                  className="csx-trade-link"
                  href="https://trade.csx.com.kh"
                  rel="noreferrer"
                  target="_blank"
                >
                  <span>Open CSX Chart</span>
                  <ExternalLink aria-hidden="true" size={14} />
                </a>
              </div>
            </div>
          </section>
        )}

        {/* 6. Main Stock Board (Skeleton / Table View / Card Grid View) */}
        {snapshotQuery.isPending && !snapshot ? (
          <section aria-busy="true" className="csx-skeleton-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div className="csx-skeleton-row skeleton" key={idx} />
            ))}
          </section>
        ) : visibleStocks.length === 0 ? (
          <section className="csx-empty glass">
            <p>No CSX stocks match your current filter.</p>
            <button
              className="csx-retry-btn"
              onClick={() => {
                setBoardFilter("all");
                setDirectionFilter("all");
                setSearchQuery("");
              }}
              type="button"
            >
              Reset Filters
            </button>
          </section>
        ) : viewMode === "table" ? (
          <section aria-label="CSX live stock table" className="csx-table-shell glass">
            <div className="csx-table-scroll">
              <table className="csx-table">
                <thead>
                  <tr>
                    <th scope="col">Stock / Company</th>
                    <th scope="col">Board</th>
                    <th className="is-num" scope="col">Last Price (KHR)</th>
                    <th className="is-num" scope="col">Change (KHR)</th>
                    <th className="is-num" scope="col">% Change</th>
                    <th className="csx-col-isin" scope="col">ISIN</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStocks.map((stock, idx) => (
                    <tr
                      className="csx-row stagger-slide-item"
                      data-flash={flashMap[stock.symbol]}
                      data-selected={selectedSymbol === stock.symbol ? "true" : "false"}
                      key={stock.symbol}
                      onClick={() =>
                        setSelectedSymbol((prev) => (prev === stock.symbol ? null : stock.symbol))
                      }
                      style={{ "--stagger": Math.min(idx, 7) } as React.CSSProperties}
                    >
                      <td>
                        <div className="csx-stock-cell">
                          <span className="csx-ticker-badge" data-board={stock.board}>
                            {stock.symbol}
                          </span>
                          <div className="min-w-0">
                            <strong className="csx-company-name">{stock.companyName}</strong>
                            <small className="csx-sector-label">{stock.sector}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="csx-board-tag" data-board={stock.board}>
                          {stock.board === "main" ? "Main" : "Growth"}
                        </span>
                      </td>
                      <td className="is-num tabular-nums">
                        <strong className="csx-price-num">{formatKhr(stock.price)}</strong>
                      </td>
                      <td className="is-num tabular-nums">
                        <span className="csx-change-text" data-dir={stock.direction}>
                          {formatSignedKhr(stock.signedChange)}
                        </span>
                      </td>
                      <td className="is-num tabular-nums">
                        <span className="csx-change-pill" data-dir={stock.direction}>
                          {stock.direction === "up" ? (
                            <ArrowUpRight aria-hidden="true" size={13} />
                          ) : stock.direction === "down" ? (
                            <ArrowDownRight aria-hidden="true" size={13} />
                          ) : null}
                          {formatSignedPct(stock.signedPercent)}
                        </span>
                      </td>
                      <td className="csx-col-isin tabular-nums">
                        <code>{stock.icode || "—"}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section aria-label="CSX live stock cards" className="csx-card-grid">
            {visibleStocks.map((stock, idx) => (
              <button
                className="csx-stock-card glass stagger-slide-item"
                data-dir={stock.direction}
                data-flash={flashMap[stock.symbol]}
                data-selected={selectedSymbol === stock.symbol ? "true" : "false"}
                key={stock.symbol}
                onClick={() =>
                  setSelectedSymbol((prev) => (prev === stock.symbol ? null : stock.symbol))
                }
                style={{ "--stagger": Math.min(idx, 7) } as React.CSSProperties}
                type="button"
              >
                <div className="csx-card-top">
                  <span className="csx-ticker-badge" data-board={stock.board}>
                    {stock.symbol}
                  </span>
                  <span className="csx-board-tag" data-board={stock.board}>
                    {stock.board === "main" ? "Main Board" : "Growth Board"}
                  </span>
                </div>
                <strong className="csx-card-company">{stock.companyName}</strong>
                <span className="csx-card-sector">{stock.sector}</span>
                <div className="csx-card-bottom tabular-nums">
                  <strong className="csx-card-price">{formatKhr(stock.price)}</strong>
                  <span className="csx-change-pill" data-dir={stock.direction}>
                    {stock.direction === "up" ? (
                      <ArrowUpRight aria-hidden="true" size={13} />
                    ) : stock.direction === "down" ? (
                      <ArrowDownRight aria-hidden="true" size={13} />
                    ) : null}
                    {formatSignedPct(stock.signedPercent)}
                  </span>
                </div>
                <div className="csx-card-foot tabular-nums">
                  <span data-dir={stock.direction}>{formatSignedKhr(stock.signedChange)}</span>
                  <code>{stock.icode || "—"}</code>
                </div>
              </button>
            ))}
          </section>
        )}

        {/* 7. Clean Exchange Footer */}
        <footer className="csx-footer">
          <div className="csx-footer-left">
            <span>
              Source: Cambodia Securities Exchange (CSX) ·{" "}
              {snapshot?.source === "direct" ? "Direct Feed" : snapshot?.source === "proxy" ? "Live Relay" : "Live Feed"}
            </span>
            <span>All prices quoted in Cambodian Riel (KHR ៛)</span>
          </div>
          <div className="csx-footer-actions">
            <button
              className="csx-footer-link"
              onClick={() => void handleCopyShareLink()}
              type="button"
            >
              <Copy aria-hidden="true" size={13} />
              <span>{copiedLink ? "Copied URL!" : "Copy Team URL"}</span>
            </button>
            <a
              className="csx-footer-link"
              href="https://csx.com.kh"
              rel="noreferrer"
              target="_blank"
            >
              <span>csx.com.kh</span>
              <ExternalLink aria-hidden="true" size={13} />
            </a>
          </div>
        </footer>
      </div>
    </main>
  );
}
