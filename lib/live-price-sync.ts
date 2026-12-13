/**
 * Sends the live price to the backend, politely.
 *
 * Every phone that has the app open could do this, so it must stay cheap for the phone, the network
 * and the server:
 *  - at most one request per interval, shared by every tab of the same browser (Web Locks + storage),
 *  - the first request is spread over the interval, so devices that opened at the same moment do not
 *    all call together,
 *  - when the server answers "not updated" (it already has a fresh price) or the call fails, the next
 *    attempt waits twice as long (up to a ceiling); after a successful update it returns to normal,
 *  - the lock is held for the whole request, so two tabs can never post at once.
 */
export interface PostResult {
  ok: boolean;
  data?: { updated?: boolean } | null;
}

export interface PriceSyncOptions {
  post: (price: number) => Promise<PostResult>;
  baseMs?: number;
  maxMs?: number;
  /** Random extra wait added to every interval, so devices drift apart. */
  jitterMs?: number;
  /** Delay before the very first attempt is allowed, as a fraction of `baseMs`. */
  initialSpread?: boolean;
  now?: () => number;
  random?: () => number;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  locks?: LockManager | undefined;
  storageKey?: string;
  lockName?: string;
}

export function createPriceSync({
  post,
  baseMs = 15_000,
  maxMs = 120_000,
  jitterMs = 3_000,
  initialSpread = true,
  now = Date.now,
  random = Math.random,
  storage = null,
  locks,
  storageKey = "helper-live-gold-price-next-update",
  lockName = "helper-live-gold-price-update",
}: PriceSyncOptions) {
  let intervalMs = baseMs;
  let nextAt = initialSpread ? now() + random() * baseMs : 0;
  let inFlight = false;

  const storedNextAt = () => {
    try {
      return Number(storage?.getItem(storageKey)) || 0;
    } catch {
      return 0;
    }
  };
  const storeNextAt = (value: number) => {
    nextAt = value;
    try {
      storage?.setItem(storageKey, String(value));
    } catch {
      // The in-memory schedule still protects this tab.
    }
  };

  async function attempt(price: number) {
    // Another tab may have posted, or asked everyone to wait, since this tab last looked.
    if (now() < Math.max(nextAt, storedNextAt())) return;
    inFlight = true;
    // Claim the slot first, so a second tab that checks while the request is running stays out.
    storeNextAt(now() + intervalMs);
    let updated = false;
    try {
      const result = await post(price);
      updated = result.ok && result.data?.updated !== false;
    } catch {
      updated = false;
    }
    intervalMs = updated ? baseMs : Math.min(intervalMs * 2, maxMs);
    storeNextAt(now() + intervalMs + random() * jitterMs);
    inFlight = false;
  }

  return {
    /** Offers the newest price. Posts it only if this device is due and no other tab is posting. */
    async offer(price: number): Promise<void> {
      if (inFlight || !Number.isFinite(price) || price <= 0) return;
      if (now() < Math.max(nextAt, storedNextAt())) return;
      if (locks) {
        try {
          await locks.request(lockName, { ifAvailable: true }, async (lock) => {
            if (lock) await attempt(price);
          });
          return;
        } catch {
          // Some WebViews throw SecurityError for Web Locks; fall back to local schedule.
        }
      }
      await attempt(price);
    },
    /** For tests. */
    get intervalMs() {
      return intervalMs;
    },
  };
}
