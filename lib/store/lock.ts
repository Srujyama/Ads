import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
import { hostname } from "node:os";

/**
 * ONE WRITER PER RUN.
 *
 * Two processes appending to the same run file is not a lost-update problem, it is a forgery
 * problem. Each writer computes the next chain link from the head it holds in memory, so
 * interleaved appends produce two records claiming the same sequence and two links that follow the
 * same predecessor. The file then fails verification in a way that is indistinguishable from
 * someone editing it — and the true explanation ("a second wave was started in another terminal")
 * is unrecoverable after the fact. Refusing to open is the only outcome that keeps the audit trail
 * meaningful.
 *
 * The lock is advisory and local: a file with the holder's pid in it. That is enough for the
 * failure that actually happens here, which is a person, not a cluster. It would not survive two
 * machines sharing the directory over a network filesystem, and this is not the mechanism to reach
 * for if that day comes.
 */

export type LockInfo = {
  runId: string;
  pid: number;
  host: string;
  acquiredAt: string;
};

export class RunLockedError extends Error {
  readonly holder: LockInfo | null;
  constructor(runId: string, holder: LockInfo | null) {
    const by = holder ? `pid ${holder.pid} on ${holder.host} since ${holder.acquiredAt}` : "an unknown process";
    super(
      `Run ${runId} is already open for writing by ${by}. ` +
        `Two writers would interleave the hash chain and make the file unverifiable.`,
    );
    this.name = "RunLockedError";
    this.holder = holder;
  }
}

function readLock(path: string): LockInfo | null {
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as LockInfo;
    return typeof parsed.pid === "number" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Is the recorded holder still running?
 *
 * Only answerable for our own host — a pid from another machine tells us nothing, so a foreign lock
 * is treated as live. Erring toward "still held" costs an operator one manual delete; erring the
 * other way costs a corrupted chain.
 */
function holderIsAlive(holder: LockInfo): boolean {
  if (holder.host !== hostname()) return true;
  try {
    /* Signal 0 performs the permission and existence check without delivering anything. */
    process.kill(holder.pid, 0);
    return true;
  } catch (error) {
    /* EPERM means it exists and belongs to someone else, which still counts as alive. */
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function acquireRunLock(
  path: string,
  runId: string,
  options: { now?: () => Date } = {},
): () => void {
  const now = options.now ?? (() => new Date());
  const info: LockInfo = { runId, pid: process.pid, host: hostname(), acquiredAt: now().toISOString() };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      /* "wx" is the atomic part: it fails if the file exists, so two racing writers cannot both
         believe they created it. */
      const handle = openSync(path, "wx");
      writeSync(handle, JSON.stringify(info));
      closeSync(handle);
      return () => releaseRunLock(path, info);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const holder = readLock(path);
      if (holder && holderIsAlive(holder)) throw new RunLockedError(runId, holder);
      /* A lock left by a killed process. Its owner is gone, so the file it was guarding is already
         being repaired by the truncation recovery on open; taking the lock is safe. */
      try {
        unlinkSync(path);
      } catch {
        /* Someone else cleaned it up first; the next attempt will either win or find their lock. */
      }
    }
  }
  throw new RunLockedError(runId, readLock(path));
}

function releaseRunLock(path: string, info: LockInfo): void {
  /* Only remove OUR lock. If a stale-lock sweep handed it to someone else while we were slow, their
     lock must survive our release — deleting it would let a third writer in. */
  const holder = readLock(path);
  if (holder && (holder.pid !== info.pid || holder.acquiredAt !== info.acquiredAt)) return;
  try {
    unlinkSync(path);
  } catch {
    /* Already gone. */
  }
}
