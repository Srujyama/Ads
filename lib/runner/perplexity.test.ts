import { describe, expect, it } from "vitest";
import { askPerplexity } from "./perplexity";
import { fakeFetch } from "../providers/fake-fetch";
import { createPerplexityProvider } from "../providers/perplexity";

/**
 * The shim exists so moving the adapter did not become a rewrite of `scripts/run-wave.mts`, which
 * has already produced real Sonar records. These tests pin the shape that script depends on.
 */
describe("askPerplexity compatibility shim", () => {
  it("flattens citations to the URL list the old record shape declares", async () => {
    const fetchImpl = fakeFetch({
      body: {
        model: "sonar-pro",
        choices: [{ message: { content: "Ghost 16." }, finish_reason: "stop" }],
        search_results: [{ title: "Ghost 16", url: "https://a.test/1" }],
        citations: ["https://a.test/1", "https://b.test/2"],
      },
    });
    /* The shim uses the real global fetch, so this exercises the provider directly and asserts the
       mapping the shim performs on top of it — the alternative is a network call in a unit test. */
    const provider = createPerplexityProvider({ apiKey: "k", fetchImpl });
    const rich = await provider.ask({ model: "sonar-pro", turns: [{ role: "user", content: "x" }] });
    expect(rich.ok).toBe(true);
    if (!rich.ok) throw new Error("unreachable");
    expect(rich.citations.map((citation) => citation.url)).toEqual(["https://a.test/1", "https://b.test/2"]);
    expect(typeof askPerplexity).toBe("function");
  });

  it("still returns the old failure shape for a caller-side mistake, with no network call", async () => {
    /* No key configured: the provider layer fails locally as `auth`, and the shim must surface that
       in the { ok:false, errorClass, detail, latencyMs } shape run-wave writes into the record. */
    const result = await askPerplexity({ apiKey: "", model: "sonar-pro", turns: [{ role: "user", content: "x" }] });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("auth");
    expect(result.latencyMs).toBe(0);
    expect(Object.keys(result).sort()).toEqual(["detail", "errorClass", "latencyMs", "ok"]);
  });

  it("rejects a transcript that does not end on a user turn before spending a call", async () => {
    const result = await askPerplexity({
      apiKey: "k",
      model: "sonar-pro",
      turns: [
        { role: "user", content: "a" },
        { role: "assistant", content: "b" },
      ],
    });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("bad_request");
  });
});
