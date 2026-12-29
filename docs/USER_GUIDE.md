# Draftloom User Guide

## Workspace Layout
Draftloom stores every document as a normal folder (`<Title>.dloom/`) containing:
- `meta.json`: title, tags, star, folder, schema version
- `doc.md`: Markdown prose
- `diagrams/*.dsl`: diagram structure
- `diagrams/*.layout.json`: node positions, styles, freehand strokes, pinned comments
- `assets/`: images and sanitized custom SVGs

## Quick Workflow
1. Create a file or pick a template from the Dashboard.
2. Switch between **Document**, **Both**, and **Canvas** views in the top bar.
3. Press `Ctrl/Cmd+K` to search titles, doc text, tags, and diagram labels.
4. Edit DSL directly in CodeMirror or draw directly on the canvas; edits sync both ways.
5. Open **Outline** for keyboard-only and screen-reader node creation, movement, grouping, and connections.
6. Use **Export** for SVG, PNG, PDF, Markdown, draw.io XML, or batch workspace export.
7. Press `?` anytime to view or remap keyboard shortcuts.

## Safety & Conflicts
Every save checks the file hash read from disk. If an external change (such as `git pull`) modifies the file, Draftloom blocks the save and asks whether to keep the disk copy, save local as a copy, or overwrite disk.
