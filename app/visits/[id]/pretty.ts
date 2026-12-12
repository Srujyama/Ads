import { canonical } from "@/lib/eyeball/crypto";

/**
 * The signed payload, laid out for reading: keys in the same sorted order the signature covers,
 * short objects and lists of words kept on one line. Whitespace is not signed, so reading it this
 * way changes nothing.
 */
export function pretty(value: unknown, depth = 0): string {
  const flat = canonical(value);
  if (value === null || typeof value !== "object") return flat;
  const pad = "  ".repeat(depth + 1);
  const end = "  ".repeat(depth);
  const short = flat.replace(/,/g, ", ").replace(/":/g, '": ');
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (value.every((x) => x === null || typeof x !== "object") || short.length + depth * 2 < 60) return short;
    return `[\n${value.map((x) => pad + pretty(x, depth + 1)).join(",\n")}\n${end}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  if (depth > 0 && short.length + depth * 2 < 60) return short;
  return `{\n${keys.map((k) => `${pad}${JSON.stringify(k)}: ${pretty(obj[k], depth + 1)}`).join(",\n")}\n${end}}`;
}
