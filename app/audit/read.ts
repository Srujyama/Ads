import type { Audit } from "@/lib/audit/audit";

/**
 * Reading a log in the browser, a chunk at a time, so a file of any size can be counted and only
 * the counts stay in memory. Nothing here sends anything anywhere: the bytes go from the file to
 * the audit (lib/audit/audit.ts) and no further. The same audit runs on the command line in
 * tools/agent-audit.ts.
 */

/** The audit as createAudit makes it: give it lines, ask it for the count. */
export type Tally = { add(line: string): void; result(): Audit };

/** How far the reading has got: the lines handed to the audit, and the share of the file read. */
export type Progress = { lines: number; part: number };

/** A line with no line break in this many characters is not an access log; stop holding on to it. */
const LINE_MAX = 4 << 20;

/** Let the browser draw and take input between chunks. A message is not slowed down in a background tab the way a timer is. */
const breathe = () =>
  new Promise<void>((done) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      done();
    };
    c.port2.postMessage(null);
  });

/**
 * Read a log as a stream: count the bytes as they come off the file, unzip a .gz, decode, feed each
 * whole line to the audit and keep the unfinished last line for the next chunk. `tick` hears how
 * far it has got every 60ms or so, and answers false to stop; then this returns null.
 */
export async function readLog(blob: Blob, gz: boolean, tally: Tally, tick: (p: Progress) => boolean): Promise<Audit | null> {
  const size = blob.size;
  let bytes = 0;
  const counted = blob.stream().pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, out) {
        bytes += chunk.byteLength;
        out.enqueue(chunk);
      },
    }),
  );
  const raw = gz && typeof DecompressionStream !== "undefined" ? counted.pipeThrough(new DecompressionStream("gzip")) : counted;
  const reader = raw.pipeThrough(new TextDecoderStream()).getReader();
  const part = () => (size > 0 ? Math.min(1, bytes / size) : 1);

  let tail = "";
  let lines = 0;
  let paused = performance.now();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = tail + value;
    let from = 0;
    for (let nl = text.indexOf("\n"); nl !== -1; nl = text.indexOf("\n", from)) {
      tally.add(text.charCodeAt(nl - 1) === 13 ? text.slice(from, nl - 1) : text.slice(from, nl));
      lines++;
      from = nl + 1;
    }
    tail = text.slice(from);
    if (tail.length > LINE_MAX) {
      tally.add(tail.slice(0, 4096));
      lines++;
      tail = "";
    }
    if (performance.now() - paused > 60) {
      if (!tick({ lines, part: part() })) {
        await reader.cancel();
        return null;
      }
      await breathe();
      paused = performance.now();
    }
  }
  if (tail) {
    tally.add(tail.endsWith("\r") ? tail.slice(0, -1) : tail);
    lines++;
  }
  if (!tick({ lines, part: 1 })) return null;
  return tally.result();
}
