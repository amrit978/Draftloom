import { useState } from 'react';
import type { ShapeKind } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

const SHAPES: Array<{ shape: ShapeKind; label: string; description: string }> = [
  { shape: 'rectangle', label: 'Rectangle', description: 'Standard process box' },
  { shape: 'rounded', label: 'Rounded rectangle', description: 'Service or step' },
  { shape: 'ellipse', label: 'Ellipse', description: 'Start / end event' },
  { shape: 'diamond', label: 'Diamond', description: 'Decision gateway' },
  { shape: 'triangle', label: 'Triangle', description: 'Warning or delta node' },
  { shape: 'parallelogram', label: 'Parallelogram', description: 'Input / output' },
  { shape: 'hexagon', label: 'Hexagon', description: 'Preparation / job' },
  { shape: 'cylinder', label: 'Cylinder (Database)', description: 'Relational or KV store' },
  { shape: 'cloud', label: 'Cloud', description: 'External network or region' },
  { shape: 'document', label: 'Document', description: 'Spec, log, or artifact' },
  { shape: 'queue', label: 'Queue', description: 'Message broker or buffer' },
  { shape: 'actor', label: 'Actor / User', description: 'Person or caller' },
  { shape: 'sticky', label: 'Sticky note', description: 'Callout annotation' },
  { shape: 'text', label: 'Text block', description: 'Free-form label' },
  { shape: 'frame', label: 'Frame container', description: 'Named grouping boundary' },
];

export function InsertMenuModal() {
  const { activeModal, closeModal, openModal } = useAppStore();
  const { addNode, addDiagram, addImageAsset, updateNodeLayout } = useEditorStore();
  const open = activeModal === 'insert';
  const [query, setQuery] = useState('');

  const filtered = SHAPES.filter(
    (s) =>
      s.label.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase())
  );

  const handleImageFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const assetId = addImageAsset(file.name, file.type || 'image/png', dataUrl);
      const nodeId = addNode({ label: file.name, shape: 'image' });
      if (nodeId && assetId) updateNodeLayout(nodeId, { imageAssetId: assetId }, true);
      closeModal();
    };
    reader.readAsDataURL(file);
  };

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Insert element"
      description="Add any shape, icon, image, or diagram-as-code block."
      widthClass="max-w-xl"
    >
      <div className="space-y-3">
        <label htmlFor="insert-search" className="sr-only">
          Search insertable items
        </label>
        <input
          id="insert-search"
          className="dl-input w-full"
          placeholder="Search shapes, database, queue, frame..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="dl-btn text-xs"
            onClick={() => openModal('icons')}
          >
            Browse icon sets
          </button>
          <label className="dl-btn text-xs cursor-pointer">
            Insert image file
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImageFile(file);
              }}
            />
          </label>
          <button
            type="button"
            className="dl-btn text-xs"
            onClick={() => {
              addDiagram('New Diagram', 'flowchart');
              closeModal();
            }}
          >
            Add diagram-as-code tab
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto">
          {filtered.map((item) => (
            <button
              key={item.shape}
              type="button"
              className="dl-card p-2.5 text-left hover:border-[var(--accent)]"
              onClick={() => {
                addNode({
                  label: item.shape === 'text' ? 'Text' : '',
                  shape: item.shape,
                });
                closeModal();
              }}
            >
              <div className="text-sm font-medium">{item.label}</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {item.description}
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
