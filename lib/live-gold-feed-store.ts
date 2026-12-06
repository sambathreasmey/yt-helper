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
import { LivePlatinumFeed, type PlatinumFeedState } from "@/lib/live-platinum-feed";

export type LiveFeedListener = (state: FeedState) => void;
type FeedController = { start: () => void; stop: () => void };

export interface LiveFeedStoreConfig {
  /** How often the shared feed reports a new price. Screens can slow this down for themselves. */
  throttleMs: number;
  /** How long the socket stays open after the last screen leaves. */
  graceMs: number;
  createFeed: (onChange: (state: FeedState) => void, throttleMs: number) => FeedController;
  createPlatinumFeed: (onChange: (state: PlatinumFeedState) => void) => FeedController;
}

const defaultConfig: LiveFeedStoreConfig = {
  throttleMs: 250,
  graceMs: 4_000,
  createFeed: (onChange, throttleMs) => new LiveGoldFeed(onChange, { throttleMs }),
  createPlatinumFeed: (onChange) => new LivePlatinumFeed(onChange),
};

const idleState: FeedState = {
  status: "connecting",
  price: null,
  silverOuncePrice: null,
  silverUpdatedAt: null,
  platinumOuncePrice: null,
  platinumUpdatedAt: null,
  platinumStatus: "connecting",
  updatedAt: null,
};

let config = defaultConfig;
let state: FeedState = idleState;
let feed: FeedController | null = null;
let platinumFeed: FeedController | null = null;
let subscribers = 0;
let platinumSubscribers = 0;
let closeTimer: ReturnType<typeof setTimeout> | undefined;
let platinumCloseTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<LiveFeedListener>();

/** Keep independent feed state when the primary gold/silver socket reports a new tick. */
function publish(incoming: FeedState) {
  state = {
    ...incoming,
    price: incoming.price ?? state.price,
    silverOuncePrice: incoming.silverOuncePrice ?? state.silverOuncePrice,
    silverUpdatedAt: incoming.silverUpdatedAt ?? state.silverUpdatedAt,
    updatedAt: incoming.updatedAt ?? state.updatedAt,
    platinumOuncePrice: state.platinumOuncePrice,
    platinumUpdatedAt: state.platinumUpdatedAt,
    platinumStatus: state.platinumStatus,
  };
  listeners.forEach((listener) => listener(state));
}

function publishPlatinum(incoming: PlatinumFeedState) {
  state = { ...state, ...incoming };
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

function closePlatinumFeed() {
  platinumCloseTimer = undefined;
  if (platinumSubscribers > 0 || !platinumFeed) return;
  platinumFeed.stop();
  platinumFeed = null;
  publishPlatinum({ ...state, platinumStatus: "connecting" });
}

/** Joins the shared feed. Request the separate platinum socket only on screens that display it. */
export function acquireLiveFeed(includePlatinum = false): () => void {
  subscribers += 1;
  clearTimeout(closeTimer);
  closeTimer = undefined;
  if (!feed) {
    feed = config.createFeed(publish, config.throttleMs);
    feed.start();
  }
  if (includePlatinum) {
    platinumSubscribers += 1;
    clearTimeout(platinumCloseTimer);
    platinumCloseTimer = undefined;
    if (!platinumFeed) {
      platinumFeed = config.createPlatinumFeed(publishPlatinum);
      platinumFeed.start();
    }
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    subscribers -= 1;
    if (includePlatinum) {
      platinumSubscribers -= 1;
      if (platinumSubscribers === 0) {
        platinumCloseTimer = setTimeout(closePlatinumFeed, config.graceMs);
      }
    }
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
  clearTimeout(platinumCloseTimer);
  feed?.stop();
  platinumFeed?.stop();
  feed = null;
  platinumFeed = null;
  subscribers = 0;
  platinumSubscribers = 0;
  state = idleState;
  listeners.clear();
  config = { ...defaultConfig, ...overrides };
}

/** For tests and diagnostics. */
export function getLiveFeedStats() {
  return { subscribers, open: feed !== null, platinumSubscribers, platinumOpen: platinumFeed !== null };
}
