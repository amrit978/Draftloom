import { extractDiagramLabels, parseDsl } from '../core/dsl';
import { computeDocumentHashSync } from '../core/model/hash';
import { migrateLayout, migrateMeta, slugifyTitle } from '../core/model/schema';
import {
  createEmptyLayout,
  type DocumentSummary,
  type FolderEntry,
  type SearchHit,
  type SnapshotEntry,
  type WorkspaceDocument,
} from '../core/model/types';
import { renderDiagramSvg } from '../core/render/svgRenderer';
import { SEED_DOCUMENTS, SEED_FOLDERS } from './seedData';
import type {
  AiCompletionRequest,
  AiCompletionResponse,
  Backend,
  GitStatusResult,
  SaveDocumentResult,
} from './types';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildThumbnail(doc: WorkspaceDocument): string | undefined {
  const first = doc.diagrams[0];
  if (!first) return undefined;
  const parsed = parseDsl(first.dsl);
  if (!parsed.ast) return undefined;
  return renderDiagramSvg(parsed.ast, first.layout, {
    theme: 'light',
    maxWidth: 320,
    padding: 20,
  });
}

function toSummary(doc: WorkspaceDocument): DocumentSummary {
  const snippet = doc.docMd
    .replace(/^#+\s*/gm, '')
    .replace(/\[\[diagram:[^\]]+\]\]/g, '')
    .replace(/\[!NOTE\]|\[!TIP\]|\[!WARNING\]|\[!IMPORTANT\]/gi, '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/[`>*_#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  return {
    id: doc.meta.id,
    slug: doc.meta.slug,
    title: doc.meta.title,
    folderId: doc.meta.folderId,
    starred: doc.meta.starred,
    isTemplate: doc.meta.isTemplate,
    trashed: doc.meta.trashed,
    tags: [...doc.meta.tags],
    updatedAt: doc.meta.updatedAt,
    diagramCount: doc.diagrams.length,
    snippet,
    thumbnailSvg: buildThumbnail(doc),
    contentHash: doc.contentHash,
  };
}

export class MemoryBackend implements Backend {
  readonly kind = 'memory' as const;
  private workspacePath = '/local/draftloom-workspace';
  private docs = new Map<string, WorkspaceDocument>();
  private folders = new Map<string, FolderEntry>();
  private snapshots = new Map<string, { meta: SnapshotEntry; doc: WorkspaceDocument }>();
  private crashDrafts = new Map<string, WorkspaceDocument>();
  private keychain = new Map<string, string>();
  private gitDirty = new Set<string>();
  private gitConflicts = new Set<string>();
  private gitLog: Array<{ message: string; at: string }> = [];
  private searchIndex = new Map<
    string,
    { title: string; docText: string; diagramText: string; tags: string }
  >();
  private persistKey = 'draftloom.memory.v1';
  private usePersistence: boolean;

  constructor(options: { seed?: boolean; persist?: boolean } = {}) {
    this.usePersistence = options.persist ?? false;
    let loaded = false;
    const shouldSeed = options.seed ?? true;
    const legacySeedDocIds = new Set(SEED_DOCUMENTS.map((d) => d.meta.id));
    const legacySeedFolderIds = new Set(SEED_FOLDERS.map((f) => f.id));
    if (this.usePersistence && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(this.persistKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            workspacePath?: string;
            docs: WorkspaceDocument[];
            folders: FolderEntry[];
          };
          if (parsed.workspacePath) this.workspacePath = parsed.workspacePath;
          for (const f of parsed.folders ?? []) {
            if (!shouldSeed && legacySeedFolderIds.has(f.id)) continue;
            this.folders.set(f.id, f);
          }
          for (const d of parsed.docs ?? []) {
            if (!shouldSeed && legacySeedDocIds.has(d.meta.id)) continue;
            this.docs.set(d.meta.id, {
              ...d,
              meta: migrateMeta(d.meta),
              diagrams: d.diagrams.map((dg) => ({ ...dg, layout: migrateLayout(dg.layout) })),
            });
          }
          loaded = true;
          if (!shouldSeed) this.persist();
        }
      } catch {
        loaded = false;
      }
    }

    if (!loaded && shouldSeed) {
      for (const f of SEED_FOLDERS) this.folders.set(f.id, clone(f));
      for (const d of SEED_DOCUMENTS) this.docs.set(d.meta.id, clone(d));
    }
    this.rebuildIndexSync();
  }

  private persist() {
    if (!this.usePersistence || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        this.persistKey,
        JSON.stringify({
          workspacePath: this.workspacePath,
          docs: Array.from(this.docs.values()),
          folders: Array.from(this.folders.values()),
        })
      );
    } catch {
      // Ignore quota errors in browser demo mode
    }
  }

  private indexDocument(doc: WorkspaceDocument) {
    const diagramText = doc.diagrams
      .flatMap((d) => [d.name, ...extractDiagramLabels(d.dsl)])
      .join(' ')
      .toLowerCase();
    this.searchIndex.set(doc.meta.id, {
      title: doc.meta.title.toLowerCase(),
      docText: doc.docMd.toLowerCase(),
      diagramText,
      tags: doc.meta.tags.join(' ').toLowerCase(),
    });
  }

  private rebuildIndexSync() {
    this.searchIndex.clear();
    for (const doc of this.docs.values()) this.indexDocument(doc);
  }

  async getWorkspacePath(): Promise<string> {
    return this.workspacePath;
  }

  async pickWorkspaceFolder(): Promise<string | null> {
    return this.workspacePath;
  }

  async listDocuments(): Promise<DocumentSummary[]> {
    return Array.from(this.docs.values())
      .map(toSummary)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getDocument(id: string): Promise<WorkspaceDocument | null> {
    const doc = this.docs.get(id);
    return doc ? clone(doc) : null;
  }

  /** Helper used in tests and conflict simulation to mutate disk state externally. */
  simulateExternalEdit(id: string, mutate: (doc: WorkspaceDocument) => void): void {
    const doc = this.docs.get(id);
    if (!doc) return;
    mutate(doc);
    doc.meta.updatedAt = new Date().toISOString();
    doc.contentHash = computeDocumentHashSync({
      meta: doc.meta,
      docMd: doc.docMd,
      diagrams: doc.diagrams,
      assets: doc.assets,
    });
    this.indexDocument(doc);
  }

  async createDocument(input: {
    title: string;
    folderId?: string | null;
    isTemplate?: boolean;
    docMd?: string;
    initialDiagram?: { name: string; dsl: string };
  }): Promise<WorkspaceDocument> {
    const now = new Date().toISOString();
    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const slug = slugifyTitle(input.title);
    const defaultDsl =
      input.initialDiagram?.dsl ??
      `diagram flowchart "${input.title}"\ndirection right\n\nstart "Start" [shape: ellipse]\nstep "Draft step" [shape: rounded]\nstart -> step\n`;
    const base: Omit<WorkspaceDocument, 'contentHash'> = {
      meta: migrateMeta({
        id,
        slug,
        title: input.title.trim() || 'Untitled',
        folderId: input.folderId ?? null,
        starred: false,
        isTemplate: input.isTemplate ?? false,
        trashed: false,
        tags: [],
        createdAt: now,
        updatedAt: now,
      }),
      docMd:
        input.docMd ??
        `# ${input.title.trim() || 'Untitled'}\n\nWrite your technical notes here.\n\n[[diagram:main]]\n`,
      diagrams: [
        {
          id: 'main',
          name: input.initialDiagram?.name ?? 'Main Diagram',
          dsl: defaultDsl.endsWith('\n') ? defaultDsl : `${defaultDsl}\n`,
          layout: createEmptyLayout(),
        },
      ],
      assets: [],
    };
    const doc: WorkspaceDocument = { ...base, contentHash: computeDocumentHashSync(base) };
    this.docs.set(id, doc);
    this.indexDocument(doc);
    this.gitDirty.add(`${slug}.dloom/doc.md`);
    this.persist();
    return clone(doc);
  }

  async saveDocument(
    doc: WorkspaceDocument,
    expectedHash: string,
    forceOverwrite = false
  ): Promise<SaveDocumentResult> {
    const existing = this.docs.get(doc.meta.id);
    if (existing && !forceOverwrite && existing.contentHash !== expectedHash) {
      return {
        ok: false,
        conflict: true,
        diskHash: existing.contentHash,
        message: 'This file changed on disk since you last read it.',
      };
    }
    const updated: Omit<WorkspaceDocument, 'contentHash'> = {
      meta: { ...doc.meta, updatedAt: new Date().toISOString() },
      docMd: doc.docMd,
      diagrams: clone(doc.diagrams),
      assets: clone(doc.assets),
    };
    const saved: WorkspaceDocument = {
      ...updated,
      contentHash: computeDocumentHashSync(updated),
    };
    this.docs.set(saved.meta.id, saved);
    this.indexDocument(saved);
    this.gitDirty.add(`${saved.meta.slug}.dloom/doc.md`);
    this.persist();
    return { ok: true, document: clone(saved) };
  }

  async deleteDocument(id: string, permanent = false): Promise<void> {
    const doc = this.docs.get(id);
    if (!doc) return;
    if (permanent) {
      this.docs.delete(id);
      this.searchIndex.delete(id);
      this.crashDrafts.delete(id);
    } else {
      doc.meta.trashed = true;
      doc.meta.trashedAt = new Date().toISOString();
      doc.meta.updatedAt = new Date().toISOString();
    }
    this.persist();
  }

  async restoreDocument(id: string): Promise<void> {
    const doc = this.docs.get(id);
    if (!doc) return;
    doc.meta.trashed = false;
    doc.meta.trashedAt = null;
    doc.meta.updatedAt = new Date().toISOString();
    this.persist();
  }

  async duplicateDocument(id: string): Promise<WorkspaceDocument | null> {
    const src = this.docs.get(id);
    if (!src) return null;
    const now = new Date().toISOString();
    const newId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTitle = `${src.meta.title} (Copy)`;
    const base: Omit<WorkspaceDocument, 'contentHash'> = {
      meta: {
        ...clone(src.meta),
        id: newId,
        slug: slugifyTitle(newTitle),
        title: newTitle,
        isTemplate: false,
        trashed: false,
        createdAt: now,
        updatedAt: now,
      },
      docMd: src.docMd,
      diagrams: clone(src.diagrams),
      assets: clone(src.assets),
    };
    const copy: WorkspaceDocument = { ...base, contentHash: computeDocumentHashSync(base) };
    this.docs.set(newId, copy);
    this.indexDocument(copy);
    this.persist();
    return clone(copy);
  }

  async updateDocumentMeta(
    id: string,
    patch: Partial<Pick<WorkspaceDocument['meta'], 'title' | 'folderId' | 'starred' | 'tags'>>
  ): Promise<DocumentSummary | null> {
    const doc = this.docs.get(id);
    if (!doc) return null;
    if (patch.title !== undefined) {
      doc.meta.title = patch.title.trim() || doc.meta.title;
      doc.meta.slug = slugifyTitle(doc.meta.title);
    }
    if (patch.folderId !== undefined) doc.meta.folderId = patch.folderId;
    if (patch.starred !== undefined) doc.meta.starred = patch.starred;
    if (patch.tags !== undefined) doc.meta.tags = [...patch.tags];
    doc.meta.updatedAt = new Date().toISOString();
    doc.contentHash = computeDocumentHashSync({
      meta: doc.meta,
      docMd: doc.docMd,
      diagrams: doc.diagrams,
      assets: doc.assets,
    });
    this.indexDocument(doc);
    this.persist();
    return toSummary(doc);
  }

  async listFolders(): Promise<FolderEntry[]> {
    return Array.from(this.folders.values()).map((f) => ({ ...f }));
  }

  async createFolder(name: string, parentId: string | null, color: string): Promise<FolderEntry> {
    const entry: FolderEntry = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'New folder',
      parentId,
      color,
      createdAt: new Date().toISOString(),
    };
    this.folders.set(entry.id, entry);
    this.persist();
    return { ...entry };
  }

  async updateFolder(
    id: string,
    patch: Partial<Pick<FolderEntry, 'name' | 'parentId' | 'color'>>
  ): Promise<FolderEntry | null> {
    const entry = this.folders.get(id);
    if (!entry) return null;
    if (patch.name !== undefined) entry.name = patch.name.trim() || entry.name;
    if (patch.parentId !== undefined && patch.parentId !== id) entry.parentId = patch.parentId;
    if (patch.color !== undefined) entry.color = patch.color;
    this.persist();
    return { ...entry };
  }

  async deleteFolder(id: string): Promise<void> {
    this.folders.delete(id);
    for (const f of this.folders.values()) {
      if (f.parentId === id) f.parentId = null;
    }
    for (const d of this.docs.values()) {
      if (d.meta.folderId === id) d.meta.folderId = null;
    }
    this.persist();
  }

  async search(query: string): Promise<SearchHit[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const hits: SearchHit[] = [];

    for (const [id, idx] of this.searchIndex.entries()) {
      const doc = this.docs.get(id);
      if (!doc || doc.meta.trashed) continue;
      const combined = `${idx.title} ${idx.tags} ${idx.docText} ${idx.diagramText}`;
      if (!tokens.every((t) => combined.includes(t))) continue;

      let matchSource: SearchHit['matchSource'] = 'doc';
      let snippet = '';
      if (idx.title.includes(q)) {
        matchSource = 'title';
        snippet = doc.meta.title;
      } else if (idx.tags.includes(q)) {
        matchSource = 'tag';
        snippet = `Tags: ${doc.meta.tags.join(', ')}`;
      } else if (idx.diagramText.includes(q)) {
        matchSource = 'diagram';
        const pos = idx.diagramText.indexOf(q);
        snippet = idx.diagramText.slice(Math.max(0, pos - 30), pos + 80);
      } else {
        const pos = idx.docText.indexOf(q);
        snippet = doc.docMd.slice(Math.max(0, pos - 30), pos + 90).replace(/\s+/g, ' ').trim();
      }
      hits.push({ documentId: id, title: doc.meta.title, snippet, matchSource });
    }
    return hits.slice(0, 50);
  }

  async rebuildIndex(): Promise<{ indexedCount: number; durationMs: number }> {
    const start = performance.now();
    this.rebuildIndexSync();
    return {
      indexedCount: this.searchIndex.size,
      durationMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }

  async saveCrashDraft(documentId: string, doc: WorkspaceDocument): Promise<void> {
    this.crashDrafts.set(documentId, clone(doc));
  }

  async loadCrashDraft(documentId: string): Promise<WorkspaceDocument | null> {
    const draft = this.crashDrafts.get(documentId);
    return draft ? clone(draft) : null;
  }

  async clearCrashDraft(documentId: string): Promise<void> {
    this.crashDrafts.delete(documentId);
  }

  async listSnapshots(documentId: string): Promise<SnapshotEntry[]> {
    return Array.from(this.snapshots.values())
      .filter((s) => s.meta.documentId === documentId)
      .map((s) => ({ ...s.meta }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createSnapshot(documentId: string, label: string): Promise<SnapshotEntry> {
    const doc = this.docs.get(documentId);
    if (!doc) throw new Error('Document not found.');
    const meta: SnapshotEntry = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      documentId,
      label: label.trim() || 'Manual snapshot',
      createdAt: new Date().toISOString(),
      contentHash: doc.contentHash,
    };
    this.snapshots.set(meta.id, { meta, doc: clone(doc) });
    return { ...meta };
  }

  async getSnapshotDocument(snapshotId: string): Promise<WorkspaceDocument | null> {
    const snap = this.snapshots.get(snapshotId);
    return snap ? clone(snap.doc) : null;
  }

  async restoreSnapshot(snapshotId: string): Promise<WorkspaceDocument | null> {
    const snap = this.snapshots.get(snapshotId);
    if (!snap) return null;
    const restored = clone(snap.doc);
    restored.meta.updatedAt = new Date().toISOString();
    restored.contentHash = computeDocumentHashSync({
      meta: restored.meta,
      docMd: restored.docMd,
      diagrams: restored.diagrams,
      assets: restored.assets,
    });
    this.docs.set(restored.meta.id, restored);
    this.indexDocument(restored);
    this.persist();
    return clone(restored);
  }

  async getGitStatus(): Promise<GitStatusResult> {
    const files = Array.from(this.gitDirty).map((path) => ({
      path,
      status: this.gitConflicts.has(path) ? ('conflict' as const) : ('modified' as const),
    }));
    return {
      isRepo: true,
      branch: 'main',
      ahead: this.gitLog.length,
      behind: 0,
      files,
      hasConflicts: this.gitConflicts.size > 0,
      message: 'Browser preview mode simulates local Git status. Desktop app calls native git CLI.',
    };
  }

  async getGitDiff(path?: string): Promise<string> {
    if (this.gitDirty.size === 0) return 'Working tree clean.';
    const target = path ?? Array.from(this.gitDirty)[0];
    return `diff --git a/${target} b/${target}\n--- a/${target}\n+++ b/${target}\n@@ -1,2 +1,2 @@\n- Local draft changes tracked in workspace\n+ Updated via Draftloom editor`;
  }

  async gitCommit(message: string): Promise<{ ok: boolean; message: string }> {
    if (!message.trim()) return { ok: false, message: 'Commit message cannot be empty.' };
    if (this.gitConflicts.size > 0) {
      return { ok: false, message: 'Resolve merge conflicts before committing.' };
    }
    this.gitLog.push({ message: message.trim(), at: new Date().toISOString() });
    this.gitDirty.clear();
    return { ok: true, message: `Recorded local commit: "${message.trim()}" (preview mode).` };
  }

  async gitPull(): Promise<{ ok: boolean; message: string; hasConflicts: boolean }> {
    return {
      ok: true,
      hasConflicts: this.gitConflicts.size > 0,
      message: 'Browser preview mode does not connect to a remote Git origin.',
    };
  }

  async gitPush(): Promise<{ ok: boolean; message: string }> {
    if (this.gitConflicts.size > 0) {
      return { ok: false, message: 'Cannot push while conflicts exist. Force push is disabled.' };
    }
    this.gitLog = [];
    return {
      ok: true,
      message: 'Browser preview mode skips network push. Desktop app uses your existing git credentials.',
    };
  }

  async getKeychainStatus(provider: string): Promise<{ hasKey: boolean }> {
    if (provider === 'ollama') return { hasKey: true };
    return { hasKey: this.keychain.has(provider) };
  }

  async setApiKey(provider: string, apiKey: string): Promise<void> {
    // Kept strictly in runtime memory during browser preview, never localStorage/SQLite
    this.keychain.set(provider, apiKey);
  }

  async deleteApiKey(provider: string): Promise<void> {
    this.keychain.delete(provider);
  }

  async runAiCompletion(req: AiCompletionRequest): Promise<AiCompletionResponse> {
    if (req.provider === 'ollama') {
      const endpoint = (req.endpoint ?? 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const res = await fetch(`${endpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: req.model,
          stream: false,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}. Is Ollama running locally?`);
      const json = (await res.json()) as { message?: { content?: string } };
      return {
        text: json.message?.content ?? '',
        provider: req.provider,
        model: req.model,
      };
    }

    throw new Error(
      `Cloud AI requests for ${req.provider} run exclusively inside the Rust desktop shell so API keys never enter webview network calls.`
    );
  }
}
