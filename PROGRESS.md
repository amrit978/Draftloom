# Draftloom Progress

Last updated: 2026-12-30

## Milestones

| # | Milestone | Status | Notes |
|---|---|---|---|
| 1 | Scaffold, data model, file storage, tests | Complete | Pure TS core (`src/core/`), single `Backend` interface, `MemoryBackend` + `TauriBackend`, Rust core (`src-tauri/`) authored |
| 2 | Dashboard, folders, search | Complete | Sidebar sections, nested colored folders, DnD + Move-to menu, Grid/Table, sort/filter, `Ctrl+K` search |
| 3 | Markdown editor and split view | Complete | TipTap v3 GFM editor, slash menu, tables, checklists, callouts, highlighted code, source toggle, `[[wikilinks]]`, backlinks, live embeds |
| 4 | Canvas, outline view, keyboard control | Complete | React Flow v13 + `perfect-freehand`, 12 shapes, vertical toolbar, Outline tree editor, layers, minimap, zoom, properties bar |
| 5 | DSL for flowchart and architecture, two-way sync | Complete | Lexer, parser, formatter, patchers, CodeMirror 6 editor + linter, ELK explicit auto layout, stable node IDs |
| 6 | Sequence, ER, BPMN | Complete | Lifelines, entity PK/FK/UNIQUE boxes, swimlanes across DSL, canvas, and SVG renderer |
| 7 | Export and import | Complete | SVG, PNG (2x), PDF 1.4, Markdown, draw.io XML, batch export; MD, Mermaid, JSON, draw.io, SQL DDL, Terraform HCL imports |
| 8 | AI providers | Complete | Ollama, OpenAI, Anthropic, Gemini interface; OS keychain boundary in Rust; `.gitignore`/secret scrubber; diff preview before apply |
| 9 | Snapshots and Git | Complete | Local snapshots with diff/restore; Git status/diff/commit/pull/push (never force push) |
| 10 | Release packaging | Configured | `.github/workflows/ci.yml` & `release.yml`, MIT licence, README, CONTRIBUTING, USER_GUIDE, DSL_SPEC, ACCESSIBILITY_CHECKLIST, CODE_SIGNING, THIRD_PARTY_NOTICES |
| 11 | Optional: LAN collaboration | Primitives | AES-GCM invite code generator/parser, encrypted payload helpers, LWW CRDT merge; active WebSocket relay transport deferred |

## Verification Summary
- `npm run typecheck`: Passed (`tsc --noEmit`, TypeScript 7.1.2, 0 errors).
- `npm run build`: Passed (`vite build`, Vite 8.4.6, 1.53s).
- `npm test`: 5/5 test files, 19/19 tests passed (including 1,000-file search benchmark well under 200 ms).
- `npm run test:e2e`: 1/1 Playwright test passed (5.6s) with 0 console errors and 0 `@axe-core/playwright` WCAG 2.0/2.1/2.2 AA violations on Dashboard and Split Editor (after fixing CodeMirror ARIA label, scroll-region tabindex, and 24x24px button target sizes).
- Rust/Tauri native compilation (`cargo test` / `tauri build`): **NOT locally tested** because `rustc`, `cargo`, and Visual Studio C++ Build Tools are not installed on this machine.
- Manual NVDA / VoiceOver screen-reader pass, 200% zoom manual pass, and 500-node frame-rate benchmark: documented in `docs/ACCESSIBILITY_CHECKLIST.md`, not yet run manually.
