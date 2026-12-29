# Draftloom

Draftloom is a free, open-source, local-first desktop app for technical design documents and diagrams. No accounts, no paywalls, no telemetry, and no file limits.

## Features
- **Local-first folder storage**: Every document is a plain folder (`<Slug>.dloom/`) containing `meta.json`, `doc.md`, `diagrams/*.dsl`, `diagrams/*.layout.json`, and `assets/`.
- **Conflict protection**: Saves verify the last-read hash. External changes (for example `git pull`) never overwrite silently.
- **Dashboard**: All, Recent, Starred, Private/Local, Templates, Trash, nested colored folders (drag-and-drop and non-drag move menu), grid thumbnails, table view, sort, filter, and `Ctrl/Cmd+K` search.
- **Rich Markdown + Split Canvas**: TipTap GFM editor with slash menu, tables, checklists, callouts, highlighted code blocks, raw Markdown source toggle, `[[wikilinks]]`, backlinks, and clickable live diagram embeds.
- **Diagram Canvas**: React Flow v13 + `perfect-freehand` drawing overlay, 12 geometric shapes, connection ports, minimap, snap, layers, multi-select, undo/redo, copy/paste, group, lock, sticky notes, images, frames, vertical text, pinned offline comments, and multiple diagrams per file.
- **Original Icon Sets**: Generic, Database, Networking, Kubernetes, AWS, Azure, and GCP geometric glyphs (MIT licensed), plus DOMPurify-sanitized custom SVG upload.
- **Two-Way Diagram-as-Code DSL**: Supports `flowchart`, `architecture`, `sequence`, `er`, and `bpmn` swimlanes with CodeMirror 6 highlighting, line-numbered errors, formatter, and explicit ELK (`elkjs`) auto-layout. Invalid DSL keeps the last valid diagram on screen.
- **Import & Export**: Import Markdown, Mermaid, JSON, draw.io XML, SQL DDL (to ER), and Terraform HCL (heuristic) with unconvertible item reports. Export SVG, PNG (2x), PDF 1.4, Markdown, draw.io XML, and batch workspace export.
- **Optional AI Assistant (`Ctrl/Cmd+J`)**: Ollama (local offline), OpenAI, Anthropic, and Gemini behind one interface. API keys stay in the OS keychain (never in SQLite or workspace files). Folder-to-architecture respects `.gitignore`, scrubs secrets, and shows what will be sent before any cloud request. Proposals return DSL only, validate, show a diff preview, and apply only on approval.
- **Snapshots & Git**: Local snapshots with diff and restore, plus Git status/diff/commit/pull/push (never force push).
- **Accessibility (WCAG 2.2 AA)**: Full keyboard control, remappable shortcuts (`?`), synced Outline tree editor, ARIA live announcements, Light/Dark/High-Contrast/Color-Blind-Safe themes, and reduced motion.
- **Optional LAN Collaboration**: AES-GCM invite code primitives and LWW CRDT merge helpers.

## Run Locally (Web Preview)
```bash
npm install
npm run dev
```

## Test & Build
```bash
npm run typecheck
npm test
npm run build
```

## Build Desktop App (Tauri v2)
Requires Rust (`cargo`), platform WebView dependencies, and (on Windows) Visual Studio C++ Build Tools.
```bash
npm run tauri:dev
npm run tauri:build
```

## Documentation
- [DSL Specification](docs/DSL_SPEC.md)
- [User Guide](docs/USER_GUIDE.md)
- [Accessibility Checklist](docs/ACCESSIBILITY_CHECKLIST.md)
- [Code Signing Guide](docs/CODE_SIGNING.md)
- [Contributing](CONTRIBUTING.md)
- [Third-Party Notices](THIRD_PARTY_NOTICES.md)
- [Decisions Log](DECISIONS.md)
- [Progress Tracker](PROGRESS.md)

## Licence
MIT. See [LICENSE](LICENSE).
