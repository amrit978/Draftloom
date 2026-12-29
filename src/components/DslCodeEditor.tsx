import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { linter, type Diagnostic } from '@codemirror/lint';
import { tags } from '@lezer/highlight';
import { AlertCircle, AlignLeft, CheckCircle2, LayoutGrid } from 'lucide-react';
import { parseDsl } from '../core/dsl';
import { useEditorStore } from '../store/useEditorStore';

const dslLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match('//') || stream.match('#')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match(/"(?:[^"\\]|\\.)*"/)) return 'string';
    if (stream.match(/1--\*|\*--1|1--1|\*--\*|<->|-->|->|--/)) return 'operator';
    if (
      stream.match(
        /\b(diagram|direction|group|lane|entity|flowchart|architecture|sequence|er|bpmn|right|down|pk|fk|unique)\b/
      )
    ) {
      return 'keyword';
    }
    if (stream.match(/\b(shape|icon|color|fill|stroke|style):/)) return 'attributeName';
    if (stream.match(/[{}[\]:,]/)) return 'punctuation';
    if (stream.match(/[a-zA-Z0-9_.-]+/)) return 'variableName';
    stream.next();
    return null;
  },
});

const dslHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--accent)', fontWeight: '700' },
  { tag: tags.string, color: '#2b6cb0' },
  { tag: tags.comment, color: 'var(--ink-muted)', fontStyle: 'italic' },
  { tag: tags.operator, color: '#9c4221', fontWeight: '700' },
  { tag: tags.attributeName, color: '#6b46c1' },
  { tag: tags.punctuation, color: 'var(--ink-muted)' },
  { tag: tags.variableName, color: 'var(--ink)' },
]);

const dslLinter = linter((view) => {
  const source = view.state.doc.toString();
  const { errors } = parseDsl(source);
  const diags: Diagnostic[] = [];
  for (const err of errors) {
    const lineNum = Math.max(1, Math.min(err.line, view.state.doc.lines));
    const line = view.state.doc.line(lineNum);
    const from = Math.min(line.from + Math.max(0, err.column - 1), line.to);
    diags.push({
      from,
      to: Math.max(from + 1, Math.min(line.to, from + 8)),
      severity: 'error',
      message: err.message,
    });
  }
  return diags;
});

export function DslCodeEditor() {
  const {
    doc,
    activeDiagramId,
    dslErrors,
    setDsl,
    formatActiveDsl,
    autoLayoutActiveDiagram,
    setDirection,
    lastValidAst,
  } = useEditorStore();

  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const activeDiagram = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];
  const diagramIdRef = useRef<string | undefined>(activeDiagram?.id);
  diagramIdRef.current = activeDiagram?.id;

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: activeDiagram?.dsl ?? '',
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        EditorView.lineWrapping,
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        dslLanguage,
        syntaxHighlighting(dslHighlight),
        dslLinter,
        EditorView.contentAttributes.of({
          'aria-label': 'Diagram DSL code editor',
        }),
        EditorView.theme({
          '&': {
            height: '100%',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink)',
            fontSize: '12.5px',
          },
          '.cm-scroller': {
            overflow: 'auto',
            fontFamily: '"Cascadia Code", "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace',
          },
          '.cm-gutters': {
            backgroundColor: 'var(--bg-chrome)',
            color: 'var(--ink-muted)',
            borderRight: '1px solid var(--border)',
          },
          '.cm-activeLine': {
            backgroundColor: 'var(--bg-hover)',
          },
          '.cm-content': {
            caretColor: 'var(--accent)',
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && diagramIdRef.current) {
            setDsl(diagramIdRef.current, update.state.doc.toString(), true);
          }
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    view.scrollDOM.setAttribute('tabindex', '0');
    view.scrollDOM.setAttribute('aria-label', 'DSL editor scroll region');
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [activeDiagram?.id]);

  // Reflect external canvas edits back into CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeDiagram) return;
    const current = view.state.doc.toString();
    if (current !== activeDiagram.dsl) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: activeDiagram.dsl },
      });
    }
  }, [activeDiagram?.dsl]);

  if (!activeDiagram) return null;

  return (
    <div
      className="h-full flex flex-col border-l"
      style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
      aria-label="Diagram DSL editor"
    >
      <div
        className="px-3 py-2 border-b space-y-2"
        style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">DSL Code</span>
          {dslErrors.length === 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--accent)' }}
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              Valid
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--danger)' }}
              role="status"
            >
              <AlertCircle size={12} aria-hidden="true" />
              {dslErrors.length} {dslErrors.length === 1 ? 'error' : 'errors'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="dsl-direction">
            Flow direction
          </label>
          <select
            id="dsl-direction"
            className="dl-select flex-1 min-w-0"
            value={lastValidAst?.direction ?? 'right'}
            onChange={(e) => setDirection(e.target.value as 'right' | 'down')}
          >
            <option value="right">Flow: Right</option>
            <option value="down">Flow: Down</option>
          </select>
          <button
            type="button"
            className="dl-btn text-xs h-7 px-2.5"
            onClick={formatActiveDsl}
            title="Format DSL code"
          >
            <AlignLeft size={13} aria-hidden="true" />
            Format
          </button>
          <button
            type="button"
            className="dl-btn text-xs h-7 px-2.5"
            onClick={() => void autoLayoutActiveDiagram()}
            title="Run ELK auto layout"
          >
            <LayoutGrid size={13} aria-hidden="true" />
            Auto layout
          </button>
        </div>
      </div>

      <div ref={hostRef} className="flex-1 min-h-0 overflow-hidden" />

      {dslErrors.length > 0 && (
        <div
          className="border-t p-2.5 max-h-28 overflow-y-auto text-xs space-y-1"
          style={{
            background: 'var(--danger-soft)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
          role="alert"
        >
          <div className="font-semibold">
            Showing last valid diagram while errors are fixed:
          </div>
          {dslErrors.map((err, idx) => (
            <div key={idx} className="font-mono text-[11px]">
              Line {err.line}, col {err.column}: {err.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
