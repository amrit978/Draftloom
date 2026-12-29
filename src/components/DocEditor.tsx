import { useEffect, useMemo, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { common, createLowlight } from 'lowlight';
import {
  Bold,
  CheckSquare,
  Code2,
  ExternalLink,
  Heading2,
  Italic,
  Link2,
  List,
  MessageSquareQuote,
  Network,
  Plus,
  Table2,
} from 'lucide-react';
import { parseDsl } from '../core/dsl';
import {
  extractDiagramEmbeds,
  extractWikilinks,
  htmlToMarkdown,
  markdownToHtml,
} from '../core/markdown/markdownBridge';
import { sanitizeSvg } from '../core/render/sanitize';
import { renderDiagramSvg } from '../core/render/svgRenderer';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';

const lowlight = createLowlight(common);

export function DocEditor() {
  const { doc, setDocMd, setActiveDiagramId } = useEditorStore();
  const { documents, theme, setLayoutMode, layoutMode } = useAppStore();
  const openDocument = useEditorStore((s) => s.openDocument);

  const [sourceMode, setSourceMode] = useState(false);
  const [slashOpen, setSlashOpen] = useState(false);
  const [wikilinkOpen, setWikilinkOpen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlockLowlight.configure({ lowlight }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: doc ? markdownToHtml(doc.docMd) : '',
    onUpdate: ({ editor: ed }) => {
      if (!sourceMode) {
        const md = htmlToMarkdown(ed.getHTML());
        setDocMd(md);
      }
    },
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Document editor',
      },
      handleKeyDown: (_view, event) => {
        if (event.key === '/') {
          setSlashOpen(true);
        }
        return false;
      },
    },
  });

  // Sync editor when switching documents
  useEffect(() => {
    if (!editor || !doc || sourceMode) return;
    const currentMd = htmlToMarkdown(editor.getHTML()).trim();
    if (currentMd !== doc.docMd.trim()) {
      editor.commands.setContent(markdownToHtml(doc.docMd), { emitUpdate: false });
    }
  }, [doc?.meta.id, sourceMode, editor]);

  const embeds = useMemo(() => {
    if (!doc) return [];
    const ids = extractDiagramEmbeds(doc.docMd);
    return ids
      .map((id) => doc.diagrams.find((d) => d.id === id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [doc]);

  const outgoingLinks = useMemo(() => (doc ? extractWikilinks(doc.docMd) : []), [doc]);

  const backlinks = useMemo(() => {
    if (!doc) return [];
    const targetSlug = doc.meta.slug.toLowerCase();
    const targetTitle = doc.meta.title.toLowerCase();
    return documents.filter(
      (d) =>
        d.id !== doc.meta.id &&
        !d.trashed &&
        (d.snippet.toLowerCase().includes(targetSlug) ||
          d.snippet.toLowerCase().includes(targetTitle))
    );
  }, [documents, doc]);

  if (!doc) return null;

  const insertSnippet = (markdownSnippet: string, htmlSnippet?: string) => {
    if (sourceMode || !editor) {
      setDocMd(`${doc.docMd.trimEnd()}\n\n${markdownSnippet}\n`);
    } else if (htmlSnippet) {
      editor.chain().focus().insertContent(htmlSnippet).run();
    } else {
      editor.chain().focus().insertContent(markdownToHtml(markdownSnippet)).run();
    }
    setSlashOpen(false);
    setWikilinkOpen(false);
  };

  const wordCount = doc.docMd.trim() ? doc.docMd.trim().split(/\s+/).length : 0;

  return (
    <section
      className="h-full flex flex-col min-w-0"
      style={{ background: 'var(--bg-surface)' }}
      aria-label="Document pane"
    >
      {/* Formatting toolbar */}
      <div
        className="px-3 py-1.5 border-b flex flex-wrap items-center gap-1"
        style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
        role="toolbar"
        aria-label="Markdown formatting"
      >
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Heading 2"
          aria-label="Insert heading 2"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Bold"
          aria-label="Toggle bold"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Italic"
          aria-label="Toggle italic"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Bullet list"
          aria-label="Toggle bullet list"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Checklist"
          aria-label="Toggle checklist"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
        >
          <CheckSquare size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Callout"
          aria-label="Insert callout"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <MessageSquareQuote size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Code block"
          aria-label="Insert code block"
          disabled={sourceMode}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        >
          <Code2 size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost w-8 h-8 p-0"
          title="Table"
          aria-label="Insert table"
          disabled={sourceMode}
          onClick={() =>
            editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        >
          <Table2 size={14} aria-hidden="true" />
        </button>

        <div className="relative">
          <button
            type="button"
            className="dl-btn text-xs h-8 px-2"
            onClick={() => setSlashOpen((v) => !v)}
            aria-expanded={slashOpen}
          >
            <Plus size={13} aria-hidden="true" />
            Slash menu
          </button>
          {slashOpen && (
            <div
              className="absolute left-0 top-9 z-30 w-56 dl-card p-1 space-y-0.5"
              style={{ boxShadow: 'var(--shadow-float)' }}
              role="menu"
            >
              <button
                type="button"
                role="menuitem"
                className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                onClick={() =>
                  insertSnippet(
                    '> [!NOTE]\n> Write important context or decision notes here.',
                    '<blockquote><p>[!NOTE] Write important context or decision notes here.</p></blockquote>'
                  )
                }
              >
                Callout note
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                onClick={() => {
                  editor
                    ?.chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run();
                  setSlashOpen(false);
                }}
              >
                Table (3x3)
              </button>
              <button
                type="button"
                role="menuitem"
                className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                onClick={() =>
                  insertSnippet('- [ ] Action item', '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Action item</p></li></ul>')
                }
              >
                Checklist item
              </button>
              {doc.diagrams.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  role="menuitem"
                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                  onClick={() => insertSnippet(`[[diagram:${d.id}]]`, `<p>[[diagram:${d.id}]]</p>`)}
                >
                  <Network size={13} aria-hidden="true" />
                  Embed: {d.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            className="dl-btn dl-btn-ghost text-xs h-8 px-2"
            onClick={() => setWikilinkOpen((v) => !v)}
            aria-expanded={wikilinkOpen}
          >
            <Link2 size={13} aria-hidden="true" />
            Wikilink
          </button>
          {wikilinkOpen && (
            <div
              className="absolute left-0 top-9 z-30 w-60 dl-card p-1 space-y-0.5 max-h-56 overflow-y-auto"
              style={{ boxShadow: 'var(--shadow-float)' }}
              role="menu"
            >
              {documents
                .filter((d) => !d.trashed && !d.isTemplate && d.id !== doc.meta.id)
                .map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    role="menuitem"
                    className="w-full dl-btn dl-btn-ghost justify-start text-xs truncate"
                    onClick={() => insertSnippet(`[[${d.slug}]]`, `<p>[[${d.slug}]]</p>`)}
                  >
                    [[{d.slug}]]
                  </button>
                ))}
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] font-mono" style={{ color: 'var(--ink-muted)' }}>
            {wordCount} words
          </span>
          <button
            type="button"
            className="dl-btn text-xs h-7"
            aria-pressed={sourceMode}
            onClick={() => setSourceMode((v) => !v)}
          >
            {sourceMode ? 'Rich view' : 'Markdown'}
          </button>
        </div>
      </div>

      {/* Scrollable Editor Surface */}
      <div className="flex-1 overflow-y-auto">
        {sourceMode ? (
          <div className="p-4 h-full">
            <label htmlFor="raw-markdown-source" className="sr-only">
              Raw Markdown source
            </label>
            <textarea
              id="raw-markdown-source"
              className="w-full h-full min-h-[420px] font-mono text-[13px] p-3 dl-input resize-none leading-relaxed"
              value={doc.docMd}
              onChange={(e) => setDocMd(e.target.value)}
            />
          </div>
        ) : (
          <div className="dl-tiptap">
            <EditorContent editor={editor} />
          </div>
        )}

        {/* Live Diagram Embeds */}
        {embeds.length > 0 && (
          <div
            className="px-6 py-4 border-t space-y-3"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-canvas)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              Live diagram embeds
            </div>
            <div className="grid grid-cols-1 gap-3">
              {embeds.map((diagram) => {
                const parsed = parseDsl(diagram.dsl);
                const svg = parsed.ast
                  ? renderDiagramSvg(parsed.ast, diagram.layout, {
                      theme,
                      maxWidth: 640,
                      padding: 20,
                    })
                  : null;
                return (
                  <button
                    key={diagram.id}
                    type="button"
                    className="dl-card p-3 text-left w-full"
                    onClick={() => {
                      setActiveDiagramId(diagram.id);
                      if (layoutMode === 'document') setLayoutMode('split');
                    }}
                    aria-label={`Open embedded diagram ${diagram.name}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold">{diagram.name}</span>
                      <span
                        className="text-[11px] inline-flex items-center gap-1"
                        style={{ color: 'var(--accent)' }}
                      >
                        Open source diagram
                        <ExternalLink size={11} aria-hidden="true" />
                      </span>
                    </div>
                    {svg ? (
                      <div
                        className="w-full overflow-hidden flex items-center justify-center [&>svg]:max-w-full [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{ __html: sanitizeSvg(svg) }}
                      />
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--danger)' }}>
                        Diagram has syntax errors. Open it to inspect line diagnostics.
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Wikilinks & Backlinks */}
        {(outgoingLinks.length > 0 || backlinks.length > 0) && (
          <div
            className="px-6 py-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-chrome)' }}
          >
            <div>
              <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                Outgoing wikilinks ({outgoingLinks.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {outgoingLinks.length === 0 && (
                  <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    None
                  </span>
                )}
                {outgoingLinks.map((slug) => {
                  const match = documents.find(
                    (d) =>
                      d.slug.toLowerCase() === slug.toLowerCase() ||
                      d.title.toLowerCase() === slug.toLowerCase()
                  );
                  return (
                    <button
                      key={slug}
                      type="button"
                      className="dl-btn text-xs h-7 px-2 font-mono"
                      disabled={!match}
                      onClick={() => match && void openDocument(match.id)}
                    >
                      [[{slug}]]
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                Backlinks ({backlinks.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {backlinks.length === 0 && (
                  <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    No other documents link here yet.
                  </span>
                )}
                {backlinks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="dl-btn text-xs h-7 px-2"
                    onClick={() => void openDocument(b.id)}
                  >
                    {b.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
