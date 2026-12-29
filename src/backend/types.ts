import type { AiConfig, AiProviderId } from '../core/ai/engine';
import type {
  DocumentSummary,
  FolderEntry,
  SearchHit,
  SnapshotEntry,
  WorkspaceDocument,
} from '../core/model/types';

export interface GitStatusEntry {
  path: string;
  status: 'modified' | 'added' | 'deleted' | 'untracked' | 'conflict';
}

export interface GitStatusResult {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  files: GitStatusEntry[];
  hasConflicts: boolean;
  message?: string;
}

export interface AiCompletionRequest {
  provider: AiProviderId;
  model: string;
  endpoint?: string;
  systemPrompt: string;
  userPrompt: string;
  imageDataUrl?: string;
}

export interface AiCompletionResponse {
  text: string;
  provider: AiProviderId;
  model: string;
}

export interface SaveDocumentResult {
  ok: boolean;
  conflict?: boolean;
  diskHash?: string;
  document?: WorkspaceDocument;
  message?: string;
}

export interface Backend {
  readonly kind: 'tauri' | 'memory';
  getWorkspacePath(): Promise<string>;
  pickWorkspaceFolder(): Promise<string | null>;

  listDocuments(): Promise<DocumentSummary[]>;
  getDocument(id: string): Promise<WorkspaceDocument | null>;
  createDocument(input: {
    title: string;
    folderId?: string | null;
    isTemplate?: boolean;
    docMd?: string;
    initialDiagram?: { name: string; dsl: string };
  }): Promise<WorkspaceDocument>;
  saveDocument(doc: WorkspaceDocument, expectedHash: string, forceOverwrite?: boolean): Promise<SaveDocumentResult>;
  deleteDocument(id: string, permanent?: boolean): Promise<void>;
  restoreDocument(id: string): Promise<void>;
  duplicateDocument(id: string): Promise<WorkspaceDocument | null>;
  updateDocumentMeta(
    id: string,
    patch: Partial<Pick<WorkspaceDocument['meta'], 'title' | 'folderId' | 'starred' | 'tags'>>
  ): Promise<DocumentSummary | null>;

  listFolders(): Promise<FolderEntry[]>;
  createFolder(name: string, parentId: string | null, color: string): Promise<FolderEntry>;
  updateFolder(id: string, patch: Partial<Pick<FolderEntry, 'name' | 'parentId' | 'color'>>): Promise<FolderEntry | null>;
  deleteFolder(id: string): Promise<void>;

  search(query: string): Promise<SearchHit[]>;
  rebuildIndex(): Promise<{ indexedCount: number; durationMs: number }>;

  saveCrashDraft(documentId: string, doc: WorkspaceDocument): Promise<void>;
  loadCrashDraft(documentId: string): Promise<WorkspaceDocument | null>;
  clearCrashDraft(documentId: string): Promise<void>;

  listSnapshots(documentId: string): Promise<SnapshotEntry[]>;
  createSnapshot(documentId: string, label: string): Promise<SnapshotEntry>;
  getSnapshotDocument(snapshotId: string): Promise<WorkspaceDocument | null>;
  restoreSnapshot(snapshotId: string): Promise<WorkspaceDocument | null>;

  getGitStatus(): Promise<GitStatusResult>;
  getGitDiff(path?: string): Promise<string>;
  gitCommit(message: string): Promise<{ ok: boolean; message: string }>;
  gitPull(): Promise<{ ok: boolean; message: string; hasConflicts: boolean }>;
  gitPush(): Promise<{ ok: boolean; message: string }>;

  getKeychainStatus(provider: AiProviderId): Promise<{ hasKey: boolean }>;
  setApiKey(provider: AiProviderId, apiKey: string): Promise<void>;
  deleteApiKey(provider: AiProviderId): Promise<void>;
  runAiCompletion(req: AiCompletionRequest, config?: AiConfig): Promise<AiCompletionResponse>;
}
