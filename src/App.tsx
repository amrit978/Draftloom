import { useEffect } from 'react';
import { AiModal } from './components/AiModal';
import { CollabModal } from './components/CollabModal';
import { CommandPalette } from './components/CommandPalette';
import { Dashboard } from './components/Dashboard';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ExportImportModal } from './components/ExportImportModal';
import { HelpShortcutsModal } from './components/HelpShortcutsModal';
import { HistoryGitModal } from './components/HistoryGitModal';
import { HomePage } from './components/HomePage';
import { IconPaletteModal } from './components/IconPaletteModal';
import { InsertMenuModal } from './components/InsertMenuModal';
import { SettingsModal } from './components/SettingsModal';
import { matchesShortcut } from './store/shortcuts';
import { readRouteFromHash, useAppStore } from './store/useAppStore';
import { useEditorStore } from './store/useEditorStore';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable ||
    Boolean(target.closest('.cm-editor'))
  );
}

export function App() {
  const { init, activeDocumentId, showHome, announcement, openModal, activeModal, shortcuts } =
    useAppStore();

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.location.hash) {
      window.history.replaceState(null, '', '#/');
    }
    void init().then(async () => {
      const route = readRouteFromHash();
      if (route?.view === 'project' && route.docId) {
        const exists = useAppStore.getState().documents.some((d) => d.id === route.docId);
        if (exists) {
          await useEditorStore.getState().openDocument(route.docId);
        } else {
          useAppStore.getState().setShowHome(false);
        }
      }
    });
  }, [init]);

  useEffect(() => {
    const onHashChange = () => {
      const route = readRouteFromHash();
      if (!route) return; // Ignore in-page section anchors (#canvas, #arrows, etc.)
      if (route.view === 'home') {
        useAppStore.setState({ showHome: true });
        useEditorStore.getState().closeDocument(false);
      } else if (route.view === 'projects') {
        useAppStore.setState({ showHome: false });
        useEditorStore.getState().closeDocument(false);
      } else if (route.view === 'project' && route.docId) {
        const exists = useAppStore.getState().documents.some((d) => d.id === route.docId);
        if (exists) {
          void useEditorStore.getState().openDocument(route.docId);
        } else {
          useAppStore.setState({ showHome: false, activeDocumentId: null });
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal) return;

      if (matchesShortcut(e, shortcuts.search)) {
        e.preventDefault();
        openModal('command');
        return;
      }
      if (matchesShortcut(e, shortcuts.ai)) {
        e.preventDefault();
        openModal('ai');
        return;
      }
      if (matchesShortcut(e, shortcuts.save) && activeDocumentId) {
        e.preventDefault();
        void useEditorStore.getState().saveNow();
        return;
      }
      if (matchesShortcut(e, shortcuts.undo) && activeDocumentId && !isTypingTarget(e.target)) {
        e.preventDefault();
        useEditorStore.getState().undo();
        return;
      }
      if (matchesShortcut(e, shortcuts.redo) && activeDocumentId && !isTypingTarget(e.target)) {
        e.preventDefault();
        useEditorStore.getState().redo();
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (matchesShortcut(e, shortcuts.help)) {
        e.preventDefault();
        openModal('help');
        return;
      }

      if (!activeDocumentId) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        useEditorStore.getState().selectAll();
        return;
      }

      const editor = useEditorStore.getState();
      if (matchesShortcut(e, shortcuts.insert)) {
        e.preventDefault();
        openModal('insert');
      } else if (matchesShortcut(e, shortcuts['tool.select'])) editor.setTool('select');
      else if (matchesShortcut(e, shortcuts['tool.rect'])) editor.setTool('rect');
      else if (matchesShortcut(e, shortcuts['tool.ellipse'])) editor.setTool('ellipse');
      else if (matchesShortcut(e, shortcuts['tool.arrow'])) editor.setTool('arrow');
      else if (matchesShortcut(e, shortcuts['tool.line'])) editor.setTool('line');
      else if (matchesShortcut(e, shortcuts['tool.draw'])) editor.setTool('draw');
      else if (matchesShortcut(e, shortcuts['tool.text'])) editor.setTool('text');
      else if (matchesShortcut(e, shortcuts['tool.icons'])) openModal('icons');
      else if (matchesShortcut(e, shortcuts['tool.frame'])) editor.setTool('frame');
      else if (matchesShortcut(e, shortcuts['tool.comment'])) editor.setTool('comment');
      else if (matchesShortcut(e, shortcuts['canvas.delete'])) editor.deleteSelected();
      else if (matchesShortcut(e, shortcuts['canvas.duplicate'])) {
        e.preventDefault();
        editor.duplicateSelected();
      } else if (e.key === 'Escape') {
        editor.setTool('select');
        editor.setPendingConnectSource(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDocumentId, activeModal, openModal, shortcuts]);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {activeDocumentId ? <EditorWorkspace /> : showHome ? <HomePage /> : <Dashboard />}

      <CommandPalette />
      <HelpShortcutsModal />
      <SettingsModal />
      <ExportImportModal />
      <AiModal />
      <HistoryGitModal />
      <IconPaletteModal />
      <InsertMenuModal />
      <CollabModal />
    </>
  );
}
