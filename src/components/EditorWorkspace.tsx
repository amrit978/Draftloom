import { useRef } from 'react';
import {
  ChevronLeft,
  Download,
  GitBranch,
  HelpCircle,
  ListTree,
  MessageSquare,
  Redo2,
  Save,
  Search,
  Settings,
  Sparkles,
  Undo2,
  Users,
} from 'lucide-react';
import type { EditorLayoutMode } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { CommentsPanel } from './CommentsPanel';
import { ConflictModal } from './ConflictModal';
import { DiagramCanvas } from './DiagramCanvas';
import { DocEditor } from './DocEditor';
import { DslCodeEditor } from './DslCodeEditor';
import { OutlinePanel } from './OutlinePanel';

export function EditorWorkspace() {
  const {
    layoutMode,
    splitRatio,
    showOutline,
    showComments,
    showCodePane,
    setLayoutMode,
    setSplitRatio,
    toggleOutline,
    toggleComments,
    openModal,
  } = useAppStore();
  const {
    doc,
    saveStatus,
    past,
    future,
    closeDocument,
    setTitle,
    saveNow,
    undo,
    redo,
  } = useEditorStore();

  const containerRef = useRef<HTMLDivElement>(null);

  if (!doc) return null;

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      const next = (ev.clientX - rect.left) / rect.width;
      setSplitRatio(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const modes: Array<{ id: EditorLayoutMode; label: string }> = [
    { id: 'document', label: 'Document' },
    { id: 'split', label: 'Both' },
    { id: 'canvas', label: 'Canvas' },
  ];

  const statusLabel =
    saveStatus === 'saved'
      ? 'Saved locally'
      : saveStatus === 'saving'
        ? 'Saving...'
        : saveStatus === 'conflict'
          ? 'Conflict'
          : saveStatus === 'error'
            ? 'Save error (draft backed up)'
            : 'Unsaved changes';

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: 'var(--bg-canvas)' }}>
      {/* Top Bar */}
      <header
        className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            className="dl-btn dl-btn-ghost h-8 px-2"
            onClick={() => {
              if (useEditorStore.getState().dirty) {
                void saveNow().then(() => closeDocument());
              } else {
                closeDocument();
              }
            }}
            aria-label="Back to dashboard"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Projects
          </button>
          <label htmlFor="editor-doc-title" className="sr-only">
            Document title
          </label>
          <input
            id="editor-doc-title"
            className="dl-input text-sm font-semibold py-1 px-2 min-w-44 w-64 max-w-80 bg-transparent border-transparent hover:border-[var(--border)] focus:border-[var(--accent)]"
            value={doc.meta.title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            disabled={past.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            onClick={undo}
          >
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            disabled={future.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            onClick={redo}
          >
            <Redo2 size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Document / Both / Canvas Switcher */}
        <div
          className="inline-flex rounded-md border p-0.5"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
          role="tablist"
          aria-label="Editor layout mode"
        >
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={layoutMode === m.id}
              className="px-2.5 py-1 rounded text-xs font-medium"
              style={{
                background: layoutMode === m.id ? 'var(--accent)' : 'transparent',
                color: layoutMode === m.id ? 'var(--accent-ink)' : 'var(--ink)',
              }}
              onClick={() => setLayoutMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            className="dl-btn text-xs h-8 px-2"
            aria-label="Search (Ctrl+K)"
            onClick={() => openModal('command')}
          >
            <Search size={13} aria-hidden="true" />
            <span className="hidden lg:inline">Search</span>
          </button>
          <button
            type="button"
            className="dl-btn text-xs h-8 px-2"
            onClick={() => openModal('export-import')}
          >
            <Download size={13} aria-hidden="true" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            type="button"
            className="dl-btn text-xs h-8 px-2"
            onClick={() => openModal('ai')}
          >
            <Sparkles size={13} aria-hidden="true" />
            <span className="hidden sm:inline">AI</span>
          </button>
          <button
            type="button"
            className="dl-btn text-xs h-8 px-2"
            onClick={() => openModal('history-git')}
          >
            <GitBranch size={13} aria-hidden="true" />
            <span className="hidden lg:inline">History</span>
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            aria-label="LAN collaboration"
            title="Optional LAN collaboration"
            onClick={() => openModal('collab')}
          >
            <Users size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            style={{
              background: showComments ? 'var(--bg-active)' : undefined,
              color: showComments ? 'var(--accent)' : undefined,
            }}
            aria-pressed={showComments}
            aria-label="Toggle comments panel"
            title="Comments"
            onClick={toggleComments}
          >
            <MessageSquare size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            style={{
              background: showOutline ? 'var(--bg-active)' : undefined,
              color: showOutline ? 'var(--accent)' : undefined,
            }}
            aria-pressed={showOutline}
            aria-label="Toggle outline tree editor"
            title="Outline"
            onClick={toggleOutline}
          >
            <ListTree size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            aria-label="Save now"
            title="Save (Ctrl+S)"
            onClick={() => void saveNow()}
          >
            <Save size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            aria-label="Settings"
            title="Settings"
            onClick={() => openModal('settings')}
          >
            <Settings size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            aria-label="Help and shortcuts"
            title="Shortcuts (?)"
            onClick={() => openModal('help')}
          >
            <HelpCircle size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main ref={containerRef} className="flex-1 min-h-0 flex overflow-hidden">
        {(layoutMode === 'document' || layoutMode === 'split') && (
          <div
            className="h-full min-w-0"
            style={{
              width: layoutMode === 'split' ? `${splitRatio * 100}%` : '100%',
            }}
          >
            <DocEditor />
          </div>
        )}

        {layoutMode === 'split' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize document and canvas panes"
            aria-valuemin={22}
            aria-valuemax={78}
            aria-valuenow={Math.round(splitRatio * 100)}
            tabIndex={0}
            className="w-1.5 shrink-0 cursor-col-resize border-x transition-colors"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--bg-chrome)',
            }}
            onPointerDown={startResize}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplitRatio(splitRatio - 0.04);
              if (e.key === 'ArrowRight') setSplitRatio(splitRatio + 0.04);
            }}
          />
        )}

        {(layoutMode === 'canvas' || layoutMode === 'split') && (
          <div className="flex-1 min-w-0 flex h-full overflow-hidden">
            <div className="flex-1 min-w-0 h-full">
              <DiagramCanvas />
            </div>
            {showCodePane && (
              <div className="w-80 xl:w-[348px] shrink-0 h-full hidden md:block">
                <DslCodeEditor />
              </div>
            )}
          </div>
        )}

        {showOutline && <OutlinePanel />}
        {showComments && <CommentsPanel />}
      </main>

      {/* Status Bar */}
      <footer
        className="px-3 py-1 border-t flex items-center justify-between text-[11px] shrink-0"
        style={{
          background: 'var(--bg-chrome)',
          borderColor: 'var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="font-medium"
            style={{
              color:
                saveStatus === 'conflict' || saveStatus === 'error'
                  ? 'var(--danger)'
                  : 'var(--ink)',
            }}
            role="status"
          >
            {statusLabel}
          </span>
          <span className="font-mono hidden sm:inline">
            {doc.meta.slug}.dloom/
          </span>
        </div>
        <div className="font-mono">
          {doc.diagrams.length} {doc.diagrams.length === 1 ? 'diagram' : 'diagrams'} | local-first | MIT
        </div>
      </footer>

      <ConflictModal />
    </div>
  );
}
