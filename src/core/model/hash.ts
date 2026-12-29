import type { WorkspaceDocument } from './types';

/**
 * Pure deterministic FNV-1a 64-bit hex digest for synchronous environments
 * plus WebCrypto SHA-256 helper for async storage checks.
 */
export function stableHashSync(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const bytes = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return stableHashSync(input);
}

export function serializeDocumentForHash(doc: Omit<WorkspaceDocument, 'contentHash'>): string {
  const diagrams = [...doc.diagrams]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => ({
      id: d.id,
      name: d.name,
      dsl: d.dsl,
      layout: d.layout,
    }));
  const assets = [...doc.assets]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => ({ id: a.id, name: a.name, mimeType: a.mimeType, size: a.dataUrl.length }));
  return JSON.stringify({
    meta: {
      schemaVersion: doc.meta.schemaVersion,
      id: doc.meta.id,
      slug: doc.meta.slug,
      title: doc.meta.title,
      folderId: doc.meta.folderId,
      starred: doc.meta.starred,
      isTemplate: doc.meta.isTemplate,
      trashed: doc.meta.trashed,
      tags: doc.meta.tags,
    },
    docMd: doc.docMd,
    diagrams,
    assets,
  });
}

export function computeDocumentHashSync(doc: Omit<WorkspaceDocument, 'contentHash'>): string {
  return stableHashSync(serializeDocumentForHash(doc));
}

export async function computeDocumentHash(
  doc: Omit<WorkspaceDocument, 'contentHash'>
): Promise<string> {
  return sha256Hex(serializeDocumentForHash(doc));
}
