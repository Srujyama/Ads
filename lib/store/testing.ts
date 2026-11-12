import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Test scaffolding for anything that touches the store.
 *
 * Two rules it enforces, both of which a test would otherwise get wrong. It writes under the OS
 * temp directory, never `data/` — a test that appended to a real run file would be editing the
 * published record, which is the exact thing this store exists to make impossible. And it hands out
 * a stepped clock rather than `new Date()`, so a fixture's stored timestamps are reproducible and a
 * chain built twice is byte-identical.
 */
export function makeTempDataDir(): { dir: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "chosen-store-"));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/** A clock that advances one second per read, starting at the given instant. */
export function steppedClock(start = "2026-09-24T12:00:00.000Z", stepMs = 1000): () => Date {
  let value = Date.parse(start);
  return () => {
    const at = new Date(value);
    value += stepMs;
    return at;
  };
}
