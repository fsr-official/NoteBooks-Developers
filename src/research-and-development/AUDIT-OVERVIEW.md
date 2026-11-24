# NoteBooks Repository Audit — 2026-11-22

**Scope:** Read-only source and test audit of `NoteBooks-Framework`,
`NoteBooks-Developers`, and the three NCERT content repositories.

**Status:** Source-confirmed and test-confirmed findings are complete for the
available evidence. Browser verification was limited to the local production
home page at desktop and phone widths. Supabase, QStash, Vercel, Redis, GitHub
Actions, and live browser behavior remain production-verification items.

## Executive verdict

### 2026-11-24 gated static-renderer and local reader progress follow-up

- Developers static rendering passed a gated 437-file offline audit. The
  manifest SHA-256 was unchanged at
  `a0ab2677c8cb06b8ea49bd6bbdaa506a20b3b6603fff36e07c03edc232c7f3e7`,
  with 0 render exceptions and 0 visible KaTeX error nodes. This result is
  for `renderMarkdownDocument` in `NoteBooks-Developers`, not for Framework
  production `renderNote`.
- The reviewer-PASS Developers integration commit is
  `749c9fd034bd9cc8e600b7ee8df85a9609e20b11` on
  `integration/20261124-0843-ncert-render-reader-4d0836a-developers`.
  From the base `225b8258903e0bd8da61a2221306668b0a9eec23`, the integrated
  diff is limited to `utils/markdown-renderer.ts` and
  `test/markdown-parity.test.ts`. Paired source commits were
  `0a68ba2003814095a625c9ee4a341fa515602c5c`,
  `594c8ad0bba63d84a798884a4f5a26c9e774320b`,
  `e5ecd7cee72c0c8b21d3a189cde61eedcb67d7b9`, and
  `e907b0d9dfb06e3cfb0645d6299f16162f5c0da4`; the tester commit was
  `87455c31b30d6ffc6b0ef33461a4e9ee43480375`.
- The local mobile/progress verification passed on fixture variants at
  320×780, 390×844, and 768×1024 for initial, middle save, reload restore,
  and end progress. Math, table, callout, fenced code, and a separate local
  TikZ/SVG variant were checked. This is local fixture evidence, not
  production validation. Framework source and tests were unchanged.
- Residual coverage limits remain explicit: 128 TeX-command occurrences across
  25 files and 81 delimiter candidates are unclassified audit candidates,
  not confirmed bugs or resolved defects. Interactive Mermaid and Desmos were
  not verified because CDN/vendor dependencies were blocked, and code plus
  TikZ was not verified in a combined fixture.
- No live Supabase, QStash, Redis, production data, or deployment evidence was
  gathered in this gated work. These results do not assert production service
  status.

The repository is structurally mature and has substantial focused test coverage:

- Framework: 60 test files passed, 236 tests passed, 2 skipped.
- Framework typecheck passed.
- Framework production build passed.
- Developers: 37 focused build/parity tests passed.
- Developers typecheck passed.
- Local browser check found no JavaScript console errors at desktop or mobile
  width on the home page.

The highest-risk source-level issue is operational: repository reconciliation
can enqueue repeated jobs and lacks an idempotency/deduplication contract.
The strongest user-facing inconsistency is architectural: Markdown, runtime
MDX, static HTML, and React chapter-bundle readers maintain separate contracts
and can drift. The most concrete mobile/accessibility issue is missing modal
focus management in both AI drawer implementations.

## Alarm levels

| Level | Meaning |
|---|---|
| P0 — Blocker | A known path can block core reading, corrupt data, or make the service unsafe or unusable. |
| P1 — High | Likely production impact; should be investigated or fixed before further rollout. |
| P2 — Medium | Real inconsistency, reliability cost, or maintainability risk with bounded impact. |
| P3 — Low | Documentation, cleanup, or lower-risk optimization. |

## Highest-priority findings

| ID | Level | Area | Finding |
|---|---|---|---|
| R-02 | P1 | Rendering | Runtime MDX is enabled in two independent gates; Supabase enablement alone does not guarantee runtime trust allowlist enablement. |
| R-01 | P1 | Rendering | The Markdown, runtime MDX, static HTML, and React chapter-bundle readers use overlapping but non-identical contracts. |
| R-05 | P1 | Rendering | Developers and Framework currently disagree on the generated chapter-bundle schema. |
| Q-01 | P1 | QStash | Reconciliation and webhook deliveries do not carry an idempotency/deduplication key. |
| Q-02 | P1 | QStash/Supabase | A worker can succeed in Supabase but fail Redis rebuild and leave misleading run/status data. |
| S-01 | P1 | Supabase | The migration chain needs clean-database replay and live migration-history comparison. |
| U-02 | P2 | UI/accessibility | AI drawers declare modal semantics without focus movement, trapping, or focus restoration. |
| U-01 | P2 | Mobile | Stream pages place the theme/sidebar rail ahead of the library content on mobile. |
| P-01 | P2 | Performance | Several reader and Math dependencies/styles are statically connected to general workspace routes. |
| P-02 | P2 | Performance | Image preview bypasses Next.js responsive image optimization. |

## Detailed audits

- [Rendering and precompiled HTML audit](AUDIT-RENDERING.md)
- [Responsive design and web-performance audit](AUDIT-UI-PERFORMANCE.md)
- [QStash and Supabase audit](AUDIT-QSTASH-SUPABASE.md)
- [Live-production verification checklist](AUDIT-PRODUCTION-CHECKS.md)

