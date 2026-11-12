import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { iterateLines } from "./lines";
import { makeTempDataDir } from "./testing";

describe("iterateLines", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(() => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
  });
  afterEach(() => cleanup());

  const write = (name: string, content: string) => {
    const path = join(dir, name);
    writeFileSync(path, content, "utf8");
    return path;
  };

  const drain = async (path: string, start = 0) => {
    const out = [];
    for await (const line of iterateLines(path, start)) out.push(line);
    return out;
  };

  it("reports byte offsets, not character offsets", async () => {
    /* The resume index seeks with these numbers. A UTF-16 length would put the cursor mid-character
       on any run containing a non-ASCII response, which is most of them. */
    const path = write("multibyte.jsonl", '{"a":"héllo ☃"}\n{"b":2}\n');
    const lines = await drain(path);
    expect(lines.map((line) => line.offset)).toEqual([0, Buffer.byteLength('{"a":"héllo ☃"}\n')]);
    expect(lines[1]?.text).toBe('{"b":2}');
  });

  it("reassembles a line longer than the read buffer", async () => {
    /* A Sonar response with its full provider envelope comfortably exceeds the 64 KiB stream chunk,
       so a line is routinely split across reads. */
    const long = "x".repeat(300_000);
    const path = write("long.jsonl", `{"t":"${long}"}\n{"n":1}\n`);
    const lines = await drain(path);
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]!.text).t).toHaveLength(300_000);
  });

  it("does not corrupt a multibyte character split across chunk boundaries", async () => {
    /* Decoding each chunk to a string as it arrives would cut a three-byte character in half and
       silently produce U+FFFD — a content hash mismatch on a file nobody touched. */
    const snowmen = "☃".repeat(40_000);
    const path = write("split.jsonl", `${JSON.stringify({ s: snowmen })}\n`);
    const lines = await drain(path);
    expect(JSON.parse(lines[0]!.text).s).toBe(snowmen);
    expect(lines[0]!.text).not.toContain("�");
  });

  it("marks an unterminated final line", async () => {
    const path = write("partial.jsonl", '{"a":1}\n{"b":2');
    const lines = await drain(path);
    expect(lines.map((line) => line.terminated)).toEqual([true, false]);
    expect(lines[1]?.offset).toBe(8);
  });

  it("resumes from a byte offset", async () => {
    const path = write("resume.jsonl", '{"a":1}\n{"b":2}\n{"c":3}\n');
    const lines = await drain(path, 8);
    expect(lines.map((line) => line.text)).toEqual(['{"b":2}', '{"c":3}']);
    expect(lines[0]?.offset).toBe(8);
  });

  it("yields nothing for a file that does not exist", async () => {
    expect(await drain(join(dir, "absent.jsonl"))).toEqual([]);
  });
});
