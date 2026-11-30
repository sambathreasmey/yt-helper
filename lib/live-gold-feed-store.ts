/**
 * One shared live price connection for the whole app.
 *
 * The landing page, the Gold page and Live mode all want the same feed. Giving each its own
 * WebSocket would triple the battery, radio and CPU cost on a phone and make the third party's
 * server see several connections from one visitor. Instead every screen "acquires" this single
 * connection and gives it back when it is done:
 *
 *  - the first screen to acquire it opens the WebSocket,
 *  - later screens just share it,
 *  - when the last screen leaves, the socket stays open for a short grace period, so moving between
 *    screens (Gold page to Live mode and back) never closes and reopens it,
 *  - after the grace period with nobody using it, the socket closes.
 */
import { LiveGoldFeed, type FeedState } from "@/lib/live-gold-feed";

export type LiveFeedListener = (state: FeedState) => void;

export interface LiveFeedStoreConfig {
  /** How often the shared feed reports a new price. Screens can slow this down for themselves. */
  throttleMs: number;
  /** How long the socket stays open after the last screen leaves. */
  graceMs: number;
  createFeed: (onChange: (state: FeedState) => void, throttleMs: number) => Pick<LiveGoldFeed, "start" | "stop">;
}

const defaultConfig: LiveFeedStoreConfig = {
  throttleMs: 250,
  graceMs: 4_000,
  createFeed: (onChange, throttleMs) => new LiveGoldFeed(onChange, { throttleMs }),
};

const idleState: FeedState = { status: "connecting", price: null, updatedAt: null };

let config = defaultConfig;
let state: FeedState = idleState;
let feed: Pick<LiveGoldFeed, "start" | "stop"> | null = null;
let subscribers = 0;
let closeTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<LiveFeedListener>();

/** A new connection starts without a price. Keep showing the last known one while it reconnects. */
function publish(incoming: FeedState) {
  state =
    incoming.price === null && state.price !== null
      ? { ...incoming, price: state.price, updatedAt: state.updatedAt }
      : incoming;
  listeners.forEach((listener) => listener(state));
}

function closeFeed() {
  closeTimer = undefined;
  if (subscribers > 0 || !feed) return;
  feed.stop();
  feed = null;
  // The last price stays, but it is no longer being updated.
  if (state.status === "live") publish({ ...state, status: "connecting" });
}

/** Joins the shared connection (opening it if needed). Call the returned function to leave. */
export function acquireLiveFeed(): () => void {
  subscribers += 1;
  clearTimeout(closeTimer);
  closeTimer = undefined;
  if (!feed) {
    feed = config.createFeed(publish, config.throttleMs);
    feed.start();
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    subscribers -= 1;
    if (subscribers === 0) closeTimer = setTimeout(closeFeed, config.graceMs);
  };
}

export function getLiveFeedState(): FeedState {
  return state;
}

export function subscribeLiveFeedState(listener: LiveFeedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: swap the socket factory and timings, or restore the defaults. */
export function configureLiveFeedStore(overrides?: Partial<LiveFeedStoreConfig>) {
  clearTimeout(closeTimer);
  feed?.stop();
  feed = null;
  subscribers = 0;
  state = idleState;
  listeners.clear();
  config = { ...defaultConfig, ...overrides };
}

/** For tests and diagnostics. */
export function getLiveFeedStats() {
  return { subscribers, open: feed !== null };
}
