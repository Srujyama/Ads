import { createReadStream, existsSync } from "node:fs";

/**
 * Line iteration that keeps byte offsets, because the index stores them and a verifier cites them.
 *
 * `readline` would be shorter and cannot do this: it hands back strings with no idea where they
 * came from, and the resume index exists precisely so we can seek instead of re-reading. It also
 * cannot tell a complete last line from a truncated one, which is the failure this store has to
 * survive — a killed process leaves half a JSON object with no newline after it.
 */

export type RawLine = {
  /** Byte offset of the first character of the line. */
  offset: number;
  /** Bytes consumed including the newline, so `offset + byteLength` is the next line's offset. */
  byteLength: number;
  text: string;
  /**
   * False only for a trailing fragment with no newline. The writer appends `line + "\n"` in one
   * call, so an unterminated tail means the process died mid-write: the bytes are not a record and
   * must never be parsed into a half-record that looks like a capture.
   */
  terminated: boolean;
};

const NEWLINE = 0x0a;

export async function* iterateLines(path: string, startOffset = 0): AsyncGenerator<RawLine> {
  if (!existsSync(path)) return;

  const stream = createReadStream(path, { start: startOffset });
  let pending: Buffer = Buffer.alloc(0);
  let offset = startOffset;

  for await (const chunk of stream) {
    /* `pending` holds at most one partial line, so this concat is bounded by a record, not a file. */
    pending = pending.length === 0 ? (chunk as Buffer) : Buffer.concat([pending, chunk as Buffer]);

    let newline = pending.indexOf(NEWLINE);
    while (newline !== -1) {
      const consumed = newline + 1;
      yield {
        offset,
        byteLength: consumed,
        text: pending.subarray(0, newline).toString("utf8"),
        terminated: true,
      };
      offset += consumed;
      pending = pending.subarray(consumed);
      newline = pending.indexOf(NEWLINE);
    }
  }

  if (pending.length > 0) {
    yield {
      offset,
      byteLength: pending.length,
      text: pending.toString("utf8"),
      terminated: false,
    };
  }
}
