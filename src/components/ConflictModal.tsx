import { AlertTriangle } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

export function ConflictModal() {
  const { conflict, doc, saveNow, reloadFromDisk, duplicateConflictCopy } = useEditorStore();

  return (
    <Modal
      open={Boolean(conflict && doc)}
      onClose={() => {
        /* Explicit choice required to avoid silent overwrite */
      }}
      title="External file change detected"
      description="This file changed on disk after you opened it. Draftloom refused to overwrite it automatically."
      widthClass="max-w-lg"
    >
      <div className="space-y-4 text-sm">
        <div
          className="p-3 rounded border flex items-start gap-2.5 text-xs"
          style={{
            background: 'var(--warn-soft)',
            borderColor: 'var(--warn)',
            color: 'var(--warn)',
          }}
        >
          <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          <div>{conflict?.message}</div>
        </div>

        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
          Disk hash: <code className="font-mono">{conflict?.diskHash.slice(0, 12)}</code>
        </p>

        <div className="flex flex-col sm:flex-row gap-2 justify-end">
          <button
            type="button"
            className="dl-btn"
            onClick={() => void reloadFromDisk()}
          >
            Keep disk version
          </button>
          <button
            type="button"
            className="dl-btn"
            onClick={() => void duplicateConflictCopy()}
          >
            Save local as copy
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-danger"
            onClick={() => void saveNow(true)}
          >
            Overwrite disk with local
          </button>
        </div>
      </div>
    </Modal>
  );
}
