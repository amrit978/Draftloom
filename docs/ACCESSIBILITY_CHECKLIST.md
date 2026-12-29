# Accessibility Checklist (WCAG 2.2 AA)

## Automated Checks
- Run `npm run test:e2e` (uses `@axe-core/playwright` against WCAG 2.0/2.1/2.2 A and AA tags).

## Manual Verification Checklist (NVDA on Windows & VoiceOver on macOS)
- [ ] Dashboard: navigate sidebar sections, folders, search button, and document cards using `Tab` / `Shift+Tab` only.
- [ ] Dashboard: move a document to a different folder via the actions menu without dragging.
- [ ] Modals (`Ctrl+K`, `?`, Settings, Export/Import, AI, History): focus lands inside on open, `Escape` closes and restores focus to trigger.
- [ ] Editor split divider: focus separator with `Tab` and resize panes using `ArrowLeft` / `ArrowRight`.
- [ ] Canvas Outline tree: add a node, rename it, nudge coordinates with arrow buttons, connect two nodes, lock/unlock, and delete using keyboard only.
- [ ] Live announcements: confirm NVDA/VoiceOver announce node creation, deletion, theme switches, save conflicts, and layout switches.
- [ ] Themes: verify readable contrast and focus rings in Light, Dark, High Contrast, and Color-Blind Safe themes.
- [ ] Reduced motion: enable Reduced Motion in Settings or OS preferences and confirm transitions stop.
- [ ] 200% zoom: confirm no text clipping or unreachable controls across Dashboard and Editor.
