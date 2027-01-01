import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { getBackend } from '../backend';
import { ICON_CATEGORIES, searchIcons, type IconCategory } from '../core/icons/catalog';
import { sanitizeSvg, validateCustomAssetPath } from '../core/render/sanitize';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

export function IconPaletteModal() {
  const { activeModal, closeModal, refreshWorkspace, setShowHome, announce } = useAppStore();
  const { doc, addNode, addImageAsset, openDocument } = useEditorStore();
  const open = activeModal === 'icons';

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IconCategory | 'all'>('all');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const results = useMemo(() => searchIcons(query, category), [query, category]);

  const ensureOpenDocument = async (): Promise<boolean> => {
    if (useEditorStore.getState().doc) return true;
    const created = await getBackend().createDocument({
      title: 'Untitled Project',
      folderId: null,
    });
    await refreshWorkspace();
    setShowHome(false);
    await openDocument(created.meta.id);
    return true;
  };

  const handleSvgUpload = async (file: File) => {
    await ensureOpenDocument();
    const text = await file.text();
    const clean = sanitizeSvg(text);
    const safeName = validateCustomAssetPath(file.name);
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
    const assetId = addImageAsset(safeName, 'image/svg+xml', dataUrl);
    if (assetId) {
      const id = addNode({ label: safeName.replace(/\.svg$/i, ''), shape: 'image' });
      if (id) {
        useEditorStore.getState().updateNodeLayout(id, { imageAssetId: assetId }, true);
      }
      setUploadStatus(`Sanitized and inserted "${safeName}".`);
      announce(`Inserted custom SVG icon ${safeName}.`);
      closeModal();
    }
  };

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Icon palette"
      description={
        doc
          ? 'Original MIT-licensed geometric glyphs plus sanitized custom SVG upload.'
          : 'Select any icon to start a new project and insert it onto the canvas.'
      }
      widthClass="max-w-3xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="icon-search" className="sr-only">
            Search icons
          </label>
          <input
            id="icon-search"
            className="dl-input flex-1 min-w-48"
            placeholder="Search AWS, Lambda, RDS, Kubernetes, GCP, queue..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <label className="dl-btn text-xs cursor-pointer">
            <Upload size={13} aria-hidden="true" />
            Upload SVG
            <input
              type="file"
              accept=".svg,image/svg+xml"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleSvgUpload(file);
              }}
            />
          </label>
        </div>

        {uploadStatus && (
          <div className="text-xs" style={{ color: 'var(--accent)' }} role="status">
            {uploadStatus}
          </div>
        )}

        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Icon categories">
          {ICON_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className="dl-btn text-xs h-7 px-2.5"
              style={{
                background: category === cat.id ? 'var(--bg-active)' : undefined,
                borderColor: category === cat.id ? 'var(--accent)' : undefined,
              }}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-96 overflow-y-auto pt-1">
          {results.map((icon) => (
            <button
              key={icon.id}
              type="button"
              className="dl-card p-2.5 flex flex-col items-center gap-1.5 text-center hover:border-[var(--accent)]"
              onClick={() => {
                void ensureOpenDocument().then(() => {
                  useEditorStore.getState().addNode({ label: icon.label, shape: 'icon', icon: icon.id });
                  closeModal();
                });
              }}
            >
              <svg
                width={28}
                height={28}
                viewBox="0 0 32 32"
                style={{ color: icon.accent }}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: icon.svgBody }}
              />
              <span className="text-xs font-medium leading-tight">{icon.label}</span>
              <span className="text-[10px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                {icon.category}
              </span>
            </button>
          ))}
          {results.length === 0 && (
            <div className="col-span-full py-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              No icons match &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
