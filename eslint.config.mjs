import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    ".verify/**",
    "target/**",
    "next-env.d.ts",
    // Agent skills installed per-machine ship their own JavaScript. Not ours to lint.
    ".agents/**",
    "agent/**",
    ".impeccable/**",
    "audit/**",
  ]),
]);
