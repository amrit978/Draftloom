import { useState } from 'react';
import { DEFAULT_SHORTCUTS, formatShortcutDisplay } from '../store/shortcuts';
import { useAppStore } from '../store/useAppStore';
import { Modal } from './ui/Modal';

export function HelpShortcutsModal() {
  const { activeModal, closeModal, shortcuts, updateShortcut, resetShortcuts } = useAppStore();
  const open = activeModal === 'help';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftKey, setDraftKey] = useState('');

  const groups = ['Global', 'Canvas Tools', 'Canvas Actions', 'Editor'] as const;

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Keyboard shortcuts & DSL reference"
      description="All shortcuts can be remapped locally. Every drag action has a keyboard alternative in the Outline view."
      widthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex justify-end">
          <button type="button" className="dl-btn text-xs" onClick={resetShortcuts}>
            Reset defaults
          </button>
        </div>

        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group}>
              <h3 className="text-xs font-semibold mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                {group}
              </h3>
              <div className="dl-card divide-y" style={{ borderColor: 'var(--border)' }}>
                {DEFAULT_SHORTCUTS.filter((s) => s.group === group).map((s) => (
                  <div
                    key={s.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span>{s.label}</span>
                    {editingId === s.id ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (draftKey.trim()) updateShortcut(s.id, draftKey.trim());
                          setEditingId(null);
                        }}
                      >
                        <label htmlFor={`shortcut-${s.id}`} className="sr-only">
                          New shortcut for {s.label}
                        </label>
                        <input
                          id={`shortcut-${s.id}`}
                          className="dl-input font-mono text-xs w-28 py-0.5"
                          value={draftKey}
                          onChange={(e) => setDraftKey(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="dl-btn dl-btn-primary text-xs h-6 px-2">
                          Save
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="dl-btn font-mono text-[11px] h-6 px-2"
                        onClick={() => {
                          setEditingId(s.id);
                          setDraftKey(shortcuts[s.id] ?? s.defaultKey);
                        }}
                        title="Click to remap shortcut"
                      >
                        {formatShortcutDisplay(shortcuts[s.id] ?? s.defaultKey)}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="dl-card p-3 space-y-1.5 text-xs">
          <div className="font-semibold">Quick DSL example</div>
          <pre className="font-mono text-[11px] overflow-x-auto" style={{ color: 'var(--ink-muted)' }}>
{`diagram architecture "Sample"
direction right
group vpc "Network" {
  api "API Gateway" [icon: aws/api-gateway]
  fn "Worker" [icon: aws/lambda]
}
db "Orders" [icon: aws/rds]
api -> fn : "Invoke"
fn --> db : "Async write"`}
          </pre>
        </div>
      </div>
    </Modal>
  );
}
