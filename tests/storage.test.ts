import { describe, expect, it } from 'vitest';
import { MemoryBackend } from '../src/backend/memoryBackend';

describe('MemoryBackend storage, conflicts, snapshots, and search performance', () => {
  it('refuses save when file changed externally and supports conflict resolution', async () => {
    const backend = new MemoryBackend({ seed: true, persist: false });
    const doc = await backend.createDocument({ title: 'Spec Alpha' });
    const originalHash = doc.contentHash;

    // Simulate external git pull changing disk copy
    backend.simulateExternalEdit(doc.meta.id, (d) => {
      d.docMd = '# Spec Alpha (edited externally)\n';
    });

    const attempt = await backend.saveDocument(
      { ...doc, docMd: '# Spec Alpha (local edit)\n' },
      originalHash,
      false
    );
    expect(attempt.ok).toBe(false);
    expect(attempt.conflict).toBe(true);
    expect(attempt.diskHash).not.toBe(originalHash);

    // Explicit force overwrite succeeds
    const forced = await backend.saveDocument(
      { ...doc, docMd: '# Spec Alpha (local wins)\n' },
      originalHash,
      true
    );
    expect(forced.ok).toBe(true);
    expect(forced.document?.docMd).toContain('local wins');
  });

  it('supports folders, stars, trash, restore, duplicate, and snapshots', async () => {
    const backend = new MemoryBackend({ seed: false, persist: false });
    const folder = await backend.createFolder('Backend', null, '#0E6B5C');
    const doc = await backend.createDocument({
      title: 'Queue Worker',
      folderId: folder.id,
      docMd: '# Queue Worker\nHandles SQS retries.',
    });

    await backend.updateDocumentMeta(doc.meta.id, { starred: true });
    const snap = await backend.createSnapshot(doc.meta.id, 'Initial');
    await backend.saveDocument({ ...doc, docMd: '# Modified' }, (await backend.getDocument(doc.meta.id))!.contentHash);

    const restored = await backend.restoreSnapshot(snap.id);
    expect(restored?.docMd).toContain('SQS retries');

    const copy = await backend.duplicateDocument(doc.meta.id);
    expect(copy?.meta.title).toContain('(Copy)');

    await backend.deleteDocument(doc.meta.id, false);
    expect((await backend.listDocuments()).find((d) => d.id === doc.meta.id)?.trashed).toBe(true);

    await backend.restoreDocument(doc.meta.id);
    expect((await backend.listDocuments()).find((d) => d.id === doc.meta.id)?.trashed).toBe(false);
  });

  it('searches 1,000 files in under 200 ms', async () => {
    const backend = new MemoryBackend({ seed: false, persist: false });
    for (let i = 0; i < 1000; i++) {
      await backend.createDocument({
        title: `Service Design Doc ${i}`,
        docMd: i === 742 ? 'Contains rare token zephyrmatrix for search test.' : `Standard architecture spec number ${i}.`,
      });
    }
    const start = performance.now();
    const hits = await backend.search('zephyrmatrix');
    const elapsed = performance.now() - start;

    expect(hits).toHaveLength(1);
    expect(hits[0].title).toBe('Service Design Doc 742');
    expect(elapsed).toBeLessThan(200);
  });
});
