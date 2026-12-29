import { useState } from 'react';
import { Check, MessageSquare, Trash2 } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';

export function CommentsPanel() {
  const {
    doc,
    activeDiagramId,
    selectedNodeIds,
    addComment,
    toggleResolveComment,
    addCommentReply,
    deleteComment,
    setSelection,
  } = useEditorStore();

  const [newText, setNewText] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const activeDiagram = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];
  if (!activeDiagram) return null;
  const comments = activeDiagram.layout.comments;

  return (
    <aside
      className="w-72 shrink-0 border-l flex flex-col overflow-hidden"
      style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
      aria-label="Pinned comments"
    >
      <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 className="text-xs font-semibold flex items-center gap-1.5">
          <MessageSquare size={13} aria-hidden="true" />
          Comments ({comments.length})
        </h2>
        <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          Works offline in your local layout file
        </p>
      </div>

      <form
        className="p-2.5 border-b space-y-1.5"
        style={{ borderColor: 'var(--border)' }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!newText.trim()) return;
          const nodeId = selectedNodeIds[0];
          const nodeBox = nodeId ? activeDiagram.layout.nodes[nodeId] : undefined;
          addComment(nodeBox ? nodeBox.x + nodeBox.width : 120, nodeBox ? nodeBox.y : 120, newText, nodeId);
          setNewText('');
        }}
      >
        <label htmlFor="new-comment-text" className="sr-only">
          Add comment
        </label>
        <textarea
          id="new-comment-text"
          className="dl-input w-full text-xs resize-none"
          rows={2}
          placeholder={
            selectedNodeIds[0]
              ? `Comment on "${selectedNodeIds[0]}"...`
              : 'Add a pinned comment...'
          }
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
        />
        <button type="submit" className="dl-btn dl-btn-primary w-full text-xs h-7">
          Pin comment
        </button>
      </form>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {comments.length === 0 && (
          <p className="text-xs text-center py-6" style={{ color: 'var(--ink-muted)' }}>
            No comments on this diagram yet.
          </p>
        )}
        {comments.map((c) => (
          <div
            key={c.id}
            className="dl-card p-2.5 space-y-2 text-xs"
            style={{ opacity: c.resolved ? 0.68 : 1 }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-semibold">{c.author}</span>
                {c.nodeId && (
                  <button
                    type="button"
                    className="ml-1.5 font-mono text-[10px] underline"
                    style={{ color: 'var(--accent)' }}
                    onClick={() => setSelection([c.nodeId!], [])}
                  >
                    @{c.nodeId}
                  </button>
                )}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="dl-btn dl-btn-ghost w-7 h-7 min-w-7 p-0"
                  aria-label={c.resolved ? 'Reopen comment' : 'Resolve comment'}
                  onClick={() => toggleResolveComment(c.id)}
                >
                  <Check size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="dl-btn dl-btn-ghost w-7 h-7 min-w-7 p-0"
                  aria-label="Delete comment"
                  onClick={() => deleteComment(c.id)}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="leading-relaxed">{c.text}</p>
            {c.replies.map((r) => (
              <div
                key={r.id}
                className="pl-2 border-l text-[11px]"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                <span className="font-semibold">{r.author}:</span> {r.text}
              </div>
            ))}
            <form
              className="flex gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                const val = replyText[c.id]?.trim();
                if (!val) return;
                addCommentReply(c.id, val);
                setReplyText((prev) => ({ ...prev, [c.id]: '' }));
              }}
            >
              <label htmlFor={`reply-${c.id}`} className="sr-only">
                Reply to comment
              </label>
              <input
                id={`reply-${c.id}`}
                className="dl-input flex-1 min-w-0 text-[11px] py-0.5"
                placeholder="Reply..."
                value={replyText[c.id] ?? ''}
                onChange={(e) => setReplyText((prev) => ({ ...prev, [c.id]: e.target.value }))}
              />
              <button type="submit" className="dl-btn text-[11px] h-6 px-2">
                Reply
              </button>
            </form>
          </div>
        ))}
      </div>
    </aside>
  );
}
