import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  ConnectionMode,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  ViewportPortal,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import getStroke from 'perfect-freehand';
import {
  ArrowRight,
  Circle,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  Frame,
  Group,
  HelpCircle,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Search,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  computeDragToDrawBox,
  computeSnapAndGuides,
  type BoxRect,
  type GuideLine,
} from '../core/layout/snapping';
import { defaultNodeSize } from '../core/model/schema';
import {
  PARALLEL_TRACK_GAP_PX,
  boxContainsPoint,
  boxesIntersect,
  facePoint,
  pickBestFaces,
  type RectBox,
} from '../core/render/roundedPath';
import type { DiagramKind, LineStyle, NodeLayout, RouteStyle, ShapeKind } from '../core/model/types';
import { getSvgPathFromStroke } from '../core/render/svgRenderer';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore, type CanvasTool } from '../store/useEditorStore';
import { DraftloomEdge } from './canvas/DraftloomEdge';
import { ShapeNode, type DraftloomFlowNode } from './canvas/ShapeNode';

const nodeTypes = {
  draftloomShape: ShapeNode,
};

const edgeTypes = {
  draftloomEdge: DraftloomEdge,
};

interface GroupBoxNode extends Node<Record<string, unknown>, 'group'> {
  data: { label: string; isLane: boolean };
}

type AnyNode = DraftloomFlowNode | GroupBoxNode;

function GroupNode({ data }: { data: { label: string; isLane: boolean } }) {
  return (
    <div
      className="w-full h-full rounded-lg border pointer-events-none relative"
      style={{
        borderColor: 'var(--border-strong)',
        borderStyle: data.isLane ? 'solid' : 'dashed',
        background: 'var(--bg-chrome)',
        opacity: 0.6,
      }}
    >
      <div
        className="absolute top-2 left-2.5 text-[11px] font-semibold leading-none"
        style={{ color: 'var(--ink)' }}
      >
        {data.label}
      </div>
    </div>
  );
}

const allNodeTypes = {
  ...nodeTypes,
  group: GroupNode,
};

const TOOLBAR_ITEMS: Array<{
  id: string;
  label: string;
  shortcut: string;
  icon: typeof MousePointer2;
  tool?: CanvasTool;
  modal?: 'insert' | 'ai' | 'icons';
}> = [
  { id: 'insert', label: 'Insert shape, icon, or block', shortcut: '/', icon: Plus, modal: 'insert' },
  { id: 'ai', label: 'AI prompt to diagram', shortcut: 'Ctrl+J', icon: Sparkles, modal: 'ai' },
  { id: 'select', label: 'Select & move', shortcut: 'V', icon: MousePointer2, tool: 'select' },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: Square, tool: 'rect' },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle, tool: 'ellipse' },
  { id: 'arrow', label: 'Arrow connector', shortcut: 'A', icon: ArrowRight, tool: 'arrow' },
  { id: 'line', label: 'Line connector', shortcut: 'L', icon: Minus, tool: 'line' },
  { id: 'draw', label: 'Freehand draw', shortcut: 'D', icon: Pencil, tool: 'draw' },
  { id: 'text', label: 'Text note', shortcut: 'T', icon: Type, tool: 'text' },
  { id: 'icons', label: 'Icon palette', shortcut: 'I', icon: Shapes, modal: 'icons' },
  { id: 'frame', label: 'Frame container', shortcut: 'F', icon: Frame, tool: 'frame' },
  { id: 'comment', label: 'Pinned comment', shortcut: 'C', icon: MessageSquare, tool: 'comment' },
];

function CanvasInner() {
  const {
    doc,
    activeDiagramId,
    lastValidAst,
    activeTool,
    selectedNodeIds,
    selectedEdgeIds,
    pendingConnectSource,
    setActiveDiagramId,
    addDiagram,
    deleteDiagram,
    setTool,
    setSelection,
    setPendingConnectSource,
    addNode,
    renameNode,
    renameEdge,
    updateNodeLayout,
    updateSelectedNodesStyle,
    updateNodeStyleAttr,
    updateEdgeLayout,
    addEdge,
    addStroke,
    clearStrokes,
    addComment,
    duplicateSelected,
    groupSelected,
    toggleLockSelected,
    deleteSelected,
    moveNodeByDelta,
    bringToFront,
    sendToBack,
  } = useEditorStore();
  const { openModal, showLayers, toggleLayers, showCodePane, toggleCodePane } = useAppStore();

  const rf = useReactFlow();
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);
  const [draftPoints, setDraftPoints] = useState<Array<[number, number, number]>>([]);
  const [showAddDiagram, setShowAddDiagram] = useState(false);
  const [newDiagramName, setNewDiagramName] = useState('');
  const [newDiagramKind, setNewDiagramKind] = useState<DiagramKind>('flowchart');
  const [draftCommentPos, setDraftCommentPos] = useState<{ x: number; y: number; sx: number; sy: number } | null>(null);
  const [draftCommentText, setDraftCommentText] = useState('');
  // Live transient state for smooth zero-lag move/resize/guides (no DSL thrash!)
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [resizeBoxes, setResizeBoxes] = useState<Record<string, { x: number; y: number; width: number; height: number }>>({});
  const [alignGuides, setAlignGuides] = useState<GuideLine[]>([]);
  // Live drag-to-draw state (Excalidraw-style rubberband preview in scene coords)
  const [drawShapeBox, setDrawShapeBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    shape: ShapeKind;
  } | null>(null);
  const drawOriginRef = useRef<{ x: number; y: number } | null>(null);
  const justFinishedDrawRef = useRef(false);
  const drawingRef = useRef(false);
  const svgOverlayRef = useRef<SVGSVGElement>(null);

  // Drag-to-connect live arrow state (start on any shape, drop on any shape)
  const [connectDraft, setConnectDraft] = useState<{
    sourceId: string | null;
    startPt: [number, number];
    endPt: [number, number];
    hoverTargetId: string | null;
  } | null>(null);
  const connectStartRef = useRef<{
    sourceId: string | null;
    startPt: [number, number];
  } | null>(null);

  // Deterministic drag-over marquee box selection (selects every shape touched)
  const [marqueeBox, setMarqueeBox] = useState<RectBox | null>(null);
  const marqueeOriginRef = useRef<{ x: number; y: number; additive: boolean } | null>(null);

  const isArrowTool = activeTool === 'arrow' || activeTool === 'line';

  const isDragDrawTool =
    activeTool === 'rect' ||
    activeTool === 'ellipse' ||
    activeTool === 'text' ||
    activeTool === 'frame';

  const shapeForTool = (tool: CanvasTool): ShapeKind => {
    if (tool === 'ellipse') return 'ellipse';
    if (tool === 'text') return 'text';
    if (tool === 'frame') return 'frame';
    return 'rectangle';
  };

  const activeDiagram = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];

  useEffect(() => {
    const id = window.setTimeout(() => {
      void rf.fitView({ padding: 0.22, duration: 0 });
    }, 60);
    return () => window.clearTimeout(id);
  }, [activeDiagram?.id, rf]);

  const nodes: AnyNode[] = useMemo(() => {
    if (!lastValidAst || !activeDiagram) return [];
    const list: AnyNode[] = [];

    for (const grp of lastValidAst.groups) {
      const b = activeDiagram.layout.groups[grp.id] ?? { x: 40, y: 40, width: 320, height: 180 };
      list.push({
        id: `grp__${grp.id}`,
        type: 'group',
        position: { x: b.x, y: b.y },
        width: b.width,
        height: b.height,
        draggable: false,
        selectable: false,
        zIndex: -10,
        data: { label: grp.label, isLane: grp.isLane },
      });
    }

    const seqHeight =
      lastValidAst.kind === 'sequence' ? Math.max(220, lastValidAst.edges.length * 56 + 100) : undefined;

    for (const node of lastValidAst.nodes) {
      const b: NodeLayout = activeDiagram.layout.nodes[node.id] ?? {
        x: 80,
        y: 80,
        width: 164,
        height: 68,
      };
      if (b.hidden) continue;
      const liveResize = resizeBoxes[node.id];
      const liveDrag = dragPositions[node.id];
      const x = liveResize?.x ?? liveDrag?.x ?? b.x;
      const y = liveResize?.y ?? liveDrag?.y ?? b.y;
      const w = liveResize?.width ?? b.width;
      const h = liveResize?.height ?? b.height;
      const imageAsset = b.imageAssetId
        ? doc?.assets.find((a) => a.id === b.imageAssetId)?.dataUrl
        : undefined;
      list.push({
        id: node.id,
        type: 'draftloomShape',
        position: { x, y },
        width: w,
        height: h,
        selected: selectedNodeIds.includes(node.id),
        draggable: !b.locked && activeTool === 'select',
        zIndex: b.zIndex ?? 1,
        data: {
          label: node.label,
          shape: node.shape,
          icon: node.icon ?? b.iconId,
          isEntity: node.isEntity,
          fields: node.fields,
          rotation: b.rotation,
          locked: b.locked,
          style: b.style,
          imageUrl: imageAsset,
          isSequenceActor: lastValidAst.kind === 'sequence',
          lifelineHeight: seqHeight,
          connectHighlight:
            Boolean(
              isArrowTool &&
                ((connectDraft?.sourceId === node.id) ||
                  (connectDraft?.hoverTargetId === node.id) ||
                  pendingConnectSource === node.id)
            ),
          onResize: (id, rect) =>
            setResizeBoxes((prev) => ({ ...prev, [id]: rect })),
          onResizeEnd: (id, rect) => {
            setResizeBoxes((prev) => {
              const next = { ...prev };
              delete next[id];
              return next;
            });
            updateNodeLayout(id, rect, true);
          },
          onRename: (id, lbl) => renameNode(id, lbl),
        },
      });
    }
    return list;
  }, [
    lastValidAst,
    activeDiagram,
    selectedNodeIds,
    activeTool,
    isArrowTool,
    connectDraft?.sourceId,
    connectDraft?.hoverTargetId,
    pendingConnectSource,
    doc?.assets,
    dragPositions,
    resizeBoxes,
    updateNodeLayout,
    renameNode,
  ]);

  const edges: Edge[] = useMemo(() => {
    if (!lastValidAst || !activeDiagram) return [];
    // Compute parallel track index when multiple edges share the same source node
    const pairCounts = new Map<string, number>();
    const pairSeen = new Map<string, number>();
    for (const e of lastValidAst.edges) {
      const k = `${e.source}->${e.target}`;
      pairCounts.set(k, (pairCounts.get(k) ?? 0) + 1);
    }
    // Also spread outgoing fan-out edges slightly so parallel lines never collide
    const srcCounts = new Map<string, number>();
    const srcSeen = new Map<string, number>();
    for (const e of lastValidAst.edges) {
      srcCounts.set(e.source, (srcCounts.get(e.source) ?? 0) + 1);
    }

    return lastValidAst.edges.map((e) => {
      const isDashed = e.operator === '-->';
      const isCard =
        e.operator.includes('--') && (e.operator.includes('1') || e.operator.includes('*'));
      const label = isCard ? `${e.operator}${e.label ? ` ${e.label}` : ''}` : e.label;

      const pairKey = `${e.source}->${e.target}`;
      const pCount = pairCounts.get(pairKey) ?? 1;
      const pIdx = pairSeen.get(pairKey) ?? 0;
      pairSeen.set(pairKey, pIdx + 1);

      const sCount = srcCounts.get(e.source) ?? 1;
      const sIdx = srcSeen.get(e.source) ?? 0;
      srcSeen.set(e.source, sIdx + 1);

      const trackOffset =
        pCount > 1
          ? (pIdx - (pCount - 1) / 2) * PARALLEL_TRACK_GAP_PX
          : sCount > 1
            ? (sIdx - (sCount - 1) / 2) * (PARALLEL_TRACK_GAP_PX * 0.75)
            : 0;

      const edgeLayout = activeDiagram.layout.edges[e.id];
      const strokeColor = edgeLayout?.stroke ?? 'var(--border-strong)';

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'draftloomEdge',
        label,
        data: {
          routeStyle: edgeLayout?.route ?? 'orthogonal',
          trackOffset,
          labelText: label,
        },
        selected: selectedEdgeIds.includes(e.id),
        style: {
          stroke: strokeColor,
          strokeWidth: selectedEdgeIds.includes(e.id) ? 2.4 : 1.75,
          strokeDasharray: isDashed ? '6 4' : undefined,
        },
        markerEnd:
          e.operator === '--' || isCard
            ? undefined
            : { type: MarkerType.ArrowClosed, color: selectedEdgeIds.includes(e.id) ? 'var(--accent)' : strokeColor },
        markerStart:
          e.operator === '<->'
            ? { type: MarkerType.ArrowClosed, color: selectedEdgeIds.includes(e.id) ? 'var(--accent)' : strokeColor }
            : undefined,
      };
    });
  }, [lastValidAst, activeDiagram, selectedEdgeIds]);

  const handleConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target) return;
      addEdge(conn.source, conn.target, activeTool === 'line' ? '--' : undefined);
    },
    [addEdge, activeTool]
  );

  const handlePaneClick = useCallback(
    (event: React.MouseEvent) => {
      if (justFinishedDrawRef.current) {
        justFinishedDrawRef.current = false;
        return;
      }
      if (activeTool === 'select') {
        setSelection([], []);
        return;
      }
      if (activeTool === 'comment') {
        const pos = rf.screenToFlowPosition({ x: event.clientX, y: event.clientY });
        const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
        setDraftCommentPos({
          x: pos.x,
          y: pos.y,
          sx: Math.min(Math.max(12, event.clientX - rect.left), Math.max(12, rect.width - 260)),
          sy: Math.min(Math.max(12, event.clientY - rect.top), Math.max(12, rect.height - 140)),
        });
        setDraftCommentText('');
      }
    },
    [activeTool, rf, setSelection]
  );

  const getNodeBoxes = useCallback((): Array<{ id: string; box: RectBox }> => {
    if (!lastValidAst || !activeDiagram) return [];
    return lastValidAst.nodes
      .filter((n) => !activeDiagram.layout.nodes[n.id]?.hidden)
      .map((n) => {
        const l = activeDiagram.layout.nodes[n.id] ?? { x: 80, y: 80, width: 164, height: 68 };
        const d = dragPositions[n.id];
        const r = resizeBoxes[n.id];
        return {
          id: n.id,
          box: {
            x: r?.x ?? d?.x ?? l.x,
            y: r?.y ?? d?.y ?? l.y,
            width: r?.width ?? l.width,
            height: r?.height ?? l.height,
          },
        };
      });
  }, [lastValidAst, activeDiagram, dragPositions, resizeBoxes]);

  const hitTestNodeAt = useCallback(
    (x: number, y: number, pad = 14): { id: string; box: RectBox } | null => {
      const boxes = getNodeBoxes();
      for (let i = boxes.length - 1; i >= 0; i--) {
        if (boxContainsPoint(boxes[i].box, x, y, pad)) return boxes[i];
      }
      return null;
    },
    [getNodeBoxes]
  );

  // Excalidraw-style drag-to-draw, drag-to-connect arrows, and scene-coordinate freehand handlers
  const handleOverlayPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragDrawTool && activeTool !== 'draw' && !isArrowTool) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });

    if (isArrowTool) {
      const hit = hitTestNodeAt(flowPt.x, flowPt.y, 18);
      const startPt: [number, number] = [flowPt.x, flowPt.y];
      connectStartRef.current = { sourceId: hit?.id ?? null, startPt };
      setConnectDraft({
        sourceId: hit?.id ?? null,
        startPt,
        endPt: startPt,
        hoverTargetId: null,
      });
      return;
    }

    if (activeTool === 'draw') {
      drawingRef.current = true;
      setDraftPoints([[flowPt.x, flowPt.y, e.pressure || 0.5]]);
      return;
    }

    if (isDragDrawTool) {
      drawOriginRef.current = flowPt;
      const shape = shapeForTool(activeTool);
      setDrawShapeBox({ x: flowPt.x, y: flowPt.y, width: 0, height: 0, shape });
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });

    if (isArrowTool) {
      const hit = hitTestNodeAt(flowPt.x, flowPt.y, 18);
      if (connectStartRef.current) {
        e.preventDefault();
        e.stopPropagation();
        const srcId = connectStartRef.current.sourceId;
        const targetHit = hit && hit.id !== srcId ? hit : null;
        let startPt = connectStartRef.current.startPt;
        let endPt: [number, number] = [flowPt.x, flowPt.y];
        const srcBox = srcId ? getNodeBoxes().find((b) => b.id === srcId)?.box : undefined;
        if (srcBox && targetHit) {
          const faces = pickBestFaces(srcBox, targetHit.box);
          startPt = facePoint(srcBox, faces.sourceFace);
          endPt = facePoint(targetHit.box, faces.targetFace);
        } else if (srcBox) {
          const faces = pickBestFaces(srcBox, { x: flowPt.x, y: flowPt.y, width: 1, height: 1 });
          startPt = facePoint(srcBox, faces.sourceFace);
        }
        setConnectDraft({
          sourceId: srcId,
          startPt,
          endPt,
          hoverTargetId: targetHit?.id ?? null,
        });
      } else {
        setConnectDraft({
          sourceId: null,
          startPt: [flowPt.x, flowPt.y],
          endPt: [flowPt.x, flowPt.y],
          hoverTargetId: hit?.id ?? null,
        });
      }
      return;
    }

    if (!drawingRef.current && !drawOriginRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    if (drawingRef.current && activeTool === 'draw') {
      setDraftPoints((prev) => [...prev, [flowPt.x, flowPt.y, e.pressure || 0.5]]);
      return;
    }

    if (drawOriginRef.current && isDragDrawTool) {
      const box = computeDragToDrawBox(drawOriginRef.current, flowPt, {
        shiftKey: e.shiftKey,
        altKey: e.altKey,
      });
      setDrawShapeBox({ ...box, shape: shapeForTool(activeTool) });
    }
  };

  const handleOverlayPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isArrowTool && connectStartRef.current) {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      const { sourceId, startPt } = connectStartRef.current;
      connectStartRef.current = null;
      const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const targetHit = hitTestNodeAt(flowPt.x, flowPt.y, 18);
      const dist = Math.hypot(flowPt.x - startPt[0], flowPt.y - startPt[1]);

      if (sourceId && targetHit && targetHit.id !== sourceId) {
        addEdge(sourceId, targetHit.id, activeTool === 'line' ? '--' : '->');
        setPendingConnectSource(null);
        setConnectDraft(null);
        justFinishedDrawRef.current = true;
        window.setTimeout(() => {
          justFinishedDrawRef.current = false;
        }, 150);
        setTool('select');
      } else if (dist < 10 && targetHit) {
        // Click-then-click fallback still works smoothly
        if (!pendingConnectSource) {
          setPendingConnectSource(targetHit.id);
        } else if (pendingConnectSource !== targetHit.id) {
          addEdge(pendingConnectSource, targetHit.id, activeTool === 'line' ? '--' : '->');
          setPendingConnectSource(null);
          setTool('select');
        }
        setConnectDraft(null);
      } else {
        setConnectDraft(null);
      }
      return;
    }

    if (!drawingRef.current && !drawOriginRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (drawingRef.current) {
      drawingRef.current = false;
      if (draftPoints.length > 1) {
        addStroke({
          id: `str-${Date.now().toString(36)}`,
          points: draftPoints,
          color: '#0E6B5C',
          size: 4,
        });
      }
      setDraftPoints([]);
      justFinishedDrawRef.current = true;
      window.setTimeout(() => {
        justFinishedDrawRef.current = false;
      }, 150);
      return;
    }

    if (drawOriginRef.current && isDragDrawTool) {
      const origin = drawOriginRef.current;
      drawOriginRef.current = null;
      const end = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const shape = shapeForTool(activeTool);
      const box = computeDragToDrawBox(origin, end, {
        shiftKey: e.shiftKey,
        altKey: e.altKey,
      });
      const fallback = defaultNodeSize(shape);
      const isTinyClick = box.width < 12 && box.height < 12;
      const finalW = isTinyClick ? fallback.width : Math.max(40, Math.round(box.width));
      const finalH = isTinyClick ? fallback.height : Math.max(32, Math.round(box.height));
      const finalX = isTinyClick ? origin.x - finalW / 2 : box.x;
      const finalY = isTinyClick ? origin.y - finalH / 2 : box.y;
      const labelMap: Record<string, string> = {
        rectangle: 'Rectangle',
        ellipse: 'Ellipse',
        text: 'Note text',
        frame: 'Frame',
      };
      addNode({
        label: labelMap[shape] ?? 'Shape',
        shape,
        x: finalX,
        y: finalY,
        width: finalW,
        height: finalH,
      });
      setDrawShapeBox(null);
      justFinishedDrawRef.current = true;
      window.setTimeout(() => {
        justFinishedDrawRef.current = false;
      }, 150);
      setTool('select');
    }
  };

  const handleNodeDrag = useCallback(
    (evt: MouseEvent | TouchEvent, node: AnyNode) => {
      if (node.id.startsWith('grp__') || !lastValidAst || !activeDiagram) return;
      const disableSnap = !snapToGrid || evt.ctrlKey || evt.metaKey;
      if (disableSnap) {
        setAlignGuides([]);
        setDragPositions((prev) => ({
          ...prev,
          [node.id]: { x: node.position.x, y: node.position.y },
        }));
        return;
      }
      const movingRect: BoxRect = {
        id: node.id,
        x: node.position.x,
        y: node.position.y,
        width: node.width ?? activeDiagram.layout.nodes[node.id]?.width ?? 164,
        height: node.height ?? activeDiagram.layout.nodes[node.id]?.height ?? 68,
      };
      const others: BoxRect[] = lastValidAst.nodes
        .filter((n) => n.id !== node.id)
        .map((n) => {
          const l = activeDiagram.layout.nodes[n.id];
          return {
            id: n.id,
            x: l?.x ?? 0,
            y: l?.y ?? 0,
            width: l?.width ?? 164,
            height: l?.height ?? 68,
          };
        });
      const snapped = computeSnapAndGuides(movingRect, others, Math.max(0.25, zoomPct / 100));
      setAlignGuides(snapped.guides);
      setDragPositions((prev) => ({
        ...prev,
        [node.id]: { x: snapped.x, y: snapped.y },
      }));
    },
    [lastValidAst, activeDiagram, snapToGrid, zoomPct]
  );

  const handleNodeDragStop = useCallback(
    (_evt: MouseEvent | TouchEvent, node: AnyNode) => {
      if (node.id.startsWith('grp__')) return;
      const snapped = dragPositions[node.id];
      const finalX = Math.round(snapped?.x ?? node.position.x);
      const finalY = Math.round(snapped?.y ?? node.position.y);
      setAlignGuides([]);
      setDragPositions((prev) => {
        const next = { ...prev };
        delete next[node.id];
        return next;
      });
      updateNodeLayout(node.id, { x: finalX, y: finalY }, true);
    },
    [dragPositions, updateNodeLayout]
  );

  const handleCanvasPointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool !== 'select' || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (!target || !target.classList.contains('react-flow__pane')) return;
    const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    marqueeOriginRef.current = { x: flowPt.x, y: flowPt.y, additive: e.shiftKey };
    setMarqueeBox({ x: flowPt.x, y: flowPt.y, width: 0, height: 0 });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!marqueeOriginRef.current) return;
    const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const box = computeDragToDrawBox(marqueeOriginRef.current, flowPt);
    setMarqueeBox(box);
    if (box.width > 4 || box.height > 4) {
      const touched = getNodeBoxes()
        .filter((item) => boxesIntersect(box, item.box))
        .map((item) => item.id);
      const next = marqueeOriginRef.current.additive
        ? Array.from(new Set([...selectedNodeIds, ...touched]))
        : touched;
      setSelection(next, []);
    }
  };

  const handleCanvasPointerUp = () => {
    if (!marqueeOriginRef.current) return;
    const hadBox = marqueeBox && (marqueeBox.width > 4 || marqueeBox.height > 4);
    marqueeOriginRef.current = null;
    setMarqueeBox(null);
    if (hadBox) {
      justFinishedDrawRef.current = true;
      window.setTimeout(() => {
        justFinishedDrawRef.current = false;
      }, 120);
    }
  };

  const selectedNode =
    selectedNodeIds.length === 1 && lastValidAst
      ? lastValidAst.nodes.find((n) => n.id === selectedNodeIds[0])
      : undefined;
  const selectedLayout =
    selectedNode && activeDiagram ? activeDiagram.layout.nodes[selectedNode.id] : undefined;
  const selectedEdge =
    selectedEdgeIds.length === 1 && lastValidAst
      ? lastValidAst.edges.find((e) => e.id === selectedEdgeIds[0])
      : undefined;
  const selectedEdgeLayout =
    selectedEdge && activeDiagram ? activeDiagram.layout.edges[selectedEdge.id] : undefined;

  if (!doc || !activeDiagram) return null;

  return (
    <section className="h-full flex flex-col min-w-0" aria-label="Diagram canvas workspace">
      {/* Diagram Tabs Row */}
      <div
        className="px-2 py-1 border-b flex items-center gap-1 overflow-x-auto"
        style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
      >
        {doc.diagrams.map((d) => {
          const active = d.id === activeDiagram.id;
          return (
            <div
              key={d.id}
              className="flex items-center rounded border text-xs"
              style={{
                background: active ? 'var(--bg-surface)' : 'transparent',
                borderColor: active ? 'var(--accent)' : 'transparent',
              }}
            >
              <button
                type="button"
                className="px-2.5 py-1 font-medium whitespace-nowrap"
                aria-pressed={active}
                onClick={() => setActiveDiagramId(d.id)}
              >
                {d.name}
              </button>
              {doc.diagrams.length > 1 && (
                <button
                  type="button"
                  className="inline-flex items-center justify-center shrink-0 opacity-80 hover:opacity-100"
                  style={{ width: 24, height: 24, minWidth: 24, minHeight: 24 }}
                  aria-label={`Delete diagram ${d.name}`}
                  onClick={() => deleteDiagram(d.id)}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          className="dl-btn dl-btn-ghost text-xs h-7 px-2"
          onClick={() => setShowAddDiagram((v) => !v)}
        >
          <Plus size={12} aria-hidden="true" />
          New diagram
        </button>

        <div className="ml-auto flex items-center gap-1 shrink-0">
          <button
            type="button"
            className="dl-btn text-xs h-7 px-2"
            aria-pressed={showLayers}
            onClick={toggleLayers}
          >
            <Layers size={12} aria-hidden="true" />
            Layers
          </button>
          <button
            type="button"
            className="dl-btn text-xs h-7 px-2"
            aria-pressed={showCodePane}
            onClick={toggleCodePane}
          >
            DSL
          </button>
        </div>
      </div>

      {showAddDiagram && (
        <form
          className="px-3 py-2 border-b flex flex-wrap items-center gap-2"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          onSubmit={(e) => {
            e.preventDefault();
            addDiagram(newDiagramName.trim() || `${newDiagramKind} diagram`, newDiagramKind);
            setNewDiagramName('');
            setShowAddDiagram(false);
          }}
        >
          <label htmlFor="new-diag-name" className="sr-only">
            Diagram name
          </label>
          <input
            id="new-diag-name"
            className="dl-input text-xs py-1"
            placeholder="Diagram name"
            value={newDiagramName}
            onChange={(e) => setNewDiagramName(e.target.value)}
            autoFocus
          />
          <label htmlFor="new-diag-kind" className="sr-only">
            Diagram type
          </label>
          <select
            id="new-diag-kind"
            className="dl-input text-xs py-1"
            value={newDiagramKind}
            onChange={(e) => setNewDiagramKind(e.target.value as DiagramKind)}
          >
            <option value="flowchart">Flowchart</option>
            <option value="architecture">Cloud Architecture</option>
            <option value="sequence">Sequence</option>
            <option value="er">ER Schema</option>
            <option value="bpmn">BPMN / Swimlane</option>
          </select>
          <button type="submit" className="dl-btn dl-btn-primary text-xs h-7">
            Add
          </button>
          <button type="button" className="dl-btn text-xs h-7" onClick={() => setShowAddDiagram(false)}>
            Cancel
          </button>
        </form>
      )}

      {/* Main Canvas Row */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Vertical Left Toolbar */}
        <div
          className="w-11 shrink-0 border-r py-2 flex flex-col items-center gap-1 overflow-y-auto z-20"
          style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
          role="toolbar"
          aria-orientation="vertical"
          aria-label="Canvas tools"
        >
          {TOOLBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.tool ? activeTool === item.tool : false;
            return (
              <button
                key={item.id}
                type="button"
                className="w-8 h-8 rounded flex items-center justify-center border transition-colors"
                style={{
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-ink)' : 'var(--ink)',
                  borderColor: active ? 'var(--accent)' : 'transparent',
                }}
                title={`${item.label} (${item.shortcut})`}
                aria-label={`${item.label} (${item.shortcut})`}
                aria-pressed={item.tool ? active : undefined}
                onClick={() => {
                  if (item.modal) openModal(item.modal);
                  else if (item.tool) setTool(item.tool);
                }}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {/* React Flow Canvas + Freehand Layer */}
        <div
          className={`flex-1 min-w-0 relative overflow-auto ${
            activeTool === 'arrow' || activeTool === 'line' ? 'dl-connecting-mode' : ''
          }`}
          style={{
            background: 'var(--bg-canvas)',
            cursor:
              activeTool === 'rect' ||
              activeTool === 'ellipse' ||
              activeTool === 'text' ||
              activeTool === 'frame' ||
              activeTool === 'comment' ||
              activeTool === 'draw' ||
              isArrowTool
                ? 'crosshair'
                : 'default',
          }}
          tabIndex={-1}
          onPointerDownCapture={handleCanvasPointerDownCapture}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onKeyDown={(e) => {
            if (selectedNodeIds.length !== 1) return;
            const target = e.target as HTMLElement | null;
            if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
            const step = e.shiftKey ? 16 : 4;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              moveNodeByDelta(selectedNodeIds[0], -step, 0);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              moveNodeByDelta(selectedNodeIds[0], step, 0);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              moveNodeByDelta(selectedNodeIds[0], 0, -step);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              moveNodeByDelta(selectedNodeIds[0], 0, step);
            }
          }}
        >
          {pendingConnectSource && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded border text-xs font-medium"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--ink)',
              }}
              role="status"
            >
              Click a target node to connect from &ldquo;{pendingConnectSource}&rdquo; (Esc to cancel)
            </div>
          )}

          {activeTool === 'draw' && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded border text-xs flex items-center gap-2"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
              }}
              role="status"
            >
              <span>Freehand draw mode</span>
              <button
                type="button"
                className="dl-btn text-[11px] h-6 px-2"
                onClick={() => clearStrokes()}
              >
                <Eraser size={11} aria-hidden="true" />
                Clear strokes
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-primary text-[11px] h-6 px-2"
                onClick={() => setTool('select')}
              >
                Done
              </button>
            </div>
          )}

          {isDragDrawTool && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded border text-xs font-medium pointer-events-none"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
                color: 'var(--ink)',
              }}
              role="status"
            >
              Drag to draw {shapeForTool(activeTool)} (Shift: 1:1, Alt: from center, Esc: cancel)
            </div>
          )}

          {isArrowTool && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded border text-xs font-medium pointer-events-none"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
                color: 'var(--ink)',
              }}
              role="status"
            >
              {pendingConnectSource
                ? `Click target shape to connect from "${pendingConnectSource}" (Esc to cancel)`
                : `Drag from one shape to another to draw ${activeTool === 'line' ? 'line' : 'arrow'} (Esc to cancel)`}
            </div>
          )}

          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={allNodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            /* Excalidraw-style scrolling, panning, zooming, and marquee select */
            panOnScroll
            panOnScrollSpeed={0.9}
            zoomOnScroll={false}
            zoomOnPinch
            zoomOnDoubleClick={false}
            panOnDrag={[1, 2]}
            panActivationKeyCode="Space"
            selectionOnDrag={false}
            selectionMode={SelectionMode.Partial}
            minZoom={0.15}
            maxZoom={4}
            snapToGrid={false}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            onConnect={handleConnect}
            onPaneClick={handlePaneClick}
            onNodeClick={(evt, node) => {
              if (node.id.startsWith('grp__')) return;
              if (activeTool === 'arrow' || activeTool === 'line') {
                if (!pendingConnectSource) setPendingConnectSource(node.id);
                else if (pendingConnectSource !== node.id) {
                  addEdge(pendingConnectSource, node.id, activeTool === 'line' ? '--' : '->');
                  setPendingConnectSource(null);
                  setTool('select');
                }
                return;
              }
              if ((evt as React.MouseEvent).shiftKey) {
                const next = selectedNodeIds.includes(node.id)
                  ? selectedNodeIds.filter((id) => id !== node.id)
                  : [...selectedNodeIds, node.id];
                setSelection(next, []);
              } else {
                setSelection([node.id], []);
              }
            }}
            onEdgeClick={(_e, edge) => setSelection([], [edge.id])}
            onSelectionChange={({ nodes: selNodes, edges: selEdges }) => {
              const nIds = selNodes.filter((n) => !n.id.startsWith('grp__')).map((n) => n.id);
              const eIds = selEdges.map((e) => e.id);
              const cur = useEditorStore.getState();
              const sameNodes =
                nIds.length === cur.selectedNodeIds.length &&
                nIds.every((id) => cur.selectedNodeIds.includes(id));
              const sameEdges =
                eIds.length === cur.selectedEdgeIds.length &&
                eIds.every((id) => cur.selectedEdgeIds.includes(id));
              if (!sameNodes || !sameEdges) {
                if (nIds.length > 0 || eIds.length > 0) {
                  setSelection(nIds, eIds);
                }
              }
            }}
            onNodeDrag={handleNodeDrag}
            onNodeDragStop={handleNodeDragStop}
            onMoveEnd={(_e, vp) => setZoomPct(Math.round(vp.zoom * 100))}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={16} size={1} color="var(--border)" />
            <MiniMap
              zoomable
              pannable
              nodeColor="var(--accent)"
              maskColor="rgba(0,0,0,0.08)"
              style={{ width: 132, height: 84 }}
            />

            {/* Scene-coordinate portal: freehand strokes, alignment snap guides, and drag-to-draw ghost */}
            <ViewportPortal>
              <svg
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  overflow: 'visible',
                  pointerEvents: 'none',
                }}
                width={1}
                height={1}
                aria-hidden="true"
              >
                {/* Committed freehand strokes move & zoom 1:1 with shapes */}
                {activeDiagram.layout.strokes.map((s) => {
                  const path = getSvgPathFromStroke(
                    getStroke(
                      s.points.map(([x, y, p]) => [x, y, p ?? 0.5]),
                      { size: s.size, thinning: 0.45, smoothing: 0.5 }
                    )
                  );
                  return <path key={s.id} d={path} fill={s.color} opacity={0.92} />;
                })}

                {/* In-progress freehand stroke */}
                {draftPoints.length > 1 && (
                  <path
                    d={getSvgPathFromStroke(
                      getStroke(draftPoints, { size: 4, thinning: 0.45, smoothing: 0.5 })
                    )}
                    fill="#0E6B5C"
                    opacity={0.78}
                  />
                )}

                {/* Excalidraw-style smart alignment snap guide lines */}
                {alignGuides.map((g, idx) =>
                  g.orientation === 'vertical' ? (
                    <line
                      key={`vg-${idx}`}
                      x1={g.pos}
                      y1={g.start}
                      x2={g.pos}
                      y2={g.end}
                      stroke="#E04F5F"
                      strokeWidth={1.25 / Math.max(0.25, zoomPct / 100)}
                      strokeDasharray="4 4"
                    />
                  ) : (
                    <line
                      key={`hg-${idx}`}
                      x1={g.start}
                      y1={g.pos}
                      x2={g.end}
                      y2={g.pos}
                      stroke="#E04F5F"
                      strokeWidth={1.25 / Math.max(0.25, zoomPct / 100)}
                      strokeDasharray="4 4"
                    />
                  )
                )}

                {/* Live drag-over marquee selection box */}
                {marqueeBox && (marqueeBox.width > 2 || marqueeBox.height > 2) && (
                  <rect
                    x={marqueeBox.x}
                    y={marqueeBox.y}
                    width={marqueeBox.width}
                    height={marqueeBox.height}
                    fill="var(--accent)"
                    fillOpacity={0.12}
                    stroke="var(--accent)"
                    strokeWidth={1.4 / Math.max(0.25, zoomPct / 100)}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Live drag-to-connect arrow preview */}
                {connectDraft && connectStartRef.current && (
                  <g>
                    <defs>
                      <marker
                        id="dl-live-arrow"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto"
                      >
                        <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--accent)" />
                      </marker>
                    </defs>
                    <line
                      x1={connectDraft.startPt[0]}
                      y1={connectDraft.startPt[1]}
                      x2={connectDraft.endPt[0]}
                      y2={connectDraft.endPt[1]}
                      stroke="var(--accent)"
                      strokeWidth={2.2 / Math.max(0.25, zoomPct / 100)}
                      strokeDasharray={activeTool === 'line' ? '6 4' : undefined}
                      markerEnd={activeTool === 'line' ? undefined : 'url(#dl-live-arrow)'}
                    />
                    <circle
                      cx={connectDraft.startPt[0]}
                      cy={connectDraft.startPt[1]}
                      r={4 / Math.max(0.25, zoomPct / 100)}
                      fill="var(--accent)"
                    />
                  </g>
                )}

                {/* Excalidraw-style live drag-to-draw rubberband ghost */}
                {drawShapeBox && (drawShapeBox.width > 2 || drawShapeBox.height > 2) && (
                  <g>
                    {drawShapeBox.shape === 'ellipse' ? (
                      <ellipse
                        cx={drawShapeBox.x + drawShapeBox.width / 2}
                        cy={drawShapeBox.y + drawShapeBox.height / 2}
                        rx={drawShapeBox.width / 2}
                        ry={drawShapeBox.height / 2}
                        fill="var(--accent-soft)"
                        fillOpacity={0.55}
                        stroke="var(--accent)"
                        strokeWidth={1.8 / Math.max(0.25, zoomPct / 100)}
                        strokeDasharray="5 3"
                      />
                    ) : (
                      <rect
                        x={drawShapeBox.x}
                        y={drawShapeBox.y}
                        width={drawShapeBox.width}
                        height={drawShapeBox.height}
                        rx={drawShapeBox.shape === 'frame' ? 8 : 4}
                        fill="var(--accent-soft)"
                        fillOpacity={0.45}
                        stroke="var(--accent)"
                        strokeWidth={1.8 / Math.max(0.25, zoomPct / 100)}
                        strokeDasharray="5 3"
                      />
                    )}
                    <text
                      x={drawShapeBox.x + drawShapeBox.width / 2}
                      y={drawShapeBox.y + drawShapeBox.height + 16 / Math.max(0.25, zoomPct / 100)}
                      textAnchor="middle"
                      fill="var(--accent)"
                      fontFamily="Cascadia Code, ui-monospace, monospace"
                      fontSize={11 / Math.max(0.25, zoomPct / 100)}
                    >
                      {Math.round(drawShapeBox.width)} × {Math.round(drawShapeBox.height)}
                    </text>
                  </g>
                )}
              </svg>
            </ViewportPortal>
          </ReactFlow>

          {/* Transparent pointer-capture overlay for drag-to-draw, drag-to-connect arrows, and freehand */}
          <svg
            ref={svgOverlayRef}
            className="absolute inset-0 w-full h-full z-10"
            style={{
              pointerEvents: activeTool === 'draw' || isDragDrawTool || isArrowTool ? 'auto' : 'none',
              cursor: activeTool === 'draw' || isDragDrawTool || isArrowTool ? 'crosshair' : 'default',
            }}
            onPointerDown={handleOverlayPointerDown}
            onPointerMove={handleOverlayPointerMove}
            onPointerUp={handleOverlayPointerUp}
            aria-hidden="true"
          />

          {/* Inline Comment Popover (replaces window.prompt) */}
          {draftCommentPos && (
            <form
              className="absolute z-40 w-60 dl-card p-2.5 space-y-2"
              style={{
                left: draftCommentPos.sx,
                top: draftCommentPos.sy,
                boxShadow: 'var(--shadow-float)',
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (draftCommentText.trim()) {
                  addComment(draftCommentPos.x, draftCommentPos.y, draftCommentText.trim());
                }
                setDraftCommentPos(null);
                setTool('select');
              }}
            >
              <label htmlFor="canvas-inline-comment" className="block text-xs font-semibold">
                Pin comment
              </label>
              <textarea
                id="canvas-inline-comment"
                className="dl-input w-full text-xs resize-none"
                rows={2}
                placeholder="Write a note on this spot..."
                value={draftCommentText}
                onChange={(e) => setDraftCommentText(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDraftCommentPos(null);
                    setTool('select');
                  }
                }}
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  className="dl-btn text-xs h-7"
                  onClick={() => {
                    setDraftCommentPos(null);
                    setTool('select');
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="dl-btn dl-btn-primary text-xs h-7">
                  Pin
                </button>
              </div>
            </form>
          )}

          {/* Multi-Selection Properties Bar (2+ shapes selected via marquee drag) */}
          {selectedNodeIds.length > 1 && (
            <div
              className="absolute top-3 left-3 z-30 dl-card px-2.5 py-2 flex flex-wrap items-center gap-2 text-xs max-w-[calc(100%-24px)]"
              style={{ boxShadow: 'var(--shadow-float)' }}
              role="region"
              aria-label="Multiple shapes properties"
            >
              <span className="font-semibold">{selectedNodeIds.length} shapes selected</span>
              <span className="h-4 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />
              <button
                type="button"
                className="dl-btn text-xs h-7 px-2"
                onClick={() => updateSelectedNodesStyle({ fill: 'transparent' })}
              >
                Transparent
              </button>
              <button
                type="button"
                className="dl-btn text-xs h-7 px-2"
                onClick={() => updateSelectedNodesStyle({ fill: '#ffffff' })}
              >
                Solid fill
              </button>
              <input
                type="color"
                aria-label="Fill color for selected shapes"
                className="w-7 h-7 border rounded cursor-pointer p-0.5"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
                defaultValue="#ffffff"
                onChange={(e) => updateSelectedNodesStyle({ fill: e.target.value })}
              />
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Group selected"
                aria-label="Group selected nodes"
                onClick={groupSelected}
              >
                <Group size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Duplicate selected"
                aria-label="Duplicate selected nodes"
                onClick={duplicateSelected}
              >
                <Copy size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Lock or unlock selected"
                aria-label="Toggle lock selected nodes"
                onClick={toggleLockSelected}
              >
                <Lock size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Delete selected"
                aria-label="Delete selected nodes"
                style={{ color: 'var(--danger)' }}
                onClick={deleteSelected}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Selection Properties Floating Bar */}
          {selectedNode && selectedLayout && (
            <div
              className="absolute top-3 left-3 z-30 dl-card px-2.5 py-2 flex flex-wrap items-center gap-2 text-xs max-w-[calc(100%-24px)]"
              style={{ boxShadow: 'var(--shadow-float)' }}
              role="region"
              aria-label="Selected node properties"
            >
              <span className="font-semibold truncate max-w-32">{selectedNode.label}</span>
              <span className="h-4 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />
              <label className="sr-only" htmlFor="prop-line-style">
                Line style
              </label>
              <select
                id="prop-line-style"
                className="dl-select"
                value={selectedLayout.style?.lineStyle ?? 'solid'}
                onChange={(e) =>
                  updateNodeLayout(
                    selectedNode.id,
                    { style: { lineStyle: e.target.value as LineStyle } },
                    true
                  )
                }
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
              </select>
              <button
                type="button"
                className="dl-btn text-xs h-7 px-2"
                aria-pressed={selectedLayout.style?.fill === 'transparent'}
                style={{
                  background:
                    selectedLayout.style?.fill === 'transparent' ? 'var(--bg-active)' : undefined,
                  borderColor:
                    selectedLayout.style?.fill === 'transparent' ? 'var(--accent)' : undefined,
                  color:
                    selectedLayout.style?.fill === 'transparent' ? 'var(--accent)' : undefined,
                }}
                title="Toggle transparent or filled interior"
                onClick={() =>
                  updateNodeLayout(
                    selectedNode.id,
                    {
                      style: {
                        fill:
                          selectedLayout.style?.fill === 'transparent'
                            ? '#ffffff'
                            : 'transparent',
                      },
                    },
                    true
                  )
                }
              >
                {selectedLayout.style?.fill === 'transparent' ? 'Transparent' : 'Filled'}
              </button>
              <label className="sr-only" htmlFor="prop-fill">
                Fill color
              </label>
              <input
                id="prop-fill"
                type="color"
                className="w-7 h-7 border rounded cursor-pointer p-0.5"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
                title="Fill color"
                value={
                  selectedLayout.style?.fill && selectedLayout.style.fill !== 'transparent'
                    ? selectedLayout.style.fill
                    : '#ffffff'
                }
                onChange={(e) =>
                  updateNodeLayout(selectedNode.id, { style: { fill: e.target.value } }, true)
                }
              />
              <button
                type="button"
                className="dl-btn text-xs h-7 px-2"
                title="Rotate 15 degrees"
                onClick={() =>
                  updateNodeLayout(
                    selectedNode.id,
                    { rotation: ((selectedLayout.rotation ?? 0) + 15) % 360 },
                    true
                  )
                }
              >
                Rotate
              </button>
              <button
                type="button"
                className="dl-btn text-xs h-7 px-2"
                onClick={() =>
                  updateNodeLayout(
                    selectedNode.id,
                    {
                      style: {
                        textOrientation:
                          selectedLayout.style?.textOrientation === 'vertical'
                            ? 'horizontal'
                            : 'vertical',
                      },
                    },
                    true
                  )
                }
              >
                {selectedLayout.style?.textOrientation === 'vertical' ? 'Horizontal' : 'Vertical'}
              </button>
              <span className="h-4 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Duplicate selected"
                aria-label="Duplicate selected node"
                onClick={duplicateSelected}
              >
                <Copy size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Group selected"
                aria-label="Group selected nodes"
                onClick={groupSelected}
              >
                <Group size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title={selectedLayout.locked ? 'Unlock node' : 'Lock node'}
                aria-label={selectedLayout.locked ? 'Unlock node' : 'Lock node'}
                onClick={toggleLockSelected}
              >
                {selectedLayout.locked ? (
                  <Lock size={14} aria-hidden="true" />
                ) : (
                  <Unlock size={14} aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Delete selected"
                aria-label="Delete selected"
                style={{ color: 'var(--danger)' }}
                onClick={deleteSelected}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
              <select
                aria-label="Change node shape"
                className="dl-select"
                value={selectedNode.shape}
                onChange={(e) =>
                  updateNodeStyleAttr(selectedNode.id, { shape: e.target.value })
                }
              >
                <option value="rectangle">Rectangle</option>
                <option value="rounded">Rounded</option>
                <option value="ellipse">Ellipse</option>
                <option value="diamond">Diamond</option>
                <option value="triangle">Triangle</option>
                <option value="parallelogram">Parallelogram</option>
                <option value="hexagon">Hexagon</option>
                <option value="cylinder">Database</option>
                <option value="cloud">Cloud</option>
                <option value="document">Document</option>
                <option value="queue">Queue</option>
                <option value="actor">Actor</option>
                <option value="sticky">Sticky note</option>
                <option value="icon">Icon</option>
              </select>
            </div>
          )}

          {/* Selected Edge Properties Floating Bar */}
          {selectedEdge && (
            <div
              className="absolute top-3 left-3 z-30 dl-card px-2.5 py-2 flex flex-wrap items-center gap-2 text-xs"
              style={{ boxShadow: 'var(--shadow-float)' }}
              role="region"
              aria-label="Selected connector properties"
            >
              <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {selectedEdge.source} {selectedEdge.operator} {selectedEdge.target}
              </span>
              <label className="sr-only" htmlFor="edge-label-input">
                Connector label
              </label>
              <input
                id="edge-label-input"
                className="dl-input text-xs py-1 w-36"
                placeholder="Label..."
                value={selectedEdge.label ?? ''}
                onChange={(e) => renameEdge(selectedEdge.id, e.target.value, selectedEdge.operator)}
              />
              <label className="sr-only" htmlFor="edge-op-select">
                Connector style
              </label>
              <select
                id="edge-op-select"
                className="dl-select font-mono"
                value={selectedEdge.operator}
                onChange={(e) =>
                  renameEdge(
                    selectedEdge.id,
                    selectedEdge.label ?? '',
                    e.target.value as typeof selectedEdge.operator
                  )
                }
              >
                <option value="->">-&gt; Solid arrow</option>
                <option value="-->">--&gt; Dashed arrow</option>
                <option value="--">-- Line</option>
                <option value="<->">&lt;-&gt; Both arrows</option>
                <option value="1--1">1--1 One to one</option>
                <option value="1--*">1--* One to many</option>
                <option value="*--*">*--* Many to many</option>
              </select>
              <label className="sr-only" htmlFor="edge-route-select">
                Connector routing
              </label>
              <select
                id="edge-route-select"
                className="dl-select"
                value={selectedEdgeLayout?.route ?? 'orthogonal'}
                onChange={(e) =>
                  updateEdgeLayout(selectedEdge.id, { route: e.target.value as RouteStyle })
                }
              >
                <option value="orthogonal">Elbow (rounded)</option>
                <option value="straight">Straight</option>
                <option value="smooth">Arc curve</option>
              </select>
              <button
                type="button"
                className="dl-btn dl-btn-ghost dl-btn-icon-sm"
                title="Delete connector"
                aria-label="Delete connector"
                style={{ color: 'var(--danger)' }}
                onClick={deleteSelected}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Bottom Zoom & Help Bar */}
          <div
            className="absolute bottom-3 left-3 z-20 dl-card px-1.5 py-1 flex items-center gap-1 text-xs"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Zoom out"
              onClick={() => void rf.zoomOut()}
            >
              <ZoomOut size={14} aria-hidden="true" />
            </button>
            <span className="font-mono w-11 text-center text-xs">{zoomPct}%</span>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Zoom in"
              onClick={() => void rf.zoomIn()}
            >
              <ZoomIn size={14} aria-hidden="true" />
            </button>
            <span className="h-4 w-px mx-0.5" style={{ background: 'var(--border)' }} aria-hidden="true" />
            <button
              type="button"
              className="dl-btn dl-btn-ghost h-7 px-2 text-xs"
              aria-label="Zoom to fit"
              onClick={() => void rf.fitView({ padding: 0.2 })}
            >
              <Maximize2 size={13} aria-hidden="true" />
              Fit
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost h-7 px-2 text-xs"
              style={{
                background: snapToGrid ? 'var(--bg-active)' : undefined,
                color: snapToGrid ? 'var(--accent)' : undefined,
              }}
              aria-pressed={snapToGrid}
              onClick={() => setSnapToGrid((v) => !v)}
            >
              Snap
            </button>
            <span className="h-4 w-px mx-0.5" style={{ background: 'var(--border)' }} aria-hidden="true" />
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Open keyboard shortcuts"
              onClick={() => openModal('help')}
            >
              <HelpCircle size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Search workspace"
              onClick={() => openModal('command')}
            >
              <Search size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Layers Sidebar */}
        {showLayers && lastValidAst && (
          <aside
            className="w-56 shrink-0 border-l p-2.5 overflow-y-auto space-y-1.5"
            style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
            aria-label="Canvas layers"
          >
            <div className="text-xs font-semibold mb-1">Layers</div>
            {lastValidAst.nodes.map((node) => {
              const b = activeDiagram.layout.nodes[node.id];
              const hidden = Boolean(b?.hidden);
              return (
                <div
                  key={node.id}
                  className="dl-card px-2 py-1.5 flex items-center justify-between gap-1 text-xs"
                >
                  <button
                    type="button"
                    className="truncate flex-1 text-left"
                    onClick={() => setSelection([node.id], [])}
                  >
                    {node.label}
                  </button>
                  <button
                    type="button"
                    className="dl-btn dl-btn-ghost w-6 h-6 p-0 text-[10px]"
                    title="Bring to front"
                    onClick={() => bringToFront(node.id)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="dl-btn dl-btn-ghost w-6 h-6 p-0 text-[10px]"
                    title="Send to back"
                    onClick={() => sendToBack(node.id)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="dl-btn dl-btn-ghost w-6 h-6 p-0"
                    aria-label={hidden ? `Show ${node.label}` : `Hide ${node.label}`}
                    onClick={() => updateNodeLayout(node.id, { hidden: !hidden }, true)}
                  >
                    {hidden ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
                  </button>
                </div>
              );
            })}
          </aside>
        )}
      </div>
    </section>
  );
}

export function DiagramCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
