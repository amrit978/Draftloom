import { create } from 'zustand';
import { getBackend } from '../backend';
import type {
  DocumentSummary,
  EditorLayoutMode,
  FolderEntry,
  SidebarSection,
  ThemeMode,
} from '../core/model/types';
import { loadShortcutMap, saveShortcutMap, type ShortcutMap } from './shortcuts';

export type ModalId =
  | null
  | 'command'
  | 'help'
  | 'settings'
  | 'export-import'
  | 'ai'
  | 'history-git'
  | 'icons'
  | 'insert'
  | 'collab';

interface AppState {
  workspacePath: string;
  documents: DocumentSummary[];
  folders: FolderEntry[];
  activeDocumentId: string | null;
  showHome: boolean;
  section: SidebarSection;
  activeFolderId: string | null;
  viewMode: 'grid' | 'table';
  sortBy: 'updated' | 'title';
  filterText: string;
  theme: ThemeMode;
  reducedMotion: boolean;
  layoutMode: EditorLayoutMode;
  splitRatio: number;
  showOutline: boolean;
  showComments: boolean;
  showCodePane: boolean;
  showLayers: boolean;
  activeModal: ModalId;
  shortcuts: ShortcutMap;
  loading: boolean;
  error: string | null;
  announcement: string;

  init: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  setSection: (section: SidebarSection, folderId?: string | null) => void;
  setViewMode: (mode: 'grid' | 'table') => void;
  setSortBy: (sort: 'updated' | 'title') => void;
  setFilterText: (text: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setReducedMotion: (reduced: boolean) => void;
  setLayoutMode: (mode: EditorLayoutMode) => void;
  setSplitRatio: (ratio: number) => void;
  toggleOutline: () => void;
  toggleComments: () => void;
  toggleCodePane: () => void;
  toggleLayers: () => void;
  openModal: (modal: ModalId) => void;
  closeModal: () => void;
  setActiveDocumentId: (id: string | null, syncHash?: boolean) => void;
  setShowHome: (show: boolean) => void;
  updateShortcut: (actionId: string, binding: string) => void;
  resetShortcuts: () => void;
  announce: (message: string) => void;
  createFolder: (name: string, parentId: string | null, color: string) => Promise<void>;
  updateFolder: (id: string, patch: Partial<Pick<FolderEntry, 'name' | 'parentId' | 'color'>>) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  moveDocumentToFolder: (docId: string, folderId: string | null) => Promise<void>;
  toggleStarDocument: (docId: string, starred: boolean) => Promise<void>;
  renameDocument: (docId: string, title: string) => Promise<void>;
  duplicateDocument: (docId: string) => Promise<void>;
  trashDocument: (docId: string, permanent?: boolean) => Promise<void>;
  restoreDocument: (docId: string) => Promise<void>;
}

function readStored<T extends string>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const val = localStorage.getItem(key);
    return (val as T) || fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key: string, value: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function applyThemeToDom(theme: ThemeMode, reducedMotion: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
}

const initialTheme = readStored<ThemeMode>('draftloom.theme.v1', 'light');
const initialReduced =
  readStored<string>('draftloom.reducedMotion.v1', 'false') === 'true' ||
  (typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

function syncUrlHash(showHome: boolean, activeDocumentId: string | null) {
  if (typeof window === 'undefined') return;
  const target = activeDocumentId
    ? `#/project/${encodeURIComponent(activeDocumentId)}`
    : showHome
      ? '#/'
      : '#/projects';
  const cur = window.location.hash || '#/';
  if (cur !== target) {
    window.history.pushState(null, '', target);
  }
}

export function readRouteFromHash(): { view: 'home' | 'projects' | 'project'; docId?: string } | null {
  if (typeof window === 'undefined') return null;
  const h = window.location.hash;
  if (!h || h === '#' || h === '#/') return { view: 'home' };
  if (h === '#/projects') return { view: 'projects' };
  if (h.startsWith('#/project/')) {
    const docId = decodeURIComponent(h.slice('#/project/'.length));
    return docId ? { view: 'project', docId } : { view: 'projects' };
  }
  return null; // Leave section anchors (#canvas, #dsl, etc.) alone
}

const initialRoute = readRouteFromHash();

export const useAppStore = create<AppState>((set, get) => ({
  workspacePath: '/local/draftloom-workspace',
  documents: [],
  folders: [],
  activeDocumentId: null,
  showHome: initialRoute ? initialRoute.view === 'home' : true,
  section: 'all',
  activeFolderId: null,
  viewMode: readStored<'grid' | 'table'>('draftloom.viewMode.v1', 'grid'),
  sortBy: 'updated',
  filterText: '',
  theme: initialTheme,
  reducedMotion: initialReduced,
  layoutMode: 'split',
  splitRatio: 0.42,
  showOutline: false,
  showComments: false,
  showCodePane: false,
  showLayers: false,
  activeModal: null,
  shortcuts: loadShortcutMap(),
  loading: false,
  error: null,
  announcement: '',

  init: async () => {
    applyThemeToDom(get().theme, get().reducedMotion);
    set({ loading: true, error: null });
    try {
      const backend = getBackend();
      const [workspacePath, documents, folders] = await Promise.all([
        backend.getWorkspacePath(),
        backend.listDocuments(),
        backend.listFolders(),
      ]);
      set({ workspacePath, documents, folders, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load workspace.',
      });
    }
  },

  refreshWorkspace: async () => {
    const backend = getBackend();
    const [documents, folders] = await Promise.all([
      backend.listDocuments(),
      backend.listFolders(),
    ]);
    set({ documents, folders });
  },

  setSection: (section, folderId = null) => set({ section, activeFolderId: folderId }),
  setViewMode: (viewMode) => {
    writeStored('draftloom.viewMode.v1', viewMode);
    set({ viewMode });
  },
  setSortBy: (sortBy) => set({ sortBy }),
  setFilterText: (filterText) => set({ filterText }),
  setTheme: (theme) => {
    writeStored('draftloom.theme.v1', theme);
    applyThemeToDom(theme, get().reducedMotion);
    set({ theme });
    get().announce(`Theme changed to ${theme}.`);
  },
  setReducedMotion: (reducedMotion) => {
    writeStored('draftloom.reducedMotion.v1', String(reducedMotion));
    applyThemeToDom(get().theme, reducedMotion);
    set({ reducedMotion });
  },
  setLayoutMode: (layoutMode) => {
    set({ layoutMode });
    get().announce(`Layout switched to ${layoutMode} view.`);
  },
  setSplitRatio: (ratio) => set({ splitRatio: Math.max(0.22, Math.min(0.78, ratio)) }),
  toggleOutline: () => set((s) => ({ showOutline: !s.showOutline })),
  toggleComments: () => set((s) => ({ showComments: !s.showComments })),
  toggleCodePane: () => set((s) => ({ showCodePane: !s.showCodePane })),
  toggleLayers: () => set((s) => ({ showLayers: !s.showLayers })),
  openModal: (activeModal) => set({ activeModal }),
  closeModal: () => set({ activeModal: null }),
  setActiveDocumentId: (activeDocumentId, syncHash = true) =>
    set((s) => {
      const nextShowHome = activeDocumentId ? false : s.showHome;
      if (syncHash) syncUrlHash(nextShowHome, activeDocumentId);
      return { activeDocumentId, showHome: nextShowHome };
    }),
  setShowHome: (showHome) => {
    syncUrlHash(showHome, showHome ? null : get().activeDocumentId);
    set((s) => ({
      showHome,
      activeDocumentId: showHome ? null : s.activeDocumentId,
    }));
  },

  updateShortcut: (actionId, binding) => {
    const next = { ...get().shortcuts, [actionId]: binding };
    saveShortcutMap(next);
    set({ shortcuts: next });
  },
  resetShortcuts: () => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem('draftloom.shortcuts.v1');
    set({ shortcuts: loadShortcutMap() });
  },
  announce: (announcement) => set({ announcement }),

  createFolder: async (name, parentId, color) => {
    await getBackend().createFolder(name, parentId, color);
    await get().refreshWorkspace();
    get().announce(`Created folder ${name}.`);
  },
  updateFolder: async (id, patch) => {
    await getBackend().updateFolder(id, patch);
    await get().refreshWorkspace();
  },
  deleteFolder: async (id) => {
    await getBackend().deleteFolder(id);
    if (get().activeFolderId === id) set({ activeFolderId: null });
    await get().refreshWorkspace();
    get().announce('Deleted folder. Documents inside moved to root.');
  },
  moveDocumentToFolder: async (docId, folderId) => {
    await getBackend().updateDocumentMeta(docId, { folderId });
    await get().refreshWorkspace();
    get().announce('Moved document.');
  },
  toggleStarDocument: async (docId, starred) => {
    await getBackend().updateDocumentMeta(docId, { starred });
    await get().refreshWorkspace();
    get().announce(starred ? 'Document starred.' : 'Document unstarred.');
  },
  renameDocument: async (docId, title) => {
    await getBackend().updateDocumentMeta(docId, { title });
    await get().refreshWorkspace();
    get().announce(`Renamed document to ${title}.`);
  },
  duplicateDocument: async (docId) => {
    const copy = await getBackend().duplicateDocument(docId);
    await get().refreshWorkspace();
    if (copy) get().announce(`Duplicated document as ${copy.meta.title}.`);
  },
  trashDocument: async (docId, permanent = false) => {
    await getBackend().deleteDocument(docId, permanent);
    if (get().activeDocumentId === docId) set({ activeDocumentId: null });
    await get().refreshWorkspace();
    get().announce(permanent ? 'Document permanently deleted.' : 'Document moved to trash.');
  },
  restoreDocument: async (docId) => {
    await getBackend().restoreDocument(docId);
    await get().refreshWorkspace();
    get().announce('Document restored from trash.');
  },
}));
