import { invoke } from '@tauri-apps/api/core';
import type { AiProviderId } from '../core/ai/engine';
import type {
  DocumentSummary,
  FolderEntry,
  SearchHit,
  SnapshotEntry,
  WorkspaceDocument,
} from '../core/model/types';
import type {
  AiCompletionRequest,
  AiCompletionResponse,
  Backend,
  GitStatusResult,
  SaveDocumentResult,
} from './types';

export class TauriBackend implements Backend {
  readonly kind = 'tauri' as const;

  getWorkspacePath(): Promise<string> {
    return invoke('get_workspace_path');
  }

  pickWorkspaceFolder(): Promise<string | null> {
    return invoke('pick_workspace_folder');
  }

  listDocuments(): Promise<DocumentSummary[]> {
    return invoke('list_documents');
  }

  getDocument(id: string): Promise<WorkspaceDocument | null> {
    return invoke('get_document', { id });
  }

  createDocument(input: {
    title: string;
    folderId?: string | null;
    isTemplate?: boolean;
    docMd?: string;
    initialDiagram?: { name: string; dsl: string };
  }): Promise<WorkspaceDocument> {
    return invoke('create_document', { input });
  }

  saveDocument(
    doc: WorkspaceDocument,
    expectedHash: string,
    forceOverwrite = false
  ): Promise<SaveDocumentResult> {
    return invoke('save_document', { doc, expectedHash, forceOverwrite });
  }

  deleteDocument(id: string, permanent = false): Promise<void> {
    return invoke('delete_document', { id, permanent });
  }

  restoreDocument(id: string): Promise<void> {
    return invoke('restore_document', { id });
  }

  duplicateDocument(id: string): Promise<WorkspaceDocument | null> {
    return invoke('duplicate_document', { id });
  }

  updateDocumentMeta(
    id: string,
    patch: Partial<Pick<WorkspaceDocument['meta'], 'title' | 'folderId' | 'starred' | 'tags'>>
  ): Promise<DocumentSummary | null> {
    return invoke('update_document_meta', { id, patch });
  }

  listFolders(): Promise<FolderEntry[]> {
    return invoke('list_folders');
  }

  createFolder(name: string, parentId: string | null, color: string): Promise<FolderEntry> {
    return invoke('create_folder', { name, parentId, color });
  }

  updateFolder(
    id: string,
    patch: Partial<Pick<FolderEntry, 'name' | 'parentId' | 'color'>>
  ): Promise<FolderEntry | null> {
    return invoke('update_folder', { id, patch });
  }

  deleteFolder(id: string): Promise<void> {
    return invoke('delete_folder', { id });
  }

  search(query: string): Promise<SearchHit[]> {
    return invoke('search_workspace', { query });
  }

  rebuildIndex(): Promise<{ indexedCount: number; durationMs: number }> {
    return invoke('rebuild_index');
  }

  saveCrashDraft(documentId: string, doc: WorkspaceDocument): Promise<void> {
    return invoke('save_crash_draft', { documentId, doc });
  }

  loadCrashDraft(documentId: string): Promise<WorkspaceDocument | null> {
    return invoke('load_crash_draft', { documentId });
  }

  clearCrashDraft(documentId: string): Promise<void> {
    return invoke('clear_crash_draft', { documentId });
  }

  listSnapshots(documentId: string): Promise<SnapshotEntry[]> {
    return invoke('list_snapshots', { documentId });
  }

  createSnapshot(documentId: string, label: string): Promise<SnapshotEntry> {
    return invoke('create_snapshot', { documentId, label });
  }

  getSnapshotDocument(snapshotId: string): Promise<WorkspaceDocument | null> {
    return invoke('get_snapshot_document', { snapshotId });
  }

  restoreSnapshot(snapshotId: string): Promise<WorkspaceDocument | null> {
    return invoke('restore_snapshot', { snapshotId });
  }

  getGitStatus(): Promise<GitStatusResult> {
    return invoke('git_status');
  }

  getGitDiff(path?: string): Promise<string> {
    return invoke('git_diff', { path });
  }

  gitCommit(message: string): Promise<{ ok: boolean; message: string }> {
    return invoke('git_commit', { message });
  }

  gitPull(): Promise<{ ok: boolean; message: string; hasConflicts: boolean }> {
    return invoke('git_pull');
  }

  gitPush(): Promise<{ ok: boolean; message: string }> {
    return invoke('git_push');
  }

  getKeychainStatus(provider: AiProviderId): Promise<{ hasKey: boolean }> {
    return invoke('keychain_status', { provider });
  }

  setApiKey(provider: AiProviderId, apiKey: string): Promise<void> {
    return invoke('keychain_set', { provider, apiKey });
  }

  deleteApiKey(provider: AiProviderId): Promise<void> {
    return invoke('keychain_delete', { provider });
  }

  runAiCompletion(req: AiCompletionRequest): Promise<AiCompletionResponse> {
    return invoke('ai_complete', { req });
  }
}
