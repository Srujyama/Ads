import type { NextConfig } from "next";

/**
 * Next 16.3.3 / Turbopack.
 *
 * Client-JS audit, 2026-09-18. Measured from the built output by parsing `<script src>` out of
 * `.next/server/app/*.html` and gzipping (level 6) the referenced files in `.next/static/`:
 *
 *   framework floor (React 19.2 + App Router runtime + next/link + web-vitals)  173.7 KB gz
 *   app-authored client JS (BrandSearch, present on every route)                  0.7 KB gz
 *   next/image client runtime (only `/`, for the below-fold generated image)      4.8 KB gz
 *   → route totals: 174.4 KB gz on 79 routes, 179.2 KB gz on `/`
 *
 * The floor is framework code, not app code, and no config option removes it. See the
 * "Performance budget" section of docs/04-architecture.md for the budget this replaced.
 *
 * Evaluated and deliberately NOT enabled (re-read this before trying them again):
 *
 * - `reactCompiler`: stable in 16, but it runs through Babel and requires the
 *   `babel-plugin-react-compiler` devDependency, which is not installed. Enabling it without the
 *   plugin breaks the build. It also memoizes renders; it does not remove bytes, and this app has
 *   one small client component to memoize.
 * - `experimental.optimizePackageImports`: rewrites barrel imports so only the used modules load.
 *   The only runtime dependencies are `react`, `react-dom`, and `next`; the three
 *   `@fontsource-variable/*` packages are CSS-only and never enter the JS graph. Nothing to strip.
 * - `experimental.inlineCss`: would move the 9.8 KB gz stylesheet into every HTML response. The
 *   doc recommends it for atomic CSS and first-time visitors, and against it when many pages share
 *   one stylesheet, which is this app: one chunk imported by the root layout and shared by all 80
 *   prerendered routes. It also cannot be measured without a build.
 * - `experimental.turbopackChunking.minChunkSize`: BrandSearch (1646 B raw) is below the 50000 B
 *   merge threshold, so Turbopack folds it into the shared `next/link` chunk and 79 routes that
 *   never render it still download it. That waste is 730 B gz. Lowering the threshold to split it
 *   out would fragment the 170 KB floor into more chunks and more requests, costing more than it
 *   saves.
 * - `experimental.optimizeCss`: present on the config type but has no doc in
 *   `node_modules/next/dist/docs/` for this version. Not applied.
 */
const nextConfig: NextConfig = {
  /*
   * `/index` IS SERVED AS A STATIC FILE IN PRODUCTION IF THE ROUTE IS NAMED `index`.
   *
   * `app/index/page.tsx` made the build emit `.next/server/app/index.html`, and `next start`
   * served that ONE document for every query string — `x-nextjs-prerender: 1`,
   * `x-nextjs-cache: HIT`, `Cache-Control: s-maxage=31536000`. So `?category=`, `?platform=`,
   * `?cluster=` and `?sort=` were all inert in production: the category switcher navigated, the
   * URL changed, and the page did not. `next dev` renders it correctly, which is why every check
   * we run against the dev server passed and the report was "the buttons don't work".
   *
   * Proven by duplicating the file verbatim at `/zzidx`: same code, the build emitted no
   * `zzidx.html`, and `/zzidx?category=wireless-headphones` returned headphones while
   * `/index?category=wireless-headphones` returned running shoes. `export const dynamic =
   * "force-dynamic"` does NOT prevent it — the collision is with the conventional `index.html`
   * filename, not with route-segment config.
   *
   * The public URL is part of the product, so the directory is `app/index-view/` and this rewrite
   * keeps `/index` as the address. Rewrites pass the query string through, and every link is
   * still generated as `/index` by `indexHref`.
   */
  async rewrites() {
    return {
      beforeFiles: [{ source: "/index", destination: "/index-view" }],
      afterFiles: [],
      fallback: [],
    };
  },

  poweredByHeader: false,
  compress: true,

  // Already the default: production browser source maps are off unless explicitly opted in.
  // Pinned so that turning them on for a debugging session is a visible diff rather than a
  // silent regression — they ship alongside the JS and expose source.
  productionBrowserSourceMaps: false,

  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
