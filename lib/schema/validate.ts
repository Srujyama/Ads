/**
 * A dependency-free structural validator, combinator style.
 *
 * WHY NOT ZOD: this repo has no validation library, no HTTP client and no NLP package, on purpose —
 * every dependency is a thing that can change under a published measurement. The validator is ~200
 * lines and does one job, so owning it costs less than owning the upgrade path of something that
 * does forty. It is also the only place where a partner's file meets our types, so a stack trace
 * through our own code is worth something.
 *
 * DESIGN: `parse` returns a Result instead of throwing, and collects EVERY issue rather than
 * stopping at the first. A partner sending 10,000 records wants one report naming all four fields
 * they got wrong, not four round trips. Paths are JSONPath-ish (`$.priorTurns[2].role`) so an issue
 * names the exact field §4 would have to quarantine.
 */

export type Issue = { path: string; message: string };

export type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

export interface Validator<T> {
  /** `path` seeds the error paths; callers normally leave it at the default `$`. */
  parse(value: unknown, path?: string): Result<T>;
}

/** The type a validator yields, for deriving a record type from its schema. */
export type Infer<V> = V extends Validator<infer T> ? T : never;

export function issue(path: string, message: string): Result<never> {
  return { ok: false, issues: [{ path, message }] };
}

function define<T>(run: (value: unknown, path: string) => Result<T>): Validator<T> {
  return { parse: (value, path = "$") => run(value, path) };
}

/** What a reader would call the thing they actually got, for the "expected X, got Y" half. */
function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && !Number.isFinite(value)) return String(value);
  if (typeof value === "object") return "object";
  return typeof value;
}

/** Renders issues as one human line each; what a quarantine log should contain. */
export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((entry) => `${entry.path}: ${entry.message}`).join("\n");
}

/** Throws on failure. For call sites where a malformed record is a bug, not an input. */
export function parseOrThrow<T>(validator: Validator<T>, value: unknown, label = "value"): T {
  const result = validator.parse(value);
  if (!result.ok) {
    throw new TypeError(`invalid ${label}:\n${formatIssues(result.issues)}`);
  }
  return result.value;
}

/* ---- leaves ------------------------------------------------------------------------------- */

export function string(options: {
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  /** Named so the message says "expected a sha-256 hex digest", not a regex source. */
  patternName?: string;
} = {}): Validator<string> {
  return define((value, path) => {
    if (typeof value !== "string") return issue(path, `expected string, got ${describe(value)}`);
    if (options.minLength !== undefined && value.length < options.minLength) {
      return issue(path, `expected at least ${options.minLength} character(s), got ${value.length}`);
    }
    if (options.maxLength !== undefined && value.length > options.maxLength) {
      return issue(path, `expected at most ${options.maxLength} character(s), got ${value.length}`);
    }
    if (options.pattern && !options.pattern.test(value)) {
      return issue(path, `expected ${options.patternName ?? options.pattern.source}`);
    }
    return { ok: true, value };
  });
}

export function number(options: { min?: number; max?: number; integer?: boolean } = {}): Validator<number> {
  return define((value, path) => {
    if (typeof value !== "number") return issue(path, `expected number, got ${describe(value)}`);
    /* NaN and Infinity survive a `typeof` check and then poison every mean downstream. JSON cannot
       even represent them, so a record carrying one came from a broken writer. */
    if (!Number.isFinite(value)) return issue(path, `expected a finite number, got ${String(value)}`);
    if (options.integer && !Number.isInteger(value)) return issue(path, `expected an integer, got ${value}`);
    if (options.min !== undefined && value < options.min) return issue(path, `expected >= ${options.min}, got ${value}`);
    if (options.max !== undefined && value > options.max) return issue(path, `expected <= ${options.max}, got ${value}`);
    return { ok: true, value };
  });
}

export function boolean(): Validator<boolean> {
  return define((value, path) =>
    typeof value === "boolean" ? { ok: true, value } : issue(path, `expected boolean, got ${describe(value)}`),
  );
}

export function literal<L extends string | number | boolean>(expected: L): Validator<L> {
  return define((value, path) =>
    value === expected
      ? { ok: true, value: expected }
      : issue(path, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(value) ?? describe(value)}`),
  );
}

export function enumOf<L extends string>(allowed: readonly L[]): Validator<L> {
  return define((value, path) => {
    if (typeof value !== "string") return issue(path, `expected string, got ${describe(value)}`);
    if (!(allowed as readonly string[]).includes(value)) {
      return issue(path, `expected one of ${allowed.map((v) => JSON.stringify(v)).join(", ")}, got ${JSON.stringify(value)}`);
    }
    return { ok: true, value: value as L };
  });
}

/**
 * Anything JSON can hold, including null — used for the provider's own envelope, which we store
 * verbatim precisely because we do not get to decide its shape.
 */
export function unknownValue(): Validator<unknown> {
  return define((value) => ({ ok: true, value }));
}

/* ---- combinators -------------------------------------------------------------------------- */

export function nullable<T>(inner: Validator<T>): Validator<T | null> {
  return define<T | null>((value, path) =>
    value === null ? { ok: true, value: null } : inner.parse(value, path),
  );
}

export function arrayOf<T>(inner: Validator<T>, options: { maxLength?: number } = {}): Validator<T[]> {
  return define((value, path) => {
    if (!Array.isArray(value)) return issue(path, `expected array, got ${describe(value)}`);
    if (options.maxLength !== undefined && value.length > options.maxLength) {
      return issue(path, `expected at most ${options.maxLength} item(s), got ${value.length}`);
    }
    const out: T[] = [];
    const issues: Issue[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const result = inner.parse(value[index], `${path}[${index}]`);
      if (result.ok) out.push(result.value);
      else issues.push(...result.issues);
    }
    return issues.length > 0 ? { ok: false, issues } : { ok: true, value: out };
  });
}

export type Shape = Record<string, Validator<unknown>>;

/**
 * Objects are STRICT: an unknown key is an error, not something to drop.
 *
 * The tempting alternative is to ignore extra keys for forward compatibility — read a v3 record
 * with v2 code and keep going. That is exactly the failure we cannot accept: the extra key would be
 * silently discarded, the record would be re-serialised without it, and its content hash would no
 * longer match the one the sender computed. A record from the future must fail loudly so the
 * migration chain gets extended instead of the data getting quietly truncated.
 */
export function object<S extends Shape>(shape: S): Validator<{ [K in keyof S]: Infer<S[K]> }> {
  const keys = Object.keys(shape);
  return define((value, path) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return issue(path, `expected object, got ${describe(value)}`);
    }
    const input = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    const issues: Issue[] = [];
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(input, key)) {
        issues.push({ path: `${path}.${key}`, message: "required field is missing" });
        continue;
      }
      const result = shape[key].parse(input[key], `${path}.${key}`);
      if (result.ok) out[key] = result.value;
      else issues.push(...result.issues);
    }
    for (const key of Object.keys(input)) {
      if (!Object.prototype.hasOwnProperty.call(shape, key)) {
        issues.push({ path: `${path}.${key}`, message: "unknown field (a record from a newer schema needs a migration, not a silent drop)" });
      }
    }
    return issues.length > 0
      ? { ok: false, issues }
      : { ok: true, value: out as { [K in keyof S]: Infer<S[K]> } };
  });
}

/** An extra predicate on an already-typed value: "is a hex digest", "is a UTC instant". */
export function refine<T>(inner: Validator<T>, predicate: (value: T) => boolean, message: string): Validator<T> {
  return define((value, path) => {
    const result = inner.parse(value, path);
    if (!result.ok) return result;
    return predicate(result.value) ? result : issue(path, message);
  });
}
