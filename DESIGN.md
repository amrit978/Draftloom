# Draftloom Design Direction

Design Read:
Reading this as: local-first technical docs and diagrams desktop workbench for software engineers and architects, in a warm-paper drafting-table editorial language, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

## Visual Identity
- **Light theme (default)**: Warm drafting paper (`#FAF9F6` canvas, `#F2EFE9` panels, `#FFFFFF` cards/inputs), deep charcoal-pine ink (`#1B201E`), muted slate secondary (`#4F5854`), hairline warm rules (`#D8D3C8`), single accent verdigris-teal (`#0E6B5C`).
- **Dark theme**: Matte drafting slate (`#131716` canvas, `#1A1F1E` panels, `#212725` raised surfaces), soft paper ink (`#ECE9E2`), secondary (`#A6AFA9`), borders (`#323B38`), accent (`#47C7B1`).
- **High-contrast theme**: True black (`#000000`), pure white (`#FFFFFF`), high-visibility amber focus/accent (`#FFD829`), crisp 2px borders.
- **Color-blind safe theme**: Neutral drafting surface with Okabe-Ito accents (`#0072B2` primary, `#D55E00` alert/conflict, `#009E73` success, `#E69F00` warning) paired with distinct stroke dashes, icons, and text labels so meaning never depends on color alone.

## Typography
- UI and prose: `"Segoe UI", system-ui, -apple-system, sans-serif` (clean, crisp native legibility on desktop platforms without render-blocking remote fonts).
- Code, DSL, coordinates, shortcuts: `"Cascadia Code", "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace`.

## Radii, Elevation & Motion
- Radii: crisp architectural corners (`4px` controls/tags, `6px` panels/buttons, `8px` modals/diagram nodes). No pill-shaped everything.
- Shadows: reserved solely for floating popovers, modals, and selected canvas nodes. All docked panes sit flat with 1px hairline borders.
- Motion: `MOTION 1`. Crisp hover/active feedback and subtle panel transitions only; completely disabled under `prefers-reduced-motion: reduce`. No pulsing dots or decorative loops.
- Glassmorphism: none (solid opaque drafting surfaces guarantee WCAG 2.2 AA contrast).
- Copy rules: no em dashes, no marketing buzzwords, no fabricated statistics, honest empty/loading/error states.
