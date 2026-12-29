# Draftloom Decisions Log

## Brand & Originality
- **Name**: Draftloom (original working name from planning package).
- **Logo**: Original woven-node loom SVG mark built inline in `src/components/BrandLogo.tsx`.
- **No external telemetry, accounts, paywalls, or file limits.**

## Dependency Decisions
- **Excluded `@eraserlabs/diagrams`**: Its package requires specific Node.js runtimes and drives an external Chromium binary via `playwright-core`, which does not fit inside a Tauri v2 webview runtime. Draftloom implements its own pure TypeScript DSL, AST, layout adapter (`elkjs`), and SVG renderer.
- **Icon sets**: Cloud vendor official icon packs often carry restrictive redistribution terms. Draftloom ships 100% original MIT-licensed geometric SVG glyphs organized by Generic, Database, Networking, Kubernetes, AWS, Azure, and GCP, plus a DOMPurify-sanitized custom SVG upload flow.
- **Single Backend interface**: All React UI and stores communicate exclusively through `Backend` (`src/backend/types.ts`). `tauriBackend.ts` delegates to Rust commands; `memoryBackend.ts` runs identically in browsers, Vitest, and Playwright.
- **Security boundary**: API keys and AI network requests stay in Rust (`src-tauri/src/keychain.rs`, `src-tauri/src/ai.rs`). The Tauri CSP restricts webview `connect-src` to `'self'` and local loopback for dev/optional LAN collab.
- **Conflict safety**: Every save carries the SHA-256 hash of the last-read file content. External edits (for example `git pull`) cause save rejection with a Conflict Resolution dialog rather than silent overwrite.
- **Auto layout policy**: `elkjs` runs only on explicit user request ("Auto layout") or to place newly added unpositioned nodes. Existing manual node positions in `*.layout.json` are preserved across DSL re-parses using stable node IDs.
- **Accessibility**: Every canvas and dashboard drag action has an explicit keyboard and button alternative (Outline tree editor, Move-to-folder menu, inspector numeric geometry controls).

## Environment Notes (2026-12-30)
- Host OS: Windows with Node `v25.9.0`, npm `11.12.1`, Git `2.54.0.windows.1`, Python `3.14.2`.
- `pnpm`, `rustc`, `cargo`, and Visual Studio C++ Build Tools are not installed on this machine.
- Frontend builds, TypeScript checks, Vitest unit/component tests, and Playwright E2E/axe tests run locally via `npm`.
- Rust core (`src-tauri/`) is written completely with unit tests and GitHub Actions workflows for Windows, macOS, and Linux, and clearly reported as not locally compiled on this machine.

## File Format (Schema v1)
Each document is a folder named `<Slug>.dloom/` inside the user-selected workspace folder:
- `meta.json`: `{ schemaVersion: 1, id, title, folderId, starred, tags, createdAt, updatedAt, contentHash }`
- `doc.md`: GFM Markdown document
- `diagrams/<diagramId>.dsl`: Canonical structure (flowchart, architecture, sequence, er, bpmn)
- `diagrams/<diagramId>.layout.json`: Node positions/sizes/rotations/styles, edge waypoints/styles, freehand strokes, comments, viewport
- `assets/`: Attached images and sanitized custom SVG icons
- `.draftloom/`: Rebuildable SQLite FTS5 index, trash metadata, local snapshots, folder hierarchy and colors, crash recovery drafts
