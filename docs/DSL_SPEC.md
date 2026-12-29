# Draftloom DSL Specification (v1)

## Grammar
```ebnf
file      = 'diagram' kind [title] NL { statement NL }
kind      = 'flowchart' | 'architecture' | 'sequence' | 'er' | 'bpmn'
statement = 'direction' ('right'|'down') | node | edge | group | entity
node      = id [label] [attrs]
edge      = id op id {',' id} [':' label] [attrs]
op        = '->' | '-->' | '--' | '<->' | card '--' card
card      = '1' | '*'
group     = ('group'|'lane') id [label] '{' { statement NL } '}'
entity    = 'entity' id [label] '{' { name type {'pk'|'fk'|'unique'} NL } '}'
attrs     = '[' key ':' value {',' key ':' value} ']'
```

Comments start with `#` or `//` and run to the end of the line.

## Supported Shapes
`rectangle`, `rounded`, `ellipse`, `diamond`, `triangle`, `parallelogram`, `hexagon`, `cylinder`, `cloud`, `document`, `queue`, `actor`, `sticky`, `text`, `icon`, `image`, `frame`.

## Two-Way Sync Rules
- Structure lives in `diagrams/*.dsl`.
- Coordinates, dimensions, rotations, styles, freehand strokes, and pinned comments live in `diagrams/*.layout.json`.
- Manual coordinates are keyed by stable node IDs and preserved across DSL edits.
- Invalid DSL shows line and column errors in CodeMirror while keeping the last valid diagram rendered.
- `elkjs` auto-layout runs only when the user clicks **Auto layout** or for newly inserted unpositioned nodes.
