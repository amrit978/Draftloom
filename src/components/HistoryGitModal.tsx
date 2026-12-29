import { useEffect, useState } from 'react';
import { GitBranch, History, RotateCcw } from 'lucide-react';
import { getBackend } from '../backend';
import type { GitStatusResult } from '../backend/types';
import { computeLineDiff } from '../core/ai/engine';
import type { SnapshotEntry, WorkspaceDocument } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

export function HistoryGitModal() {
  const { activeModal, closeModal, announce } = useAppStore();
  const { doc, applyExternalDocument } = useEditorStore();
  const open = activeModal === 'history-git';

  const [tab, setTab] = useState<'snapshots' | 'git'>('snapshots');
  const [snapshots, setSnapshots] = useState<SnapshotEntry[]>([]);
  const [snapLabel, setSnapLabel] = useState('');
  const [previewDoc, setPreviewDoc] = useState<WorkspaceDocument | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [gitStatus, setGitStatus] = useState<GitStatusResult | null>(null);
  const [gitDiff, setGitDiff] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    const backend = getBackend();
    if (doc) {
      setSnapshots(await backend.listSnapshots(doc.meta.id));
    }
    const status = await backend.getGitStatus();
    setGitStatus(status);
    setGitDiff(await backend.getGitDiff());
  };

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    setPreviewDoc(null);
    setPreviewId(null);
    void loadData();
  }, [open, doc?.meta.id]);

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc) return;
    const snap = await getBackend().createSnapshot(doc.meta.id, snapLabel || 'Checkpoint');
    setSnapLabel('');
    setFeedback(`Saved snapshot "${snap.label}".`);
    await loadData();
  };

  const handlePreview = async (id: string) => {
    const snapDoc = await getBackend().getSnapshotDocument(id);
    setPreviewId(id);
    setPreviewDoc(snapDoc);
  };

  const handleRestore = async (id: string) => {
    const restored = await getBackend().restoreSnapshot(id);
    if (restored) {
      applyExternalDocument(restored);
      setFeedback('Restored snapshot.');
      announce('Document restored from snapshot.');
      setPreviewDoc(null);
    }
  };

  const diffLines =
    doc && previewDoc ? computeLineDiff(previewDoc.docMd, doc.docMd) : [];

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="History & Git"
      description="Local snapshots and native Git operations using your existing credentials. Force push is disabled."
      widthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex gap-1 border-b pb-2" style={{ borderColor: 'var(--border)' }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'snapshots'}
            className="dl-btn text-xs"
            style={{
              background: tab === 'snapshots' ? 'var(--bg-active)' : undefined,
              borderColor: tab === 'snapshots' ? 'var(--accent)' : undefined,
            }}
            onClick={() => setTab('snapshots')}
          >
            <History size={13} aria-hidden="true" />
            Local snapshots ({snapshots.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'git'}
            className="dl-btn text-xs"
            style={{
              background: tab === 'git' ? 'var(--bg-active)' : undefined,
              borderColor: tab === 'git' ? 'var(--accent)' : undefined,
            }}
            onClick={() => setTab('git')}
          >
            <GitBranch size={13} aria-hidden="true" />
            Git
          </button>
        </div>

        {feedback && (
          <div
            className="p-2.5 rounded border text-xs"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
            role="status"
          >
            {feedback}
          </div>
        )}

        {tab === 'snapshots' && (
          <div className="space-y-3">
            {doc && (
              <form onSubmit={handleCreateSnapshot} className="flex gap-2">
                <label htmlFor="snap-label" className="sr-only">
                  Snapshot label
                </label>
                <input
                  id="snap-label"
                  className="dl-input flex-1 text-xs"
                  placeholder="Checkpoint label (e.g. Before refactor)"
                  value={snapLabel}
                  onChange={(e) => setSnapLabel(e.target.value)}
                />
                <button type="submit" className="dl-btn dl-btn-primary text-xs">
                  Save snapshot
                </button>
              </form>
            )}

            {snapshots.length === 0 && (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
                No snapshots saved for this document yet.
              </p>
            )}

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {snapshots.map((s) => (
                <div
                  key={s.id}
                  className="dl-card px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold">{s.label}</div>
                    <div className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {s.createdAt.replace('T', ' ').slice(0, 19)} ({s.contentHash.slice(0, 8)})
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="dl-btn text-xs h-7"
                      onClick={() => void handlePreview(s.id)}
                    >
                      Diff
                    </button>
                    <button
                      type="button"
                      className="dl-btn dl-btn-primary text-xs h-7"
                      onClick={() => void handleRestore(s.id)}
                    >
                      <RotateCcw size={12} aria-hidden="true" />
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {previewDoc && previewId && (
              <div className="dl-card p-3 space-y-1.5">
                <div className="text-xs font-semibold">Document diff (snapshot vs current)</div>
                <pre
                  className="text-[11px] font-mono max-h-48 overflow-y-auto p-2 rounded border"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg-canvas)' }}
                >
                  {diffLines.map((ln, idx) => (
                    <div
                      key={idx}
                      style={{
                        color:
                          ln.kind === 'add'
                            ? 'var(--accent)'
                            : ln.kind === 'remove'
                              ? 'var(--danger)'
                              : 'var(--ink-muted)',
                      }}
                    >
                      {ln.kind === 'add' ? '+ ' : ln.kind === 'remove' ? '- ' : '  '}
                      {ln.text}
                    </div>
                  ))}
                </pre>
              </div>
            )}
          </div>
        )}

        {tab === 'git' && gitStatus && (
          <div className="space-y-3 text-xs">
            <div className="dl-card p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  Branch: <span className="font-mono font-semibold">{gitStatus.branch}</span>
                </div>
                <div className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                  ahead {gitStatus.ahead} / behind {gitStatus.behind}
                </div>
              </div>
              {gitStatus.message && (
                <p style={{ color: 'var(--ink-muted)' }}>{gitStatus.message}</p>
              )}
              {gitStatus.hasConflicts && (
                <p className="font-semibold" style={{ color: 'var(--danger)' }}>
                  Merge conflicts detected. Resolve conflicts before committing or pushing.
                </p>
              )}
            </div>

            <div className="dl-card p-3 space-y-1">
              <div className="font-semibold">Changed files ({gitStatus.files.length})</div>
              {gitStatus.files.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)' }}>Working tree clean.</p>
              ) : (
                <ul className="font-mono text-[11px] space-y-0.5">
                  {gitStatus.files.map((f) => (
                    <li
                      key={f.path}
                      style={{ color: f.status === 'conflict' ? 'var(--danger)' : 'var(--ink)' }}
                    >
                      [{f.status.toUpperCase()}] {f.path}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <pre
              className="dl-card p-2.5 font-mono text-[11px] max-h-40 overflow-y-auto whitespace-pre-wrap"
              style={{ background: 'var(--bg-canvas)' }}
            >
              {gitDiff}
            </pre>

            <form
              className="flex flex-wrap gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await getBackend().gitCommit(commitMsg);
                setFeedback(res.message);
                if (res.ok) setCommitMsg('');
                await loadData();
              }}
            >
              <label htmlFor="git-commit-msg" className="sr-only">
                Commit message
              </label>
              <input
                id="git-commit-msg"
                className="dl-input flex-1 min-w-48 text-xs"
                placeholder="Commit message"
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
              />
              <button type="submit" className="dl-btn dl-btn-primary text-xs">
                Commit
              </button>
              <button
                type="button"
                className="dl-btn text-xs"
                onClick={async () => {
                  const res = await getBackend().gitPull();
                  setFeedback(res.message);
                  await loadData();
                }}
              >
                Pull
              </button>
              <button
                type="button"
                className="dl-btn text-xs"
                onClick={async () => {
                  const res = await getBackend().gitPush();
                  setFeedback(res.message);
                  await loadData();
                }}
              >
                Push
              </button>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
}
