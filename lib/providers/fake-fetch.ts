/**
 * A scripted `fetch` for the adapter tests.
 *
 * Adapters take `fetchImpl` as a dependency for exactly this: the tests must never make a network
 * call, and there is no SDK to mock because there is no SDK. This builds a real `Response`, so the
 * code under test exercises the real header lookup, the real `.text()`, the real JSON parse — the
 * places envelope parsing actually breaks — rather than a hand-shaped object that agrees with
 * whatever the adapter happens to do.
 *
 * Exported from the module (not hidden in a `.test.ts`) because the agents building the runner,
 * the canary series and the capture pipeline on top of these adapters need the same tool, and each
 * writing their own is how four subtly different fakes end up in one repo.
 */

import type { FetchLike } from "./types";

export type Exchange = {
  status?: number;
  /** Serialised to JSON. Use `text` instead to send a body that is deliberately not JSON. */
  body?: unknown;
  text?: string;
  headers?: Record<string, string>;
  /** Reject instead of responding, to exercise the network branch. */
  throws?: Error;
  /** Never respond; resolve only by abort, to exercise the timeout branch. */
  hang?: boolean;
};

export type FakeFetch = FetchLike & {
  calls: { url: string; init: RequestInit; json: Record<string, unknown> }[];
};

/**
 * Plays each exchange in order; once they run out the LAST one repeats. That is what a retry test
 * wants (three attempts against one scripted 429) and it means a test that scripts N exchanges and
 * gets N+1 calls is caught by asserting `calls.length`, not by an inscrutable failure inside the
 * fake.
 */
export function fakeFetch(...exchanges: Exchange[]): FakeFetch {
  if (exchanges.length === 0) throw new Error("fakeFetch needs at least one exchange");
  const calls: FakeFetch["calls"] = [];

  const impl: FetchLike = (url, init) => {
    const exchange = exchanges[Math.min(calls.length, exchanges.length - 1)]!;
    const raw = typeof init.body === "string" ? init.body : "";
    calls.push({ url, init, json: raw ? (JSON.parse(raw) as Record<string, unknown>) : {} });

    if (exchange.throws) return Promise.reject(exchange.throws);

    if (exchange.hang) {
      return new Promise((_resolve, reject) => {
        const signal = init.signal;
        if (!signal) return;
        const fail = () => {
          /* Node's fetch rejects an aborted request with a DOMException named AbortError; the name
             is the only part the adapter looks at, so the name is the part the fake has to get right. */
          const error = new Error("The operation was aborted.");
          error.name = "AbortError";
          reject(error);
        };
        if (signal.aborted) fail();
        else signal.addEventListener("abort", fail, { once: true });
      });
    }

    const payload = exchange.text ?? JSON.stringify(exchange.body ?? {});
    return Promise.resolve(
      new Response(payload, {
        status: exchange.status ?? 200,
        headers: { "content-type": "application/json", ...exchange.headers },
      }),
    );
  };

  return Object.assign(impl, { calls });
}

/** A clock that advances a fixed step per read, so latency assertions are exact. */
export function fakeClock(startMs = 1_000, stepMs = 25): () => number {
  let current = startMs - stepMs;
  return () => {
    current += stepMs;
    return current;
  };
}

/** Records the sleeps a retry loop asks for without spending them. */
export function fakeSleep(): { sleep: (ms: number) => Promise<void>; slept: number[] } {
  const slept: number[] = [];
  return {
    sleep: (ms: number) => {
      slept.push(ms);
      return Promise.resolve();
    },
    slept,
  };
}
