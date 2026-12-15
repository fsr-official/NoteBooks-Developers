export type NewsItem = Readonly<{
  slug: string;
  title: string;
  date: string;
  summary: string;
  body: string;
  tags: readonly string[];
  featured?: boolean;
}>;

export const NEWS: readonly NewsItem[] = [
  {
    slug: "release-v2-8",
    title: "NoteBooks v2.8 — Production Hardening",
    date: "2026-12-14",
    summary:
      "CI/CD matrix for all build targets, bundle size budgets, WCAG 2.1 AA accessibility, and per-mode error boundaries across standalone, embed, and NoteBooks-Local.",
    body: `
# NoteBooks v2.8 — Production Hardening

## What's new

**CI/CD matrix** — Every push now runs a matrix of checks: Rust unit tests, WASM build, TypeScript typecheck, vitest suite, Playwright E2E, and bundle size checks. Nothing merges red.

**Bundle size budgets** — Standalone build is capped at 500 KB gzipped; the embed build at 200 KB gzipped. The 3D renderer is lazy-loaded via dynamic import so it only ships when a user opens a 3D graph.

**Accessibility** — WCAG 2.1 AA across all modes: keyboard navigation, focus states, color contrast, and screen-reader labels on every interactive element.

**Error boundaries** — Each calculator mode (Graph 2D, Graph 3D, Scientific, Data Import, DSL Editor, Figure Settings) is wrapped in its own error boundary. A failure in one mode no longer takes down the whole app.

**Scientific calculator mode** — Trig, hyperbolic, log/exp, statistics (mean, stdev, combinatorics), complex numbers, and base conversion, all keyboard-operable with history navigation via ↑/↓.

## Verification

- 112/112 vitest tests pass
- TypeScript typecheck clean
- \`cargo test\` — 64 tests pass
- Playwright E2E across all 6 modes with zero console errors
`,
    tags: ["release", "v2.8", "hardening"],
    featured: true,
  },
  {
    slug: "release-v2-7",
    title: "NoteBooks v2.7 — Unified Matplotlib + Desmos",
    date: "2026-12-13",
    summary:
      "A single calculator where Desmos DSL expressions, matplotlib-style data plots, and 3D surfaces compose together with SVG/PDF export.",
    body: `
# NoteBooks v2.7 — Unified Matplotlib + Desmos

## What's new

**Unified canvas** — Write Desmos DSL (y = sin(x), implicit curves, sliders) and overlay imported CSV/TSV/JSON data on the same graph. Viridis colorbar, contour levels, and scatter layers all compose.

**Statistical plots** — Histogram, boxplot, violin, ECDF, contour, streamplot, and quiver — all from the expanded DSL.

**3D native** — point3, vector, surface directives with camera controls.

**Export** — Publication-quality SVG and PDF with physical dimensions (mm/inches).

## Behind the scenes

The Rust/WASM math engine now emits a NativeGraphDocument that carries both DSL expressions and imported data layers. The TypeScript renderer composites them in a single pass.

## Verification

- 112/112 vitest tests pass
- TypeScript typecheck clean
- \`cargo test\` — 64 tests pass
`,
    tags: ["release", "v2.7", "desmos", "matplotlib"],
  },
  {
    slug: "release-v2-6",
    title: "NoteBooks v2.6 — Expanded DSL",
    date: "2026-12-12",
    summary:
      "Desmos 2D syntax plus native extensions: statistical series, contour/field plots, 3D primitives, presets, animation, and export directives.",
    body: `
# NoteBooks v2.6 — Expanded DSL

## New directives

| Category | Syntax |
|----------|--------|
| Statistical | histogram(data, bins=30), boxplot(data), violin(data), ecdf(data) |
| Contour / Field | contour(z, levels=10), streamplot(u, v), quiver(u, v) |
| 3D Native | point3, vector, surface, view z=(min,max) |
| Styling | preset with nested attributes, cycle colors=viridis |
| Data | table name csv=./data.csv, import npy=./data.npy |
| Animation | animate slider=a frames=60 fps=30 |
| Export | svg=figure.pdf size=180x110mm |

All legacy desmos / desmos3d blocks continue to work with a deprecation warning.

## Verification

- Full Desmos 2D corpus parses without regression
- DSL → native graph round-trip preserves semantics
- Diagnostics for unsupported syntax (no silent failures)
`,
    tags: ["release", "v2.6", "dsl"],
  },
  {
    slug: "shared-parser-v1",
    title: "Shared Notes Parser — @notebooks/monolithic-notes-parser v1.0.0",
    date: "2026-12-11",
    summary:
      "The monolithic notes parser has been extracted from NoteBooks-Local into a shared package consumed by NoteBooks-Client and NoteBooks-Electron.",
    body: `
# Shared Notes Parser — v1.0.0

## What changed

The parser that was living in NoteBooks-Local/src/lib/monolithic-notes/parser.js is now a standalone package: @notebooks/monolithic-notes-parser v1.0.0.

**NoteBooks-Local** re-exports it. **NoteBooks-Client** imports it via src/lib/monolithic-notes.ts. **NoteBooks-Electron** receives it through the Client build — no duplicate parser, no divergent behavior.

## Verification

- Identical parse output confirmed across Local, Client, and Electron
- Local: 43/45 tests pass (2 pre-existing ENOENT fixture failures)
- Client: 270 tests pass, typecheck clean
- Electron: 36 tests pass, typecheck clean
`,
    tags: ["parser", "shared", "v1"],
  },
  {
    slug: "sponsor-us",
    title: "Sponsor NoteBooks",
    date: "2026-12-10",
    summary:
      "Help keep NoteBooks open and community-driven. Sponsorship funds engine development, accessibility work, and documentation.",
    body: `
# Sponsor NoteBooks

NoteBooks is an open platform for dimensional notes — built in public, by contributors. Your sponsorship keeps it that way.

## Where funds go

- Rust/WASM math engine development
- Accessibility (WCAG 2.1 AA and beyond)
- Documentation and Desmos DSL reference
- CI infrastructure and release tooling

## Tiers

| Tier | Amount | Benefits |
|------|--------|----------|
| Backer | \$5 / month | Name on the sponsors page, early release notes |
| Contributor | \$20 / month | Backer benefits + public thank-you in release notes |
| Sponsor | \$100 / month | Contributor benefits + logo on README and download page |

## How to sponsor

Sponsorship is handled through GitHub Sponsors. Visit our sponsor page to set up a recurring or one-time contribution.

Every contribution — code, docs, issue reports, or sponsorship — helps NoteBooks stay open and community-owned.
`,
    tags: ["sponsor", "community"],
  },
  {
    slug: "local-integration",
    title: "NoteBooks Calculator Embedded in NoteBooks-Local",
    date: "2026-12-09",
    summary:
      "The calculator is now mounted directly in NoteBooks-Local through the versioned postMessage embed API, with graph spec round-trip and theme sync.",
    body: `
# Calculator Embedded in NoteBooks-Local

## How it works

NoteBooks-Local now renders graphs through notebooks-graphing-calculator/embed, answering a parent page over the versioned postMessage protocol in src/embed-api.ts.

**postMessage API** — setMode, setExpressions, getGraphSpec, onGraphChange.

**Graph Spec v1 round-trip** — Save a spec in NoteBooks-Local, load it in the standalone calculator, edit it, and sync it back.

**Theme sync** — Paper / Night / Monochrome themes flow bidirectionally between Local and the calculator.

## What it replaces

Legacy Desmos API calls in the NoteBooks-Local reader are replaced by the calculator embed. Markdown fence blocks (graph-2d, graph-3d, scientific, dsl, data) mount the calculator inline.

## Verification

- Graph spec round-trip verified end-to-end
- Theme sync verified across paper/night/monochrome
- All markdown fence block types render correctly
`,
    tags: ["integration", "local", "embed"],
  },
];

export function getNewsItem(slug: string): NewsItem | undefined {
  return NEWS.find((item) => item.slug === slug);
}

export function getNewsSlugs(): readonly string[] {
  return NEWS.map((item) => item.slug);
}
