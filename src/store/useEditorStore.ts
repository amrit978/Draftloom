import { create } from 'zustand';
import { getBackend } from '../backend';
import {
  formatDsl,
  parseDsl,
  patchAddEdge,
  patchAddGroup,
  patchAddNode,
  patchDeleteEdge,
  patchDeleteNode,
  patchMoveNodeToGroup,
  patchReconnectEdge,
  patchRenameEdge,
  patchRenameNode,
  patchSetDirection,
  patchUpdateNodeAttrs,
} from '../core/dsl';
import { computeDeterministicLayout, runElkAutoLayout } from '../core/layout/autoLayout';
import { defaultNodeSize, sanitizeId } from '../core/model/schema';
import {
  createEmptyLayout,
  type DiagramAst,
  type DiagramComment,
  type DiagramDirection,
  type DiagramFile,
  type DiagramKind,
  type DiagramLayout,
  type DslError,
  type EdgeOperator,
  type FreeLine,
  type FreehandStroke,
  type NodeLayout,
  type ShapeKind,
  type WorkspaceDocument,
} from '../core/model/types';
import { useAppStore } from './useAppStore';

export type CanvasTool =
  | 'select'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'draw'
  | 'text'
  | 'frame'
  | 'comment';

export interface HistoryEntry {
  docMd: string;
  diagrams: DiagramFile[];
}

export interface ConflictState {
  diskHash: string;
  message: string;
}

interface EditorState {
  doc: WorkspaceDocument | null;
  loadedHash: string;
  activeDiagramId: string | null;
  lastValidAst: DiagramAst | null;
  dslErrors: DslError[];
  dirty: boolean;
  saveStatus: 'saved' | 'saving' | 'dirty' | 'error' | 'conflict';
  conflict: ConflictState | null;
  activeTool: CanvasTool;
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
  selectedFreeLineId: string | null;
  past: HistoryEntry[];
  future: HistoryEntry[];
  pendingConnectSource: string | null;
  clipboard: Array<{ id: string; label: string; shape: ShapeKind; icon?: string }> | null;

  openDocument: (id: string) => Promise<void>;
  closeDocument: (syncHash?: boolean) => void;
  setActiveDiagramId: (id: string) => void;
  setDocMd: (md: string) => void;
  setTitle: (title: string) => void;
  setDsl: (diagramId: string, dsl: string, recordUndo?: boolean) => void;
  formatActiveDsl: () => void;
  autoLayoutActiveDiagram: () => Promise<void>;
  addDiagram: (name: string, kind: DiagramKind) => void;
  deleteDiagram: (diagramId: string) => void;

  setTool: (tool: CanvasTool) => void;
  setSelection: (nodeIds: string[], edgeIds?: string[]) => void;
  setSelectedFreeLineId: (id: string | null) => void;
  selectAll: () => void;
  setPendingConnectSource: (id: string | null) => void;

  addNode: (opts: {
    label: string;
    shape: ShapeKind;
    icon?: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    fill?: string;
    groupId?: string;
  }) => string | null;
  renameNode: (nodeId: string, label: string) => void;
  deleteSelected: () => void;
  deleteNodeById: (nodeId: string) => void;
  deleteEdgeById: (edgeId: string) => void;
  updateNodeLayout: (nodeId: string, patch: Partial<NodeLayout>, recordUndo?: boolean) => void;
  updateSelectedNodesStyle: (stylePatch: Partial<NonNullable<NodeLayout['style']>>) => void;
  updateNodeStyleAttr: (nodeId: string, attrs: Record<string, string>) => void;
  moveNodeByDelta: (nodeId: string, dx: number, dy: number) => void;
  moveNodeToGroup: (nodeId: string, groupId: string | null) => void;
  addEdge: (source: string, target: string, operator?: EdgeOperator, label?: string) => void;
  renameEdge: (edgeId: string, label: string, operator?: EdgeOperator) => void;
  reconnectEdge: (edgeId: string, end: 'source' | 'target', newNodeId: string) => void;
  updateEdgeLayout: (edgeId: string, patch: Partial<DiagramLayout['edges'][string]>) => void;
  addGroup: (label: string, isLane?: boolean) => void;
  setDirection: (direction: DiagramDirection) => void;
  addStroke: (stroke: FreehandStroke) => void;
  deleteStroke: (strokeId: string) => void;
  clearStrokes: () => void;
  addFreeLine: (line: FreeLine) => string;
  updateFreeLine: (id: string, patch: Partial<FreeLine>, recordUndo?: boolean) => void;
  deleteFreeLine: (id: string) => void;
  addComment: (x: number, y: number, text: string, nodeId?: string) => void;
  toggleResolveComment: (commentId: string) => void;
  addCommentReply: (commentId: string, text: string) => void;
  deleteComment: (commentId: string) => void;
  addImageAsset: (name: string, mimeType: string, dataUrl: string) => string;
  setViewport: (x: number, y: number, zoom: number) => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  toggleLockSelected: () => void;
  bringToFront: (nodeId: string) => void;
  sendToBack: (nodeId: string) => void;

  undo: () => void;
  redo: () => void;
  saveNow: (forceOverwrite?: boolean) => Promise<boolean>;
  reloadFromDisk: () => Promise<void>;
  duplicateConflictCopy: () => Promise<void>;
  applyExternalDocument: (doc: WorkspaceDocument) => void;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function parseDiagramState(diagram: DiagramFile | undefined): {
  ast: DiagramAst | null;
  errors: DslError[];
} {
  if (!diagram) return { ast: null, errors: [] };
  return parseDsl(diagram.dsl);
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutosave(saveFn: () => Promise<boolean>) {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    void saveFn();
  }, 650);
}

export const useEditorStore = create<EditorState>((set, get) => {
  const pushUndo = () => {
    const doc = get().doc;
    if (!doc) return;
    const snap: HistoryEntry = {
      docMd: doc.docMd,
      diagrams: clone(doc.diagrams),
    };
    set((s) => ({
      past: [...s.past.slice(-49), snap],
      future: [],
    }));
  };

  const getActiveDiagram = (): DiagramFile | undefined => {
    const { doc, activeDiagramId } = get();
    if (!doc) return undefined;
    return doc.diagrams.find((d) => d.id === activeDiagramId) ?? doc.diagrams[0];
  };

  const mutateActiveDiagram = (
    updater: (diagram: DiagramFile) => DiagramFile,
    recordUndo = true
  ) => {
    const doc = get().doc;
    const active = getActiveDiagram();
    if (!doc || !active) return;
    if (recordUndo) pushUndo();
    const updatedDiagram = updater(clone(active));
    const parsed = parseDsl(updatedDiagram.dsl);
    if (parsed.ast) {
      updatedDiagram.layout = computeDeterministicLayout(parsed.ast, updatedDiagram.layout, {
        onlyMissing: true,
      });
    }
    const nextDoc: WorkspaceDocument = {
      ...doc,
      diagrams: doc.diagrams.map((d) => (d.id === active.id ? updatedDiagram : d)),
    };
    set((s) => ({
      doc: nextDoc,
      dirty: true,
      saveStatus: s.conflict ? 'conflict' : 'dirty',
      lastValidAst: parsed.ast ?? s.lastValidAst,
      dslErrors: parsed.errors,
    }));
    scheduleAutosave(() => get().saveNow());
  };

  return {
    doc: null,
    loadedHash: '',
    activeDiagramId: null,
    lastValidAst: null,
    dslErrors: [],
    dirty: false,
    saveStatus: 'saved',
    conflict: null,
    activeTool: 'select',
    selectedNodeIds: [],
    selectedEdgeIds: [],
    selectedFreeLineId: null,
    past: [],
    future: [],
    pendingConnectSource: null,
    clipboard: null,

    openDocument: async (id) => {
      const backend = getBackend();
      const loaded = await backend.getDocument(id);
      if (!loaded) return;
      const firstDiagram = loaded.diagrams[0];
      const parsed = parseDiagramState(firstDiagram);
      if (firstDiagram && parsed.ast) {
        firstDiagram.layout = computeDeterministicLayout(parsed.ast, firstDiagram.layout, {
          onlyMissing: true,
        });
      }
      set({
        doc: loaded,
        loadedHash: loaded.contentHash,
        activeDiagramId: firstDiagram?.id ?? null,
        lastValidAst: parsed.ast,
        dslErrors: parsed.errors,
        dirty: false,
        saveStatus: 'saved',
        conflict: null,
        past: [],
        future: [],
        selectedNodeIds: [],
        selectedEdgeIds: [],
        pendingConnectSource: null,
      });
      useAppStore.getState().setActiveDocumentId(id);
      useAppStore.getState().announce(`Opened ${loaded.meta.title}.`);
    },

    closeDocument: (syncHash = true) => {
      if (autosaveTimer) clearTimeout(autosaveTimer);
      set({
        doc: null,
        loadedHash: '',
        activeDiagramId: null,
        lastValidAst: null,
        dslErrors: [],
        dirty: false,
        saveStatus: 'saved',
        conflict: null,
        selectedNodeIds: [],
        selectedEdgeIds: [],
      });
      useAppStore.getState().setActiveDocumentId(null, syncHash);
    },

    setActiveDiagramId: (id) => {
      const doc = get().doc;
      const diagram = doc?.diagrams.find((d) => d.id === id);
      if (!diagram) return;
      const parsed = parseDsl(diagram.dsl);
      if (parsed.ast) {
        diagram.layout = computeDeterministicLayout(parsed.ast, diagram.layout, {
          onlyMissing: true,
        });
      }
      set({
        activeDiagramId: id,
        lastValidAst: parsed.ast,
        dslErrors: parsed.errors,
        selectedNodeIds: [],
        selectedEdgeIds: [],
        pendingConnectSource: null,
      });
    },

    setDocMd: (md) => {
      const doc = get().doc;
      if (!doc || doc.docMd === md) return;
      set((s) => ({
        doc: { ...doc, docMd: md },
        dirty: true,
        saveStatus: s.conflict ? 'conflict' : 'dirty',
      }));
      scheduleAutosave(() => get().saveNow());
    },

    setTitle: (title) => {
      const doc = get().doc;
      if (!doc) return;
      set((s) => ({
        doc: { ...doc, meta: { ...doc.meta, title } },
        dirty: true,
        saveStatus: s.conflict ? 'conflict' : 'dirty',
      }));
      scheduleAutosave(() => get().saveNow());
    },

    setDsl: (diagramId, dsl, recordUndo = true) => {
      const doc = get().doc;
      if (!doc) return;
      const target = doc.diagrams.find((d) => d.id === diagramId);
      if (!target || target.dsl === dsl) return;
      if (recordUndo) pushUndo();
      const parsed = parseDsl(dsl);
      const nextLayout = parsed.ast
        ? computeDeterministicLayout(parsed.ast, target.layout, { onlyMissing: true })
        : target.layout;
      const nextDoc: WorkspaceDocument = {
        ...doc,
        diagrams: doc.diagrams.map((d) =>
          d.id === diagramId ? { ...d, dsl, layout: nextLayout } : d
        ),
      };
      set((s) => ({
        doc: nextDoc,
        dirty: true,
        saveStatus: s.conflict ? 'conflict' : 'dirty',
        lastValidAst:
          diagramId === s.activeDiagramId && parsed.ast ? parsed.ast : s.lastValidAst,
        dslErrors: diagramId === s.activeDiagramId ? parsed.errors : s.dslErrors,
      }));
      scheduleAutosave(() => get().saveNow());
    },

    formatActiveDsl: () => {
      const active = getActiveDiagram();
      if (!active) return;
      const parsed = parseDsl(active.dsl);
      if (!parsed.ast) return;
      const formatted = formatDsl(parsed.ast);
      get().setDsl(active.id, formatted, true);
      useAppStore.getState().announce('Formatted DSL.');
    },

    autoLayoutActiveDiagram: async () => {
      const active = getActiveDiagram();
      const ast = get().lastValidAst;
      if (!active || !ast) return;
      pushUndo();
      const nextLayout = await runElkAutoLayout(ast, active.layout, { onlyMissing: false });
      mutateActiveDiagram((d) => ({ ...d, layout: nextLayout }), false);
      useAppStore.getState().announce('Auto layout applied.');
    },

    addDiagram: (name, kind) => {
      const doc = get().doc;
      if (!doc) return;
      pushUndo();
      const id = sanitizeId(`${kind}_${Date.now().toString(36)}`);
      let dsl = '';
      if (kind === 'sequence') {
        dsl = `diagram sequence "${name}"\ndirection right\n\nuser "User"\napi "API Service"\ndb "Database"\n\nuser -> api : "Request"\napi -> db : "Query"\ndb --> api : "Rows"\napi --> user : "Response"\n`;
      } else if (kind === 'er') {
        dsl = `diagram er "${name}"\ndirection right\n\nentity users "users" {\n  id uuid pk\n  email text unique\n}\n\nentity notes "notes" {\n  id uuid pk\n  user_id uuid fk\n  title text\n}\n\nusers 1--* notes : "owns"\n`;
      } else if (kind === 'bpmn') {
        dsl = `diagram bpmn "${name}"\ndirection right\n\nlane requester "Requester" {\n  start "Submit Request" [shape: ellipse]\n}\n\nlane reviewer "Reviewer" {\n  review "Review" [shape: rounded]\n  decide "Approved?" [shape: diamond]\n  done "Complete" [shape: ellipse]\n}\n\nstart -> review\nreview -> decide\ndecide -> done : "Yes"\n`;
      } else if (kind === 'architecture') {
        dsl = `diagram architecture "${name}"\ndirection right\n\nclient "Client" [icon: generic/client]\napi "API Gateway" [icon: aws/api-gateway]\ndb "Database" [icon: aws/rds]\n\nclient -> api : "HTTPS"\napi -> db : "SQL"\n`;
      } else {
        dsl = `diagram flowchart "${name}"\ndirection right\n\nstart "Start" [shape: ellipse]\nstep "Process" [shape: rounded]\nend "Done" [shape: ellipse]\n\nstart -> step\nstep -> end\n`;
      }
      const parsed = parseDsl(dsl);
      const layout = parsed.ast
        ? computeDeterministicLayout(parsed.ast, createEmptyLayout(), { onlyMissing: false })
        : createEmptyLayout();
      const newDiagram: DiagramFile = { id, name: name.trim() || 'Diagram', dsl, layout };
      set({
        doc: { ...doc, diagrams: [...doc.diagrams, newDiagram] },
        activeDiagramId: id,
        lastValidAst: parsed.ast,
        dslErrors: parsed.errors,
        dirty: true,
        saveStatus: 'dirty',
      });
      scheduleAutosave(() => get().saveNow());
      useAppStore.getState().announce(`Added diagram ${name}.`);
    },

    deleteDiagram: (diagramId) => {
      const doc = get().doc;
      if (!doc || doc.diagrams.length <= 1) return;
      pushUndo();
      const remaining = doc.diagrams.filter((d) => d.id !== diagramId);
      const nextActive = remaining[0];
      const parsed = parseDsl(nextActive.dsl);
      set({
        doc: { ...doc, diagrams: remaining },
        activeDiagramId: nextActive.id,
        lastValidAst: parsed.ast,
        dslErrors: parsed.errors,
        dirty: true,
        saveStatus: 'dirty',
      });
      scheduleAutosave(() => get().saveNow());
    },

    setTool: (activeTool) => set({ activeTool, pendingConnectSource: null }),
    setSelection: (selectedNodeIds, selectedEdgeIds = []) =>
      set((s) => {
        const sameN =
          s.selectedNodeIds.length === selectedNodeIds.length &&
          selectedNodeIds.every((id) => s.selectedNodeIds.includes(id));
        const sameE =
          s.selectedEdgeIds.length === selectedEdgeIds.length &&
          selectedEdgeIds.every((id) => s.selectedEdgeIds.includes(id));
        if (sameN && sameE && s.selectedFreeLineId === null) return s;
        return { selectedNodeIds, selectedEdgeIds, selectedFreeLineId: null };
      }),
    setSelectedFreeLineId: (selectedFreeLineId) =>
      set({
        selectedFreeLineId,
        selectedNodeIds: selectedFreeLineId ? [] : get().selectedNodeIds,
        selectedEdgeIds: selectedFreeLineId ? [] : get().selectedEdgeIds,
      }),
    selectAll: () => {
      const ast = get().lastValidAst;
      const active = getActiveDiagram();
      if (!ast) return;
      const nodeIds = ast.nodes
        .filter((n) => !active?.layout.nodes[n.id]?.hidden)
        .map((n) => n.id);
      const edgeIds = ast.edges.map((e) => e.id);
      set({ selectedNodeIds: nodeIds, selectedEdgeIds: edgeIds, selectedFreeLineId: null });
      useAppStore.getState().announce(`Selected ${nodeIds.length} shapes.`);
    },
    setPendingConnectSource: (pendingConnectSource) => set({ pendingConnectSource }),

    addNode: ({ label, shape, icon, x, y, width, height, fill, groupId }) => {
      const active = getActiveDiagram();
      if (!active) return null;
      const baseId = sanitizeId(label || shape);
      const existingIds = new Set(get().lastValidAst?.nodes.map((n) => n.id) ?? []);
      let id = baseId;
      let idx = 2;
      while (existingIds.has(id)) id = `${baseId}_${idx++}`;

      const size = defaultNodeSize(shape);
      const finalW = Math.round(width ?? size.width);
      const finalH = Math.round(height ?? size.height);
      const posX = Math.round(x ?? 120 + existingIds.size * 28);
      const posY = Math.round(y ?? 120 + existingIds.size * 20);
      const defaultFill =
        fill ?? (shape === 'sticky' ? '#FCF4CE' : shape === 'icon' ? undefined : 'transparent');

      mutateActiveDiagram((d) => {
        const nextDsl = patchAddNode(d.dsl, { id, label, shape, icon }, groupId);
        return {
          ...d,
          dsl: nextDsl,
          layout: {
            ...d.layout,
            nodes: {
              ...d.layout.nodes,
              [id]: {
                x: posX,
                y: posY,
                width: finalW,
                height: finalH,
                iconId: icon,
                style: defaultFill ? { fill: defaultFill, strokeWidth: 1.5 } : undefined,
              },
            },
          },
        };
      });
      set({ selectedNodeIds: [id], selectedEdgeIds: [] });
      useAppStore.getState().announce(`Added ${shape} node ${label}.`);
      return id;
    },

    renameNode: (nodeId, label) => {
      mutateActiveDiagram((d) => ({ ...d, dsl: patchRenameNode(d.dsl, nodeId, label) }));
      useAppStore.getState().announce(`Renamed node to ${label}.`);
    },

    deleteSelected: () => {
      const { selectedNodeIds, selectedEdgeIds, selectedFreeLineId } = get();
      if (selectedNodeIds.length === 0 && selectedEdgeIds.length === 0 && !selectedFreeLineId) return;
      mutateActiveDiagram((d) => {
        let dsl = d.dsl;
        const nodes = { ...d.layout.nodes };
        for (const nid of selectedNodeIds) {
          dsl = patchDeleteNode(dsl, nid);
          delete nodes[nid];
        }
        for (const eid of selectedEdgeIds) {
          dsl = patchDeleteEdge(dsl, eid);
        }
        const freeLines = selectedFreeLineId
          ? (d.layout.freeLines ?? []).filter((l) => l.id !== selectedFreeLineId)
          : d.layout.freeLines;
        return { ...d, dsl, layout: { ...d.layout, nodes, freeLines } };
      });
      set({ selectedNodeIds: [], selectedEdgeIds: [], selectedFreeLineId: null });
      useAppStore.getState().announce('Deleted selected elements.');
    },

    deleteNodeById: (nodeId) => {
      mutateActiveDiagram((d) => {
        const nodes = { ...d.layout.nodes };
        delete nodes[nodeId];
        return { ...d, dsl: patchDeleteNode(d.dsl, nodeId), layout: { ...d.layout, nodes } };
      });
      set((s) => ({ selectedNodeIds: s.selectedNodeIds.filter((id) => id !== nodeId) }));
      useAppStore.getState().announce(`Deleted node ${nodeId}.`);
    },

    deleteEdgeById: (edgeId) => {
      mutateActiveDiagram((d) => ({ ...d, dsl: patchDeleteEdge(d.dsl, edgeId) }));
      set((s) => ({ selectedEdgeIds: s.selectedEdgeIds.filter((id) => id !== edgeId) }));
      useAppStore.getState().announce('Deleted connector.');
    },

    updateNodeLayout: (nodeId, patch, recordUndo = false) => {
      mutateActiveDiagram((d) => {
        const prev = d.layout.nodes[nodeId] ?? { x: 80, y: 80, width: 164, height: 68 };
        return {
          ...d,
          layout: {
            ...d.layout,
            nodes: {
              ...d.layout.nodes,
              [nodeId]: {
                ...prev,
                ...patch,
                style: patch.style ? { ...prev.style, ...patch.style } : prev.style,
              },
            },
          },
        };
      }, recordUndo);
    },

    updateSelectedNodesStyle: (stylePatch) => {
      const ids = get().selectedNodeIds;
      if (ids.length === 0) return;
      mutateActiveDiagram((d) => {
        const nextNodes = { ...d.layout.nodes };
        for (const nid of ids) {
          const prev = nextNodes[nid] ?? { x: 80, y: 80, width: 164, height: 68 };
          nextNodes[nid] = {
            ...prev,
            style: { ...prev.style, ...stylePatch },
          };
        }
        return { ...d, layout: { ...d.layout, nodes: nextNodes } };
      }, true);
    },

    updateNodeStyleAttr: (nodeId, attrs) => {
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchUpdateNodeAttrs(d.dsl, nodeId, attrs),
      }));
    },

    moveNodeByDelta: (nodeId, dx, dy) => {
      const active = getActiveDiagram();
      if (!active) return;
      const cur = active.layout.nodes[nodeId] ?? { x: 80, y: 80, width: 164, height: 68 };
      if (cur.locked) return;
      get().updateNodeLayout(
        nodeId,
        { x: Math.round(cur.x + dx), y: Math.round(cur.y + dy) },
        false
      );
      useAppStore.getState().announce(`Moved ${nodeId} to ${Math.round(cur.x + dx)}, ${Math.round(cur.y + dy)}.`);
    },

    moveNodeToGroup: (nodeId, groupId) => {
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchMoveNodeToGroup(d.dsl, nodeId, groupId),
      }));
      useAppStore.getState().announce(groupId ? `Moved ${nodeId} into ${groupId}.` : `Ungrouped ${nodeId}.`);
    },

    addEdge: (source, target, operator, label) => {
      if (source === target) return;
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchAddEdge(d.dsl, { source, target, operator, label }),
      }));
      useAppStore.getState().announce(`Connected ${source} to ${target}.`);
    },

    renameEdge: (edgeId, label, operator) => {
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchRenameEdge(d.dsl, edgeId, label, operator),
      }));
    },

    reconnectEdge: (edgeId, end, newNodeId) => {
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchReconnectEdge(d.dsl, edgeId, end, newNodeId),
      }));
      useAppStore.getState().announce(`Reconnected arrow ${end} to ${newNodeId}.`);
    },

    updateEdgeLayout: (edgeId, patch) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          edges: {
            ...d.layout.edges,
            [edgeId]: {
              ...d.layout.edges[edgeId],
              ...patch,
            },
          },
        },
      }), true);
    },

    addGroup: (label, isLane) => {
      const id = sanitizeId(label || 'group');
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchAddGroup(d.dsl, { id, label, isLane }),
      }));
      useAppStore.getState().announce(`Created ${isLane ? 'lane' : 'group'} ${label}.`);
    },

    setDirection: (direction) => {
      mutateActiveDiagram((d) => ({
        ...d,
        dsl: patchSetDirection(d.dsl, direction),
      }));
    },

    addStroke: (stroke) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: { ...d.layout, strokes: [...d.layout.strokes, stroke] },
      }));
    },

    deleteStroke: (strokeId) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: { ...d.layout, strokes: d.layout.strokes.filter((s) => s.id !== strokeId) },
      }));
    },

    clearStrokes: () => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: { ...d.layout, strokes: [] },
      }));
    },

    addFreeLine: (line) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: { ...d.layout, freeLines: [...(d.layout.freeLines ?? []), line] },
      }));
      set({ selectedFreeLineId: line.id, selectedNodeIds: [], selectedEdgeIds: [] });
      return line.id;
    },

    updateFreeLine: (id, patch, recordUndo = false) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          freeLines: (d.layout.freeLines ?? []).map((l) => (l.id === id ? { ...l, ...patch } : l)),
        },
      }), recordUndo);
    },

    deleteFreeLine: (id) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          freeLines: (d.layout.freeLines ?? []).filter((l) => l.id !== id),
        },
      }));
      set((s) => ({ selectedFreeLineId: s.selectedFreeLineId === id ? null : s.selectedFreeLineId }));
    },

    addComment: (x, y, text, nodeId) => {
      const comment: DiagramComment = {
        id: `cmt-${Date.now().toString(36)}`,
        x: Math.round(x),
        y: Math.round(y),
        nodeId,
        author: 'Local User',
        text: text.trim(),
        resolved: false,
        createdAt: new Date().toISOString(),
        replies: [],
      };
      mutateActiveDiagram((d) => ({
        ...d,
        layout: { ...d.layout, comments: [...d.layout.comments, comment] },
      }));
      useAppStore.getState().announce('Pinned comment added.');
    },

    toggleResolveComment: (commentId) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          comments: d.layout.comments.map((c) =>
            c.id === commentId ? { ...c, resolved: !c.resolved } : c
          ),
        },
      }));
    },

    addCommentReply: (commentId, text) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          comments: d.layout.comments.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  replies: [
                    ...c.replies,
                    {
                      id: `rep-${Date.now().toString(36)}`,
                      author: 'Local User',
                      text: text.trim(),
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : c
          ),
        },
      }));
    },

    deleteComment: (commentId) => {
      mutateActiveDiagram((d) => ({
        ...d,
        layout: {
          ...d.layout,
          comments: d.layout.comments.filter((c) => c.id !== commentId),
        },
      }));
    },

    addImageAsset: (name, mimeType, dataUrl) => {
      const doc = get().doc;
      if (!doc) return '';
      const id = `asset-${Date.now().toString(36)}`;
      set({
        doc: { ...doc, assets: [...doc.assets, { id, name, mimeType, dataUrl }] },
        dirty: true,
        saveStatus: 'dirty',
      });
      return id;
    },

    setViewport: (x, y, zoom) => {
      const doc = get().doc;
      const active = getActiveDiagram();
      if (!doc || !active) return;
      set({
        doc: {
          ...doc,
          diagrams: doc.diagrams.map((d) =>
            d.id === active.id
              ? { ...d, layout: { ...d.layout, viewport: { x, y, zoom } } }
              : d
          ),
        },
      });
    },

    copySelected: () => {
      const ast = get().lastValidAst;
      const ids = get().selectedNodeIds;
      if (!ast || ids.length === 0) return;
      const items = ast.nodes
        .filter((n) => ids.includes(n.id))
        .map((n) => ({ id: n.id, label: n.label, shape: n.shape, icon: n.icon }));
      set({ clipboard: items });
      useAppStore.getState().announce(`Copied ${items.length} node(s).`);
    },

    pasteClipboard: () => {
      const clip = get().clipboard;
      const active = getActiveDiagram();
      if (!clip || clip.length === 0 || !active) return;
      const newIds: string[] = [];
      for (const item of clip) {
        const prev = active.layout.nodes[item.id];
        const created = get().addNode({
          label: `${item.label} copy`,
          shape: item.shape,
          icon: item.icon,
          x: (prev?.x ?? 100) + 32,
          y: (prev?.y ?? 100) + 32,
        });
        if (created) newIds.push(created);
      }
      set({ selectedNodeIds: newIds });
    },

    duplicateSelected: () => {
      get().copySelected();
      get().pasteClipboard();
    },

    groupSelected: () => {
      const ids = get().selectedNodeIds;
      if (ids.length === 0) return;
      const groupId = sanitizeId(`group_${Date.now().toString(36).slice(-4)}`);
      mutateActiveDiagram((d) => {
        let dsl = patchAddGroup(d.dsl, { id: groupId, label: 'Group', isLane: false });
        for (const nid of ids) {
          dsl = patchMoveNodeToGroup(dsl, nid, groupId);
        }
        return { ...d, dsl };
      });
      useAppStore.getState().announce(`Grouped ${ids.length} nodes.`);
    },

    toggleLockSelected: () => {
      const active = getActiveDiagram();
      const ids = get().selectedNodeIds;
      if (!active || ids.length === 0) return;
      mutateActiveDiagram((d) => {
        const nextNodes = { ...d.layout.nodes };
        for (const nid of ids) {
          const cur = nextNodes[nid] ?? { x: 80, y: 80, width: 164, height: 68 };
          nextNodes[nid] = { ...cur, locked: !cur.locked };
        }
        return { ...d, layout: { ...d.layout, nodes: nextNodes } };
      });
    },

    bringToFront: (nodeId) => {
      const active = getActiveDiagram();
      if (!active) return;
      const maxZ = Math.max(
        1,
        ...Object.values(active.layout.nodes).map((n) => n.zIndex ?? 1)
      );
      get().updateNodeLayout(nodeId, { zIndex: maxZ + 1 }, true);
    },

    sendToBack: (nodeId) => {
      const active = getActiveDiagram();
      if (!active) return;
      const minZ = Math.min(
        1,
        ...Object.values(active.layout.nodes).map((n) => n.zIndex ?? 1)
      );
      get().updateNodeLayout(nodeId, { zIndex: Math.max(0, minZ - 1) }, true);
    },

    undo: () => {
      const { doc, past, future, activeDiagramId } = get();
      if (!doc || past.length === 0) return;
      const previous = past[past.length - 1];
      const currentEntry: HistoryEntry = { docMd: doc.docMd, diagrams: clone(doc.diagrams) };
      const nextDoc = { ...doc, docMd: previous.docMd, diagrams: clone(previous.diagrams) };
      const target =
        nextDoc.diagrams.find((d) => d.id === activeDiagramId) ?? nextDoc.diagrams[0];
      const parsed = parseDiagramState(target);
      set({
        doc: nextDoc,
        past: past.slice(0, -1),
        future: [currentEntry, ...future.slice(0, 49)],
        lastValidAst: parsed.ast ?? get().lastValidAst,
        dslErrors: parsed.errors,
        dirty: true,
        saveStatus: 'dirty',
      });
      scheduleAutosave(() => get().saveNow());
      useAppStore.getState().announce('Undid last change.');
    },

    redo: () => {
      const { doc, past, future, activeDiagramId } = get();
      if (!doc || future.length === 0) return;
      const nextEntry = future[0];
      const currentEntry: HistoryEntry = { docMd: doc.docMd, diagrams: clone(doc.diagrams) };
      const nextDoc = { ...doc, docMd: nextEntry.docMd, diagrams: clone(nextEntry.diagrams) };
      const target =
        nextDoc.diagrams.find((d) => d.id === activeDiagramId) ?? nextDoc.diagrams[0];
      const parsed = parseDiagramState(target);
      set({
        doc: nextDoc,
        past: [...past, currentEntry],
        future: future.slice(1),
        lastValidAst: parsed.ast ?? get().lastValidAst,
        dslErrors: parsed.errors,
        dirty: true,
        saveStatus: 'dirty',
      });
      scheduleAutosave(() => get().saveNow());
      useAppStore.getState().announce('Redid change.');
    },

    saveNow: async (forceOverwrite = false) => {
      const { doc, loadedHash } = get();
      if (!doc) return false;
      set({ saveStatus: 'saving' });
      try {
        const res = await getBackend().saveDocument(doc, loadedHash, forceOverwrite);
        if (res.conflict) {
          set({
            saveStatus: 'conflict',
            conflict: {
              diskHash: res.diskHash ?? '',
              message: res.message ?? 'File changed on disk.',
            },
          });
          await getBackend().saveCrashDraft(doc.meta.id, doc);
          useAppStore.getState().announce('External change detected. Choose which copy to keep.');
          return false;
        }
        if (res.ok && res.document) {
          set({
            doc: { ...doc, contentHash: res.document.contentHash, meta: res.document.meta },
            loadedHash: res.document.contentHash,
            dirty: false,
            saveStatus: 'saved',
            conflict: null,
          });
          await getBackend().clearCrashDraft(doc.meta.id);
          await useAppStore.getState().refreshWorkspace();
          return true;
        }
        set({ saveStatus: 'error' });
        return false;
      } catch {
        await getBackend().saveCrashDraft(doc.meta.id, doc);
        set({ saveStatus: 'error' });
        return false;
      }
    },

    reloadFromDisk: async () => {
      const doc = get().doc;
      if (!doc) return;
      await get().openDocument(doc.meta.id);
    },

    duplicateConflictCopy: async () => {
      const doc = get().doc;
      if (!doc) return;
      const copy = await getBackend().createDocument({
        title: `${doc.meta.title} (Local Recovery Copy)`,
        folderId: doc.meta.folderId,
        docMd: doc.docMd,
        initialDiagram: doc.diagrams[0]
          ? { name: doc.diagrams[0].name, dsl: doc.diagrams[0].dsl }
          : undefined,
      });
      await useAppStore.getState().refreshWorkspace();
      await get().openDocument(copy.meta.id);
    },

    applyExternalDocument: (updated) => {
      const first = updated.diagrams[0];
      const parsed = parseDiagramState(first);
      set({
        doc: updated,
        loadedHash: updated.contentHash,
        activeDiagramId: first?.id ?? null,
        lastValidAst: parsed.ast,
        dslErrors: parsed.errors,
        dirty: false,
        saveStatus: 'saved',
        conflict: null,
      });
    },
  };
});

export type { DiagramLayout };
