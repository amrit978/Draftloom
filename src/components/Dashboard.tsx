import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  FilePlus2,
  Folder,
  FolderPlus,
  Grid2x2,
  HelpCircle,
  LayoutTemplate,
  List,
  MoreHorizontal,
  RotateCcw,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getBackend } from '../backend';
import type { DocumentSummary, FolderEntry, SidebarSection } from '../core/model/types';
import { sanitizeSvg } from '../core/render/sanitize';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { BrandLogo } from './BrandLogo';

const FOLDER_COLORS = ['#0E6B5C', '#2B5B84', '#8A4F1D', '#7A3E65', '#4E6B3C', '#5C6670'];

const NAV_ITEMS: Array<{ id: SidebarSection; label: string; icon: typeof Folder }> = [
  { id: 'all', label: 'All projects', icon: Folder },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'local', label: 'Local', icon: FilePlus2 },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'trash', label: 'Trash', icon: Trash2 },
];

export function Dashboard() {
  const {
    workspacePath,
    documents,
    folders,
    section,
    activeFolderId,
    viewMode,
    sortBy,
    filterText,
    loading,
    error,
    setSection,
    setViewMode,
    setSortBy,
    setFilterText,
    openModal,
    createFolder,
    deleteFolder,
    moveDocumentToFolder,
    toggleStarDocument,
    renameDocument,
    duplicateDocument,
    trashDocument,
    restoreDocument,
    refreshWorkspace,
    setShowHome,
    announce,
  } = useAppStore();
  const openDocument = useEditorStore((s) => s.openDocument);

  const [newDocTitle, setNewDocTitle] = useState('');
  const [showNewDocForm, setShowNewDocForm] = useState(false);
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [newFolderParent, setNewFolderParent] = useState<string>('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [dragDocId, setDragDocId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[role="menu"]') && !target?.closest('[aria-expanded="true"]')) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [openMenuId]);

  const visibleDocs = useMemo(() => {
    let list = documents.filter((doc) => {
      if (section === 'trash') return doc.trashed;
      if (doc.trashed) return false;
      if (section === 'templates') return doc.isTemplate;
      if (doc.isTemplate && section !== 'all') return false;
      if (section === 'starred') return doc.starred;
      if (section === 'local') return !doc.isTemplate;
      if (activeFolderId) return doc.folderId === activeFolderId;
      return true;
    });

    const q = filterText.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.snippet.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const sorted = [...list];
    if (sortBy === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return section === 'recent' ? sorted.slice(0, 12) : sorted;
  }, [documents, section, activeFolderId, filterText, sortBy]);

  const sectionCounts = useMemo(() => {
    const active = documents.filter((d) => !d.trashed);
    return {
      all: active.length,
      recent: Math.min(12, active.filter((d) => !d.isTemplate).length),
      starred: active.filter((d) => d.starred && !d.isTemplate).length,
      local: active.filter((d) => !d.isTemplate).length,
      templates: active.filter((d) => d.isTemplate).length,
      trash: documents.filter((d) => d.trashed).length,
    };
  }, [documents]);

  const handleQuickCreate = async (kind: 'blank' | 'architecture' | 'flowchart' | 'sequence' | 'er' | 'bpmn') => {
    const presets: Record<typeof kind, { title: string; name: string; dsl: string } | null> = {
      blank: null,
      architecture: {
        title: 'New Architecture',
        name: 'Architecture',
        dsl: 'diagram architecture "Architecture"\ndirection right\n\nclient "Web Client" [icon: generic/client]\napi "API Gateway" [icon: aws/api-gateway]\nfn "Service" [icon: aws/lambda]\ndb "Database" [icon: aws/rds]\n\nclient -> api : "HTTPS"\napi -> fn\nfn -> db : "SQL"\n',
      },
      flowchart: {
        title: 'New Flowchart',
        name: 'Flowchart',
        dsl: 'diagram flowchart "Flowchart"\ndirection right\n\nstart "Start" [shape: ellipse]\nstep "Process" [shape: rounded]\ndecide "Approved?" [shape: diamond]\ndone "Done" [shape: ellipse]\n\nstart -> step\nstep -> decide\ndecide -> done : "Yes"\n',
      },
      sequence: {
        title: 'New Sequence',
        name: 'Sequence',
        dsl: 'diagram sequence "Sequence"\ndirection right\n\nclient "Client"\napi "API"\ndb "Database"\n\nclient -> api : "Request"\napi -> db : "Query"\ndb --> api : "Result"\napi --> client : "Response"\n',
      },
      er: {
        title: 'New ER Schema',
        name: 'ER Schema',
        dsl: 'diagram er "ER Schema"\ndirection right\n\nentity users "users" {\n  id uuid pk\n  email text unique\n}\n\nentity items "items" {\n  id uuid pk\n  user_id uuid fk\n  title text\n}\n\nusers 1--* items : "owns"\n',
      },
      bpmn: {
        title: 'New Workflow',
        name: 'Swimlanes',
        dsl: 'diagram bpmn "Workflow"\ndirection right\n\nlane requester "Requester" {\n  start "Submit" [shape: ellipse]\n}\n\nlane reviewer "Reviewer" {\n  review "Review" [shape: rounded]\n  done "Complete" [shape: ellipse]\n}\n\nstart -> review\nreview -> done\n',
      },
    };
    const preset = presets[kind];
    const created = await getBackend().createDocument({
      title: preset?.title ?? 'Untitled',
      folderId: activeFolderId,
      initialDiagram: preset ? { name: preset.name, dsl: preset.dsl } : undefined,
    });
    await refreshWorkspace();
    await openDocument(created.meta.id);
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newDocTitle.trim() || 'Untitled Design Doc';
    const created = await getBackend().createDocument({
      title,
      folderId: activeFolderId,
    });
    setNewDocTitle('');
    setShowNewDocForm(false);
    await refreshWorkspace();
    await openDocument(created.meta.id);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim(), newFolderParent || null, newFolderColor);
    setNewFolderName('');
    setNewFolderParent('');
    setShowNewFolderForm(false);
  };

  const handleUseTemplate = async (tpl: DocumentSummary) => {
    const copy = await getBackend().duplicateDocument(tpl.id);
    if (copy) {
      await getBackend().updateDocumentMeta(copy.meta.id, {
        title: tpl.title.replace(/^Template:\s*/i, '') + ' Draft',
      });
      await refreshWorkspace();
      await openDocument(copy.meta.id);
    }
  };

  const folderNameById = useMemo(
    () => new Map(folders.map((f) => [f.id, f.name])),
    [folders]
  );

  const renderFolderTree = (parentId: string | null, depth = 0) => {
    const children = folders.filter((f) => f.parentId === parentId);
    return children.map((folder: FolderEntry) => {
      const isActive = activeFolderId === folder.id && section === 'all';
      return (
        <div key={folder.id}>
          <div
            className="flex items-center justify-between gap-1 rounded px-2 py-1.5 text-sm"
            style={{
              paddingLeft: `${10 + depth * 14}px`,
              background: isActive ? 'var(--bg-active)' : 'transparent',
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragDocId) {
                void moveDocumentToFolder(dragDocId, folder.id);
                setDragDocId(null);
              }
            }}
          >
            <button
              type="button"
              className="flex items-center gap-2 flex-1 min-w-0 text-left"
              onClick={() => setSection('all', folder.id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ background: folder.color }}
                aria-hidden="true"
              />
              <span className="truncate">{folder.name}</span>
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm shrink-0"
              aria-label={`Delete folder ${folder.name}`}
              onClick={() => void deleteFolder(folder.id)}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          </div>
          {renderFolderTree(folder.id, depth + 1)}
        </div>
      );
    });
  };

  const sectionLabel = activeFolderId
    ? folderNameById.get(activeFolderId) ?? 'Folder'
    : NAV_ITEMS.find((n) => n.id === section)?.label ?? 'All files';

  return (
    <div className="min-h-screen flex flex-col md:flex-row" style={{ background: 'var(--bg-canvas)' }}>
      {/* Sidebar */}
      <aside
        className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r flex flex-col"
        style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
        aria-label="Workspace navigation"
      >
        <button
          type="button"
          className="px-4 py-3.5 border-b flex items-center gap-2.5 text-left w-full hover:opacity-90 transition-opacity cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
          onClick={() => setShowHome(true)}
          aria-label="Back to Draftloom home page"
        >
          <BrandLogo size={24} />
          <div className="min-w-0">
            <div className="font-semibold text-sm leading-tight">Draftloom</div>
            <div
              className="text-[11px] truncate font-mono"
              style={{ color: 'var(--ink-muted)' }}
              title={workspacePath}
            >
              {workspacePath}
            </div>
          </div>
        </button>

        <nav className="p-2 space-y-0.5" aria-label="Document sections">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id && !activeFolderId;
            return (
              <button
                key={id}
                type="button"
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded text-sm text-left transition-colors"
                style={{
                  background: active ? 'var(--bg-active)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--ink)',
                  fontWeight: active ? 600 : 500,
                }}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(id, null)}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon size={15} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                  {sectionCounts[id]}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 pt-3 pb-1 flex items-center justify-between">
          <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
            Folders
          </span>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon-sm"
            aria-label="Create folder"
            onClick={() => setShowNewFolderForm((v) => !v)}
          >
            <FolderPlus size={15} aria-hidden="true" />
          </button>
        </div>

        {showNewFolderForm && (
          <form onSubmit={handleCreateFolder} className="mx-2 mb-2 p-2 dl-card space-y-2">
            <label className="sr-only" htmlFor="new-folder-name">
              Folder name
            </label>
            <input
              id="new-folder-name"
              className="dl-input w-full"
              placeholder="Folder name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              required
            />
            <label className="sr-only" htmlFor="new-folder-parent">
              Parent folder
            </label>
            <select
              id="new-folder-parent"
              className="dl-input w-full"
              value={newFolderParent}
              onChange={(e) => setNewFolderParent(e.target.value)}
            >
              <option value="">Top level</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  Inside: {f.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Folder color">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={newFolderColor === c}
                  aria-label={`Select color ${c}`}
                  className="w-5 h-5 rounded-sm border"
                  style={{
                    background: c,
                    borderColor: newFolderColor === c ? 'var(--ink)' : 'transparent',
                  }}
                  onClick={() => setNewFolderColor(c)}
                />
              ))}
            </div>
            <div className="flex gap-1.5">
              <button type="submit" className="dl-btn dl-btn-primary flex-1">
                Create
              </button>
              <button
                type="button"
                className="dl-btn"
                onClick={() => setShowNewFolderForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="px-2 space-y-0.5 flex-1 overflow-y-auto">{renderFolderTree(null)}</div>

        <div
          className="p-2 border-t flex items-center justify-between gap-1"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            className="dl-btn dl-btn-ghost flex-1 justify-start text-xs"
            onClick={() => openModal('settings')}
          >
            <Settings size={14} aria-hidden="true" />
            Settings
          </button>
          <button
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon"
            aria-label="Keyboard shortcuts and help"
            onClick={() => openModal('help')}
          >
            <HelpCircle size={15} aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header
          className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg font-semibold truncate">{sectionLabel}</h1>
            <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {visibleDocs.length} {visibleDocs.length === 1 ? 'project' : 'projects'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="dl-btn"
              onClick={() => openModal('command')}
              aria-label="Search titles, docs, and diagrams"
            >
              <Search size={14} aria-hidden="true" />
              <span>Search</span>
              <kbd
                className="text-[11px] font-mono px-1 rounded border"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                Ctrl+K
              </kbd>
            </button>
            <button type="button" className="dl-btn" onClick={() => openModal('export-import')}>
              <Upload size={14} aria-hidden="true" />
              Import
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-primary h-8"
              onClick={() => setShowNewDocForm(true)}
            >
              <FilePlus2 size={14} aria-hidden="true" />
              Create project
            </button>
          </div>
        </header>

        {/* Toolbar strip */}
        <div
          className="px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-chrome)' }}
        >
          <div className="flex items-center gap-2">
            <div className="relative">
              <label htmlFor="dash-filter" className="sr-only">
                Filter documents
              </label>
              <input
                id="dash-filter"
                className="dl-input w-56 pr-7"
                placeholder="Filter by title or tag..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
              {filterText && (
                <button
                  type="button"
                  className="dl-btn dl-btn-ghost dl-btn-icon-sm absolute right-0.5 top-1/2 -translate-y-1/2"
                  aria-label="Clear filter"
                  onClick={() => setFilterText('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <label htmlFor="dash-sort" className="sr-only">
              Sort documents
            </label>
            <select
              id="dash-sort"
              className="dl-select h-8"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updated' | 'title')}
            >
              <option value="updated">Sort: Recently updated</option>
              <option value="title">Sort: Title A-Z</option>
            </select>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="View layout">
            <button
              type="button"
              className="dl-btn"
              aria-pressed={viewMode === 'grid'}
              style={{
                background: viewMode === 'grid' ? 'var(--bg-active)' : undefined,
                borderColor: viewMode === 'grid' ? 'var(--accent)' : undefined,
              }}
              onClick={() => setViewMode('grid')}
            >
              <Grid2x2 size={14} aria-hidden="true" />
              Grid
            </button>
            <button
              type="button"
              className="dl-btn"
              aria-pressed={viewMode === 'table'}
              style={{
                background: viewMode === 'table' ? 'var(--bg-active)' : undefined,
                borderColor: viewMode === 'table' ? 'var(--accent)' : undefined,
              }}
              onClick={() => setViewMode('table')}
            >
              <List size={14} aria-hidden="true" />
              Table
            </button>
          </div>
        </div>

        {/* Inline new document form */}
        {showNewDocForm && (
          <form
            onSubmit={handleCreateDoc}
            className="mx-5 mt-4 p-3 dl-card flex flex-wrap items-center gap-2"
          >
            <label htmlFor="new-doc-title" className="text-sm font-medium">
              Document title
            </label>
            <input
              id="new-doc-title"
              className="dl-input flex-1 min-w-52"
              placeholder="e.g. Payment Gateway Architecture"
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
              autoFocus
            />
            <button type="submit" className="dl-btn dl-btn-primary">
              Create &amp; open
            </button>
            <button type="button" className="dl-btn" onClick={() => setShowNewDocForm(false)}>
              Cancel
            </button>
          </form>
        )}

        {/* Content body */}
        <div className="p-5 flex-1 overflow-y-auto">
          {loading && (
            <div className="p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              Loading workspace files...
            </div>
          )}

          {error && (
            <div
              className="p-4 rounded-md border text-sm"
              style={{
                background: 'var(--danger-soft)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
              role="alert"
            >
              Could not load workspace: {error}
            </div>
          )}

          {!loading && !error && visibleDocs.length === 0 && (
            <div className="dl-card p-10 text-center max-w-xl mx-auto my-10">
              <h2 className="text-lg font-semibold">
                {section === 'trash'
                  ? 'Trash is empty'
                  : filterText
                    ? 'No matching projects'
                    : 'Create your first project'}
              </h2>
              <p className="text-sm mt-1.5" style={{ color: 'var(--ink-muted)' }}>
                {section === 'trash'
                  ? 'Deleted projects stay here until you restore or permanently remove them.'
                  : filterText
                    ? 'Clear the filter or search across diagram labels with Ctrl+K.'
                    : 'Start with a blank project, pick a diagram starter below, or import existing files.'}
              </p>
              {section !== 'trash' && (
                <>
                  <div className="mt-5 flex justify-center gap-2">
                    <button
                      type="button"
                      className="dl-btn dl-btn-primary"
                      onClick={() => setShowNewDocForm(true)}
                    >
                      <FilePlus2 size={14} aria-hidden="true" />
                      Create project
                    </button>
                    {filterText && (
                      <button type="button" className="dl-btn" onClick={() => setFilterText('')}>
                        Clear filter
                      </button>
                    )}
                  </div>
                  {!filterText && (section === 'all' || section === 'local') && (
                    <div className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
                      <div className="text-xs font-medium mb-2.5" style={{ color: 'var(--ink-muted)' }}>
                        Or start with a diagram type
                      </div>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {([
                          ['architecture', 'Architecture'],
                          ['flowchart', 'Flowchart'],
                          ['sequence', 'Sequence'],
                          ['er', 'ER Schema'],
                          ['bpmn', 'BPMN Swimlane'],
                        ] as const).map(([kind, label]) => (
                          <button
                            key={kind}
                            type="button"
                            className="dl-btn text-xs h-8 px-3"
                            onClick={() => void handleQuickCreate(kind)}
                          >
                            + {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {!loading && !error && visibleDocs.length > 0 && viewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-28">
              {visibleDocs.map((doc) => (
                <article
                  key={doc.id}
                  draggable={!doc.isTemplate && !doc.trashed}
                  onDragStart={() => setDragDocId(doc.id)}
                  onDragEnd={() => setDragDocId(null)}
                  className={`dl-card dl-card-interactive flex flex-col relative ${
                    openMenuId === doc.id ? 'z-30' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="w-full h-36 border-b rounded-t-[inherit] overflow-hidden flex items-center justify-center text-left p-2.5"
                    style={{ background: 'var(--bg-canvas)', borderColor: 'var(--border)' }}
                    onClick={() =>
                      doc.isTemplate ? void handleUseTemplate(doc) : void openDocument(doc.id)
                    }
                    aria-label={doc.isTemplate ? `Use template ${doc.title}` : `Open ${doc.title}`}
                  >
                    {doc.thumbnailSvg ? (
                      <div
                        className="w-full h-full rounded bg-[#faf9f6] p-1 flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full"
                        dangerouslySetInnerHTML={{ __html: sanitizeSvg(doc.thumbnailSvg) }}
                      />
                    ) : (
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        Document only
                      </span>
                    )}
                  </button>

                  <div className="p-3 flex-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      {renamingId === doc.id ? (
                        <form
                          className="flex items-center gap-1 flex-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void renameDocument(doc.id, renameValue);
                            setRenamingId(null);
                          }}
                        >
                          <label className="sr-only" htmlFor={`rename-${doc.id}`}>
                            New title
                          </label>
                          <input
                            id={`rename-${doc.id}`}
                            className="dl-input flex-1 min-w-0 py-1"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            autoFocus
                          />
                          <button type="submit" className="dl-btn dl-btn-primary text-xs">
                            Save
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="font-semibold text-sm text-left leading-snug hover:underline truncate flex-1"
                          onClick={() =>
                            doc.isTemplate
                              ? void handleUseTemplate(doc)
                              : void openDocument(doc.id)
                          }
                        >
                          {doc.title}
                        </button>
                      )}

                      <div className="flex items-center gap-0.5 shrink-0 relative">
                        {!doc.trashed && (
                          <button
                            type="button"
                            className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                            aria-label={doc.starred ? `Unstar ${doc.title}` : `Star ${doc.title}`}
                            aria-pressed={doc.starred}
                            onClick={() => void toggleStarDocument(doc.id, !doc.starred)}
                          >
                            <Star
                              size={15}
                              fill={doc.starred ? 'var(--accent)' : 'none'}
                              color={doc.starred ? 'var(--accent)' : 'currentColor'}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                          aria-label={`Actions for ${doc.title}`}
                          aria-expanded={openMenuId === doc.id}
                          onClick={() => setOpenMenuId(openMenuId === doc.id ? null : doc.id)}
                        >
                          <MoreHorizontal size={15} aria-hidden="true" />
                        </button>

                        {openMenuId === doc.id && (
                          <div
                            className="absolute right-0 top-full mt-1 z-50 w-52 dl-card p-1.5 space-y-1"
                            style={{ boxShadow: 'var(--shadow-float)' }}
                            role="menu"
                          >
                            {doc.trashed ? (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                                  onClick={() => {
                                    void restoreDocument(doc.id);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  <RotateCcw size={13} aria-hidden="true" /> Restore
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                                  style={{ color: 'var(--danger)' }}
                                  onClick={() => {
                                    void trashDocument(doc.id, true);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  <Trash2 size={13} aria-hidden="true" /> Delete permanently
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                                  onClick={() => {
                                    setRenamingId(doc.id);
                                    setRenameValue(doc.title);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                                  onClick={() => {
                                    void duplicateDocument(doc.id);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  <Copy size={13} aria-hidden="true" /> Duplicate
                                </button>
                                <div className="px-2 pt-1">
                                  <label
                                    className="block pb-1 text-[11px]"
                                    style={{ color: 'var(--ink-muted)' }}
                                    htmlFor={`move-${doc.id}`}
                                  >
                                    Move to folder
                                  </label>
                                  <select
                                    id={`move-${doc.id}`}
                                    className="dl-select w-full text-xs h-7"
                                    value={doc.folderId ?? ''}
                                    onChange={(e) => {
                                      void moveDocumentToFolder(doc.id, e.target.value || null);
                                      setOpenMenuId(null);
                                      announce('Document moved.');
                                    }}
                                  >
                                    <option value="">Workspace root</option>
                                    {folders.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="w-full dl-btn dl-btn-ghost justify-start text-xs"
                                  style={{ color: 'var(--danger)' }}
                                  onClick={() => {
                                    void trashDocument(doc.id, false);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  <Trash2 size={13} aria-hidden="true" /> Move to trash
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-xs line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
                      {doc.snippet || 'Empty document'}
                    </p>

                    <div
                      className="mt-auto pt-1 flex items-center justify-between text-[11px]"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <span>
                        {doc.diagramCount} {doc.diagramCount === 1 ? 'diagram' : 'diagrams'}
                        {doc.folderId && folderNameById.get(doc.folderId)
                          ? ` / ${folderNameById.get(doc.folderId)}`
                          : ''}
                      </span>
                      <span className="font-mono">{doc.updatedAt.slice(0, 10)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && !error && visibleDocs.length > 0 && viewMode === 'table' && (
            <div className="dl-card overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr
                    className="border-b text-left text-xs"
                    style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
                  >
                    <th className="py-2.5 px-3 font-semibold">Title</th>
                    <th className="py-2.5 px-3 font-semibold">Folder</th>
                    <th className="py-2.5 px-3 font-semibold">Diagrams</th>
                    <th className="py-2.5 px-3 font-semibold">Updated</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleDocs.map((doc) => (
                    <tr
                      key={doc.id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          className="font-medium hover:underline text-left"
                          onClick={() =>
                            doc.isTemplate
                              ? void handleUseTemplate(doc)
                              : void openDocument(doc.id)
                          }
                        >
                          {doc.title}
                        </button>
                      </td>
                      <td className="py-2.5 px-3" style={{ color: 'var(--ink-muted)' }}>
                        {doc.folderId ? folderNameById.get(doc.folderId) ?? 'Root' : 'Root'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs">{doc.diagramCount}</td>
                      <td
                        className="py-2.5 px-3 font-mono text-xs"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {doc.updatedAt.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {doc.trashed ? (
                          <button
                            type="button"
                            className="dl-btn text-xs"
                            onClick={() => void restoreDocument(doc.id)}
                          >
                            Restore
                          </button>
                        ) : (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              className="dl-btn dl-btn-ghost text-xs"
                              onClick={() => void duplicateDocument(doc.id)}
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              className="dl-btn dl-btn-ghost text-xs"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => void trashDocument(doc.id, false)}
                            >
                              Trash
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
