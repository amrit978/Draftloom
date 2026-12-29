import { useEffect, useState } from 'react';
import { FileText, Network, Search, Sparkles, Tag } from 'lucide-react';
import { getBackend } from '../backend';
import type { SearchHit } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

export function CommandPalette() {
  const { activeModal, closeModal, openModal, setTheme, theme } = useAppStore();
  const openDocument = useEditorStore((s) => s.openDocument);
  const open = activeModal === 'command';

  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHits([]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!query.trim()) {
      setHits([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    getBackend()
      .search(query)
      .then((res) => {
        if (!cancelled) {
          setHits(res);
          setSearching(false);
        }
      })
      .catch(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, open]);

  const sourceIcon = (source: SearchHit['matchSource']) => {
    if (source === 'diagram') return <Network size={14} aria-hidden="true" />;
    if (source === 'tag') return <Tag size={14} aria-hidden="true" />;
    return <FileText size={14} aria-hidden="true" />;
  };

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Search & commands"
      description="Search titles, document text, tags, and diagram node labels."
      widthClass="max-w-xl"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--ink-muted)' }}
          />
          <label htmlFor="cmd-search-input" className="sr-only">
            Search workspace
          </label>
          <input
            id="cmd-search-input"
            className="dl-input w-full pl-9"
            placeholder="Search docs, diagram labels, SQL entities..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {searching && (
          <div className="text-xs px-1" style={{ color: 'var(--ink-muted)' }}>
            Searching...
          </div>
        )}

        {query.trim() && !searching && hits.length === 0 && (
          <div className="text-sm py-4 text-center" style={{ color: 'var(--ink-muted)' }}>
            No matches for &ldquo;{query}&rdquo;.
          </div>
        )}

        {hits.length > 0 && (
          <div className="space-y-1" role="listbox" aria-label="Search results">
            {hits.map((hit) => (
              <button
                key={`${hit.documentId}-${hit.matchSource}`}
                type="button"
                role="option"
                aria-selected="false"
                className="w-full text-left p-2.5 rounded border flex items-start gap-2.5"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-canvas)' }}
                onClick={() => {
                  void openDocument(hit.documentId);
                  closeModal();
                }}
              >
                <span className="mt-0.5 shrink-0" style={{ color: 'var(--accent)' }}>
                  {sourceIcon(hit.matchSource)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm truncate">{hit.title}</div>
                  <div className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
                    [{hit.matchSource}] {hit.snippet}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="pt-2 border-t space-y-1" style={{ borderColor: 'var(--border)' }}>
          <div className="text-xs font-semibold px-1" style={{ color: 'var(--ink-muted)' }}>
            Quick actions
          </div>
          <button
            type="button"
            className="w-full dl-btn dl-btn-ghost justify-start"
            onClick={() => openModal('ai')}
          >
            <Sparkles size={14} aria-hidden="true" />
            Open AI prompt-to-diagram (Ctrl+J)
          </button>
          <button
            type="button"
            className="w-full dl-btn dl-btn-ghost justify-start"
            onClick={() => {
              setTheme(theme === 'dark' ? 'light' : 'dark');
              closeModal();
            }}
          >
            Switch theme to {theme === 'dark' ? 'light' : 'dark'}
          </button>
          <button
            type="button"
            className="w-full dl-btn dl-btn-ghost justify-start"
            onClick={() => openModal('export-import')}
          >
            Open Import / Export
          </button>
          <button
            type="button"
            className="w-full dl-btn dl-btn-ghost justify-start"
            onClick={() => openModal('history-git')}
          >
            Open Snapshots &amp; Git
          </button>
        </div>
      </div>
    </Modal>
  );
}
