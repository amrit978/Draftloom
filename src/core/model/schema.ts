import {
  type DiagramLayout,
  type DocumentMeta,
  SCHEMA_VERSION,
  createEmptyLayout,
} from './types';

export function migrateMeta(raw: Partial<DocumentMeta> & { id: string; title: string }): DocumentMeta {
  const now = new Date().toISOString();
  const slug = raw.slug ?? slugifyTitle(raw.title);
  return {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    slug,
    title: raw.title,
    folderId: raw.folderId ?? null,
    starred: Boolean(raw.starred),
    isTemplate: Boolean(raw.isTemplate),
    trashed: Boolean(raw.trashed),
    trashedAt: raw.trashedAt ?? null,
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
  };
}

export function migrateLayout(raw: Partial<DiagramLayout> | null | undefined): DiagramLayout {
  if (!raw || typeof raw !== 'object') {
    return createEmptyLayout();
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes: raw.nodes && typeof raw.nodes === 'object' ? raw.nodes : {},
    edges: raw.edges && typeof raw.edges === 'object' ? raw.edges : {},
    groups: raw.groups && typeof raw.groups === 'object' ? raw.groups : {},
    strokes: Array.isArray(raw.strokes) ? raw.strokes : [],
    freeLines: Array.isArray(raw.freeLines) ? raw.freeLines : [],
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    viewport:
      raw.viewport && typeof raw.viewport.zoom === 'number'
        ? raw.viewport
        : { x: 0, y: 0, zoom: 1 },
    extraNodes: raw.extraNodes && typeof raw.extraNodes === 'object' ? raw.extraNodes : undefined,
  };
}

export function slugifyTitle(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return cleaned || 'Untitled';
}

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'item';
  return /^[0-9]/.test(cleaned) ? `n_${cleaned}` : cleaned;
}

export function defaultNodeSize(shape: string): { width: number; height: number } {
  switch (shape) {
    case 'diamond':
      return { width: 140, height: 96 };
    case 'ellipse':
      return { width: 136, height: 80 };
    case 'cylinder':
      return { width: 120, height: 96 };
    case 'cloud':
      return { width: 164, height: 96 };
    case 'actor':
      return { width: 88, height: 108 };
    case 'icon':
      return { width: 92, height: 92 };
    case 'sticky':
      return { width: 180, height: 130 };
    case 'text':
      return { width: 160, height: 48 };
    case 'frame':
      return { width: 380, height: 240 };
    case 'triangle':
      return { width: 128, height: 100 };
    case 'queue':
      return { width: 156, height: 68 };
    case 'document':
      return { width: 148, height: 90 };
    case 'image':
      return { width: 240, height: 160 };
    default:
      return { width: 164, height: 68 };
  }
}
