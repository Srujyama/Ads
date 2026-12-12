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
    ".craft/**",
    "next-env.d.ts",
    // Agent skills installed per-machine ship their own JavaScript. Not ours to lint.
    ".agents/**",
    ".impeccable/**",
    "audit/**",
  ]),
  {
    // isokra.ai's pages, ported as they are from ../eyeball at 08ac86b, where they passed that
    // repo's checks. These React Compiler advisories would mean rewriting hooks that work, and the
    // published site navigates with plain links.
    files: ["site/**"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "@next/next/no-html-link-for-pages": "off",
      "react/no-unescaped-entities": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
]);
