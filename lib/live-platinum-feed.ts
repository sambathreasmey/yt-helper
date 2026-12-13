import type { FeedStatus } from "@/lib/live-gold-feed";

const FEED_URL = "wss://chart-data.bullionvault.com/price_feed";
const GRAMS_PER_TROY_OUNCE = 31.1034768;
const SOCKJS_BASE = "abcdefghijklmnopqrstuvwxyz0123456789";

export interface PlatinumFeedState {
  platinumOuncePrice: number | null;
  platinumUpdatedAt: number | null;
  platinumStatus: FeedStatus;
}

function randomSessionId() {
  return Array.from({ length: 8 }, () => SOCKJS_BASE[Math.floor(Math.random() * SOCKJS_BASE.length)]).join("");
}

function validPricePerKg(value: unknown): number | null {
  const price = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(price) || price <= 0) return null;
  return Math.round(((price * GRAMS_PER_TROY_OUNCE) / 1000) * 1e6) / 1e6;
}

function safeSend(socket: WebSocket, payload: string) {
  if (socket.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(payload);
  } catch {
    // Socket may have transitioned to CLOSING/CLOSED mid-frame.
  }
}

function parseStompMessage(frame: string): { destination: string; body: unknown } | null {
  const divider = frame.indexOf("\n\n");
  if (!frame.startsWith("MESSAGE\n") || divider < 0) return null;
  const headers = frame.slice(0, divider);
  const destination = headers.match(/(?:^|\n)destination:([^\n]+)/)?.[1];
  if (!destination) return null;
  const rawBody = frame.slice(divider + 2).replace(/\u0000$/, "");
  try {
    return { destination, body: JSON.parse(rawBody) as unknown };
  } catch {
    return null;
  }
}

function pricePerKgFromBody(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const quote = body as Record<string, unknown>;
  if (quote.securityId && quote.securityId !== "PTX") return null;
  if (Array.isArray(quote.prices)) {
    const latest = quote.prices[0];
    if (latest && typeof latest === "object") {
      return validPricePerKg((latest as Record<string, unknown>).latestPrice);
    }
  }
  return validPricePerKg(quote.latestPrice ?? quote.price ?? quote.currentPrice ?? quote.value);
}

export class LivePlatinumFeed {
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private connectionTimer: ReturnType<typeof setTimeout> | undefined;
  private heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  private quoteTimer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  private running = false;
  private currentPrice: number | null = null;
  private currentUpdatedAt: number | null = null;

  constructor(
    private readonly onChange: (state: PlatinumFeedState) => void,
    private readonly createSocket: (url: string) => WebSocket = (url) => new WebSocket(url),
  ) {}

  start() {
    if (this.running) return;
    this.running = true;
    this.connect();
  }

  stop() {
    this.running = false;
    this.attempt = 0;
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.connectionTimer);
    clearTimeout(this.quoteTimer);
    clearInterval(this.heartbeatTimer);
    this.reconnectTimer = undefined;
    this.connectionTimer = undefined;
    this.quoteTimer = undefined;
    this.heartbeatTimer = undefined;
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      try {
        socket.close();
      } catch {
        // The socket may already be closed.
      }
    }
  }

  private publish(platinumStatus: FeedStatus, price?: number) {
    if (price !== undefined) {
      this.currentPrice = price;
      this.currentUpdatedAt = Date.now();
      clearTimeout(this.quoteTimer);
      this.quoteTimer = setTimeout(() => {
        if (!this.running) return;
        const staleSocket = this.socket;
        if (staleSocket) {
          try {
            staleSocket.close();
          } catch {
            this.publish("failed");
            this.scheduleRetry();
          }
        } else {
          this.publish("failed");
          this.scheduleRetry();
        }
      }, 60_000);
    }
    this.onChange({
      platinumOuncePrice: this.currentPrice,
      platinumUpdatedAt: this.currentUpdatedAt,
      platinumStatus,
    });
  }

  private connect() {
    if (!this.running) return;
    this.publish("connecting");
    const server = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
    const session = randomSessionId();
    let socket: WebSocket;
    try {
      socket = this.createSocket(`${FEED_URL}/${server}/${session}/websocket`);
    } catch {
      this.publish("failed");
      this.scheduleRetry();
      return;
    }
    this.socket = socket;
    let historySubscription = false;
    this.connectionTimer = setTimeout(() => {
      if (this.socket === socket) socket.close();
    }, 15_000);

    socket.onmessage = (event: MessageEvent) => {
      const raw = typeof event.data === "string" ? event.data : "";
      if (raw === "o") {
        safeSend(socket, JSON.stringify([
          "CONNECT\naccept-version:1.2,1.1,1.0\nheart-beat:10000,10000\n\n\u0000",
        ]));
        return;
      }
      if (!raw.startsWith("a")) return;
      let frames: unknown;
      try {
        frames = JSON.parse(raw.slice(1));
      } catch {
        return;
      }
      if (!Array.isArray(frames)) return;
      for (const value of frames) {
        if (typeof value !== "string") continue;
        if (value.startsWith("CONNECTED")) {
          clearTimeout(this.connectionTimer);
          this.connectionTimer = undefined;
          this.attempt = 0;
          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = setInterval(() => {
            if (this.socket === socket) {
              safeSend(socket, JSON.stringify(["\n"]));
            }
          }, 10_000);
          safeSend(socket, JSON.stringify(["SUBSCRIBE\nid:sub-ptx-history\ndestination:/t/PTX/USD/14400\n\n\u0000"]));
        }
        const message = parseStompMessage(value);
        if (!message) continue;
        const pricePerKg = pricePerKgFromBody(message.body);
        if (pricePerKg !== null) {
          this.publish("live", pricePerKg);
          if (message.destination.endsWith("/14400") && !historySubscription) {
            historySubscription = true;
            safeSend(socket, JSON.stringify(["UNSUBSCRIBE\nid:sub-ptx-history\n\n\u0000"]));
            safeSend(socket, JSON.stringify(["SUBSCRIBE\nid:sub-ptx-live\ndestination:/t/PTX/USD\n\n\u0000"]));
          }
        }
      }
    };

    socket.onerror = () => socket.close();
    socket.onclose = () => {
      clearTimeout(this.connectionTimer);
      clearTimeout(this.quoteTimer);
      clearInterval(this.heartbeatTimer);
      this.connectionTimer = undefined;
      this.quoteTimer = undefined;
      this.heartbeatTimer = undefined;
      if (this.socket === socket) this.socket = null;
      if (!this.running) return;
      this.publish("failed");
      this.scheduleRetry();
    };
  }

  private scheduleRetry() {
    if (!this.running) return;
    const delay = Math.min(1_000 * 2 ** this.attempt, 30_000);
    this.attempt += 1;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }
}
