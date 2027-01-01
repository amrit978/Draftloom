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
  Eye,
  EyeOff,
  Frame,
  HelpCircle,
  Layers,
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
  Type,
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
  ELBOW_CORNER_RADIUS,
  PARALLEL_TRACK_GAP_PX,
  boxContainsPoint,
  boxesIntersect,
  buildElbowPoints,
  buildRoundedPolylinePath,
  facePoint,
  pickBestFaces,
  polylineMidpoint,
  type RectBox,
} from '../core/render/roundedPath';
import type { DiagramKind, NodeLayout, ShapeKind } from '../core/model/types';
import { getSvgPathFromStroke } from '../core/render/svgRenderer';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore, type CanvasTool } from '../store/useEditorStore';
import { DraftloomEdge } from './canvas/DraftloomEdge';
import { FloatingCanvasToolbar } from './canvas/FloatingCanvasToolbar';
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
    selectedFreeLineId,
    pendingConnectSource,
    setActiveDiagramId,
    addDiagram,
    deleteDiagram,
    setTool,
    setSelection,
    setSelectedFreeLineId,
    setPendingConnectSource,
    addNode,
    renameNode,
    renameEdge,
    reconnectEdge,
    updateNodeLayout,
    updateSelectedNodesStyle,
    updateNodeStyleAttr,
    updateEdgeLayout,
    addEdge,
    addStroke,
    deleteStroke,
    clearStrokes,
    addFreeLine,
    updateFreeLine,
    deleteFreeLine,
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
  const [drawMode, setDrawMode] = useState<'pen' | 'eraser'>('pen');
  const [drawColor, setDrawColor] = useState('#0E6B5C');
  const [drawSize, setDrawSize] = useState(4);
  const draggingFreeLineEndRef = useRef<{ id: string; end: 1 | 2 | 'bend' } | null>(null);
  const reconnectingEdgeRef = useRef<{ edgeId: string; end: 'source' | 'target' } | null>(null);
  const [reconnectPreview, setReconnectPreview] = useState<{
    edgeId: string;
    end: 'source' | 'target';
    pt: [number, number];
    hoverNodeId: string | null;
  } | null>(null);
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
      if (drawMode === 'eraser') {
        const activeDg = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];
        const hit = activeDg?.layout.strokes.find((s) =>
          s.points.some(([px, py]) => Math.hypot(px - flowPt.x, py - flowPt.y) < 18)
        );
        if (hit) deleteStroke(hit.id);
      } else {
        setDraftPoints([[flowPt.x, flowPt.y, e.pressure || 0.5]]);
      }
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
      if (drawMode === 'eraser') {
        const activeDg = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];
        const hit = activeDg?.layout.strokes.find((s) =>
          s.points.some(([px, py]) => Math.hypot(px - flowPt.x, py - flowPt.y) < 18)
        );
        if (hit) deleteStroke(hit.id);
      } else {
        setDraftPoints((prev) => [...prev, [flowPt.x, flowPt.y, e.pressure || 0.5]]);
      }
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
      } else if (dist >= 12) {
        // Standalone free line or auto-bending arrow anywhere on empty canvas (no object needed!)
        addFreeLine({
          id: `fl-${Date.now().toString(36)}`,
          x1: Math.round(startPt[0]),
          y1: Math.round(startPt[1]),
          x2: Math.round(flowPt.x),
          y2: Math.round(flowPt.y),
          kind: activeTool === 'line' ? 'line' : 'arrow',
          route: activeTool === 'arrow' ? 'orthogonal' : 'straight',
          bendOffset: 0,
          color: '#4c5551',
          strokeWidth: 1.8,
          lineStyle: 'solid',
        });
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
      if (drawMode === 'pen' && draftPoints.length > 1) {
        addStroke({
          id: `str-${Date.now().toString(36)}`,
          points: draftPoints,
          color: drawColor,
          size: drawSize,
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
      addNode({
        label: shape === 'text' ? 'Text' : '',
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
    if (!target) return;
    // Allow marquee selection from empty canvas, group background, or edge SVG overlay
    // (only skip when clicking a node, resize handle, port, button, input, or toolbar)
    if (
      target.closest(
        '.dl-flow-node, .react-flow__handle, .react-flow__resize-control, .react-flow__minimap, button, input, select, textarea, [role="toolbar"], [role="region"]'
      )
    ) {
      return;
    }
    const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    marqueeOriginRef.current = { x: flowPt.x, y: flowPt.y, additive: e.shiftKey };
    setMarqueeBox({ x: flowPt.x, y: flowPt.y, width: 0, height: 0 });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingFreeLineEndRef.current) {
      const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const { id, end } = draggingFreeLineEndRef.current;
      if (end === 'bend') {
        const line = (activeDiagram?.layout.freeLines ?? []).find((l) => l.id === id);
        if (line) {
          const route = line.route ?? (line.kind === 'arrow' ? 'orthogonal' : 'straight');
          const dx = line.x2 - line.x1;
          const dy = line.y2 - line.y1;
          const mx = (line.x1 + line.x2) / 2;
          const my = (line.y1 + line.y2) / 2;
          if (route === 'orthogonal') {
            const bendOffset =
              Math.abs(dx) >= Math.abs(dy) ? Math.round(flowPt.x - mx) : Math.round(flowPt.y - my);
            updateFreeLine(id, { bendOffset }, false);
          } else {
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const bendOffset = Math.round(((flowPt.x - mx) * nx + (flowPt.y - my) * ny) * 2);
            updateFreeLine(id, { route: 'smooth', bendOffset }, false);
          }
        }
      } else {
        updateFreeLine(
          id,
          end === 1
            ? { x1: Math.round(flowPt.x), y1: Math.round(flowPt.y) }
            : { x2: Math.round(flowPt.x), y2: Math.round(flowPt.y) },
          false
        );
      }
      return;
    }
    if (reconnectingEdgeRef.current) {
      const flowPt = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const hit = hitTestNodeAt(flowPt.x, flowPt.y, 18);
      setReconnectPreview({
        edgeId: reconnectingEdgeRef.current.edgeId,
        end: reconnectingEdgeRef.current.end,
        pt: [flowPt.x, flowPt.y],
        hoverNodeId: hit?.id ?? null,
      });
      return;
    }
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
    if (draggingFreeLineEndRef.current) {
      draggingFreeLineEndRef.current = null;
      return;
    }
    if (reconnectingEdgeRef.current) {
      const { edgeId, end } = reconnectingEdgeRef.current;
      reconnectingEdgeRef.current = null;
      if (reconnectPreview?.hoverNodeId) {
        reconnectEdge(edgeId, end, reconnectPreview.hoverNodeId);
      }
      setReconnectPreview(null);
      return;
    }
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

  const selectedFreeLine = (activeDiagram?.layout.freeLines ?? []).find(
    (l) => l.id === selectedFreeLineId
  );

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
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded border text-xs font-medium pointer-events-none"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--accent)',
                color: 'var(--ink)',
              }}
              role="status"
            >
              {drawMode === 'eraser'
                ? 'Eraser mode: drag across freehand strokes to remove'
                : 'Freehand draw mode (use bottom dock for Pen / Eraser / size)'}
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
            {/* Shared SVG chalk-roughness filter for all shapes, edges, free lines & strokes */}
            <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
              <defs>
                <filter id="dl-chalk-stroke" x="-15%" y="-15%" width="130%" height="130%">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.065 0.085"
                    numOctaves="3"
                    seed="11"
                    result="chalkNoise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="chalkNoise"
                    scale="3"
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="rough"
                  />
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.9"
                    numOctaves="2"
                    seed="4"
                    result="grain"
                  />
                  <feColorMatrix
                    in="grain"
                    type="matrix"
                    values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.24 0.82"
                    result="grainAlpha"
                  />
                  <feComposite in="rough" in2="grainAlpha" operator="in" />
                </filter>
              </defs>
            </svg>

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
                  return (
                    <path
                      key={s.id}
                      d={path}
                      fill={s.color}
                      opacity={0.92}
                      style={{ filter: 'url(#dl-chalk-stroke)' }}
                    />
                  );
                })}

                {/* Standalone free arrows & lines (auto-bending elbow/arc/straight + draggable endpoints & bend handle!) */}
                {(activeDiagram.layout.freeLines ?? []).map((line) => {
                  const isSel = line.id === selectedFreeLineId;
                  const strokeCol = isSel ? 'var(--accent)' : (line.color ?? 'var(--border-strong)');
                  const dash =
                    line.lineStyle === 'dashed'
                      ? '6 4'
                      : line.lineStyle === 'dotted'
                        ? '2 4'
                        : undefined;
                  const route = line.route ?? (line.kind === 'arrow' ? 'orthogonal' : 'straight');
                  const bend = line.bendOffset ?? 0;

                  let d = '';
                  let handlePt: [number, number] = [
                    (line.x1 + line.x2) / 2,
                    (line.y1 + line.y2) / 2,
                  ];
                  if (route === 'orthogonal') {
                    const faces = pickBestFaces(
                      { x: line.x1, y: line.y1, width: 1, height: 1 },
                      { x: line.x2, y: line.y2, width: 1, height: 1 }
                    );
                    const pts = buildElbowPoints(
                      line.x1,
                      line.y1,
                      line.x2,
                      line.y2,
                      faces.sourceFace,
                      faces.targetFace,
                      bend
                    );
                    d = buildRoundedPolylinePath(pts, ELBOW_CORNER_RADIUS);
                    handlePt = polylineMidpoint(pts);
                  } else if (route === 'smooth') {
                    const mx = (line.x1 + line.x2) / 2;
                    const my = (line.y1 + line.y2) / 2;
                    const dx = line.x2 - line.x1;
                    const dy = line.y2 - line.y1;
                    const len = Math.hypot(dx, dy) || 1;
                    const effBend = bend !== 0 ? bend : Math.min(48, len * 0.18);
                    const cx = mx - (dy / len) * effBend;
                    const cy = my + (dx / len) * effBend;
                    d = `M ${line.x1} ${line.y1} Q ${cx} ${cy} ${line.x2} ${line.y2}`;
                    handlePt = [
                      0.25 * line.x1 + 0.5 * cx + 0.25 * line.x2,
                      0.25 * line.y1 + 0.5 * cy + 0.25 * line.y2,
                    ];
                  } else {
                    d = `M ${line.x1} ${line.y1} L ${line.x2} ${line.y2}`;
                  }

                  const markerId = `dl-fl-arrow-${line.id}`;
                  return (
                    <g key={line.id} style={{ pointerEvents: 'all' }}>
                      {line.kind === 'arrow' && (
                        <defs>
                          <marker
                            id={markerId}
                            viewBox="0 0 10 10"
                            refX="9"
                            refY="5"
                            markerWidth="7"
                            markerHeight="7"
                            orient="auto"
                          >
                            <path d="M 0 1 L 9 5 L 0 9 z" fill={strokeCol} />
                          </marker>
                        </defs>
                      )}
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedFreeLineId(line.id);
                        }}
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth={isSel ? 2.6 : Math.max(2, line.strokeWidth ?? 2)}
                        strokeDasharray={dash}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        markerEnd={line.kind === 'arrow' ? `url(#${markerId})` : undefined}
                        style={{ pointerEvents: 'none', filter: 'url(#dl-chalk-stroke)' }}
                      />
                      {isSel && (
                        <>
                          {/* Start endpoint dot */}
                          <circle
                            cx={line.x1}
                            cy={line.y1}
                            r={6}
                            fill="var(--bg-surface)"
                            stroke="var(--accent)"
                            strokeWidth={2}
                            style={{ cursor: 'grab' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              draggingFreeLineEndRef.current = { id: line.id, end: 1 };
                            }}
                          />
                          {/* Flexible center bend handle (drag to slide elbow or curve!) */}
                          <circle
                            cx={handlePt[0]}
                            cy={handlePt[1]}
                            r={5.5}
                            fill="var(--accent)"
                            stroke="var(--bg-surface)"
                            strokeWidth={1.8}
                            style={{ cursor: 'move' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              draggingFreeLineEndRef.current = { id: line.id, end: 'bend' };
                            }}
                          >
                            <title>Drag to bend or curve arrow</title>
                          </circle>
                          {/* End endpoint dot */}
                          <circle
                            cx={line.x2}
                            cy={line.y2}
                            r={6}
                            fill="var(--bg-surface)"
                            stroke="var(--accent)"
                            strokeWidth={2}
                            style={{ cursor: 'grab' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              draggingFreeLineEndRef.current = { id: line.id, end: 2 };
                            }}
                          />
                        </>
                      )}
                    </g>
                  );
                })}

                {/* Draggable blue endpoint dots on selected connected edge (re-attach to another shape!) */}
                {selectedEdge && (() => {
                  const sBox = getNodeBoxes().find((b) => b.id === selectedEdge.source)?.box;
                  const tBox = getNodeBoxes().find((b) => b.id === selectedEdge.target)?.box;
                  if (!sBox || !tBox) return null;
                  const faces = pickBestFaces(sBox, tBox);
                  const sp =
                    reconnectPreview?.edgeId === selectedEdge.id && reconnectPreview.end === 'source'
                      ? reconnectPreview.pt
                      : facePoint(sBox, faces.sourceFace);
                  const tp =
                    reconnectPreview?.edgeId === selectedEdge.id && reconnectPreview.end === 'target'
                      ? reconnectPreview.pt
                      : facePoint(tBox, faces.targetFace);
                  return (
                    <g style={{ pointerEvents: 'all' }}>
                      {reconnectPreview?.edgeId === selectedEdge.id && (
                        <line
                          x1={sp[0]}
                          y1={sp[1]}
                          x2={tp[0]}
                          y2={tp[1]}
                          stroke="var(--accent)"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          style={{ pointerEvents: 'none' }}
                        />
                      )}
                      <circle
                        cx={sp[0]}
                        cy={sp[1]}
                        r={6}
                        fill="var(--accent)"
                        stroke="var(--bg-surface)"
                        strokeWidth={2}
                        style={{ cursor: 'grab' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          reconnectingEdgeRef.current = { edgeId: selectedEdge.id, end: 'source' };
                        }}
                      />
                      <circle
                        cx={tp[0]}
                        cy={tp[1]}
                        r={6}
                        fill="var(--accent)"
                        stroke="var(--bg-surface)"
                        strokeWidth={2}
                        style={{ cursor: 'grab' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          reconnectingEdgeRef.current = { edgeId: selectedEdge.id, end: 'target' };
                        }}
                      />
                    </g>
                  );
                })()}

                {/* Quick-add '+' button below a single selected shape (matches video t=72.3s & t=84.4s!) */}
                {selectedNode && selectedLayout && activeTool === 'select' && (
                  <g
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const newId = addNode({
                        label: '',
                        shape: selectedNode.shape === 'icon' ? 'rounded' : selectedNode.shape,
                        x: selectedLayout.x,
                        y: selectedLayout.y + selectedLayout.height + 64,
                        width: selectedLayout.width,
                        height: selectedLayout.height,
                      });
                      if (newId) addEdge(selectedNode.id, newId, '->');
                    }}
                  >
                    <circle
                      cx={selectedLayout.x + selectedLayout.width / 2}
                      cy={selectedLayout.y + selectedLayout.height + 24}
                      r={11}
                      fill="var(--bg-surface)"
                      stroke="var(--border-strong)"
                      strokeWidth={1.3}
                    />
                    <text
                      x={selectedLayout.x + selectedLayout.width / 2}
                      y={selectedLayout.y + selectedLayout.height + 28.5}
                      textAnchor="middle"
                      fill="var(--ink-muted)"
                      fontSize={16}
                      fontWeight={500}
                    >
                      +
                    </text>
                  </g>
                )}

                {/* In-progress freehand stroke */}
                {draftPoints.length > 1 && (
                  <path
                    d={getSvgPathFromStroke(
                      getStroke(draftPoints, { size: drawSize, thinning: 0.45, smoothing: 0.5 })
                    )}
                    fill={drawColor}
                    opacity={0.78}
                    style={{ filter: 'url(#dl-chalk-stroke)' }}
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

                {/* Live auto-bending arrow/line preview while drawing */}
                {connectDraft && connectStartRef.current && (() => {
                  const [sx, sy] = connectDraft.startPt;
                  const [tx, ty] = connectDraft.endPt;
                  let previewD = `M ${sx} ${sy} L ${tx} ${ty}`;
                  if (activeTool === 'arrow') {
                    const faces = pickBestFaces(
                      { x: sx, y: sy, width: 1, height: 1 },
                      { x: tx, y: ty, width: 1, height: 1 }
                    );
                    const pts = buildElbowPoints(sx, sy, tx, ty, faces.sourceFace, faces.targetFace, 0);
                    previewD = buildRoundedPolylinePath(pts, ELBOW_CORNER_RADIUS);
                  }
                  return (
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
                      <path
                        d={previewD}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth={2.4 / Math.max(0.25, zoomPct / 100)}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={activeTool === 'line' ? '6 4' : undefined}
                        markerEnd={activeTool === 'line' ? undefined : 'url(#dl-live-arrow)'}
                        style={{ filter: 'url(#dl-chalk-stroke)' }}
                      />
                      <circle
                        cx={sx}
                        cy={sy}
                        r={4 / Math.max(0.25, zoomPct / 100)}
                        fill="var(--accent)"
                      />
                    </g>
                  );
                })()}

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

          {/* Sleek bottom-center contextual toolbar (shapes, multi-select, arrows, free lines, draw pen/eraser!) */}
          <FloatingCanvasToolbar
            activeTool={activeTool}
            selectedNode={selectedNode}
            selectedLayout={selectedLayout}
            selectedNodeCount={selectedNodeIds.length}
            selectedEdge={selectedEdge}
            selectedEdgeLayout={selectedEdgeLayout}
            selectedFreeLine={selectedFreeLine}
            drawMode={drawMode}
            drawColor={drawColor}
            drawSize={drawSize}
            onSetDrawMode={setDrawMode}
            onSetDrawColor={setDrawColor}
            onSetDrawSize={setDrawSize}
            onClearStrokes={() => clearStrokes()}
            onDoneDraw={() => setTool('select')}
            onUpdateNodeLayout={updateNodeLayout}
            onUpdateNodeShape={(id, shape) => updateNodeStyleAttr(id, { shape })}
            onUpdateSelectedStyle={updateSelectedNodesStyle}
            onDuplicate={duplicateSelected}
            onGroup={groupSelected}
            onToggleLock={toggleLockSelected}
            onDelete={deleteSelected}
            onRenameEdge={renameEdge}
            onUpdateEdgeLayout={updateEdgeLayout}
            onUpdateFreeLine={updateFreeLine}
            onDeleteFreeLine={deleteFreeLine}
          />

          {/* Compact Top-Right Zoom Pill (matches video t=0.0s) */}
          <div
            className="absolute top-3 right-3 z-20 dl-card px-1.5 py-1 flex items-center gap-0.5 text-xs"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Zoom out"
              onClick={() => void rf.zoomOut()}
            >
              <ZoomOut size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost h-6 px-1.5 font-mono text-xs"
              aria-label="Zoom to fit"
              title="Click to zoom to fit"
              onClick={() => void rf.fitView({ padding: 0.2 })}
            >
              {zoomPct}%
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Zoom in"
              onClick={() => void rf.zoomIn()}
            >
              <ZoomIn size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost dl-btn-icon-sm"
              aria-label="Fit view"
              title="Zoom to fit"
              onClick={() => void rf.fitView({ padding: 0.2 })}
            >
              <Maximize2 size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="dl-btn dl-btn-ghost h-6 px-1.5 text-[11px]"
              style={{
                background: snapToGrid ? 'var(--bg-active)' : undefined,
                color: snapToGrid ? 'var(--accent)' : undefined,
              }}
              aria-pressed={snapToGrid}
              onClick={() => setSnapToGrid((v) => !v)}
            >
              Snap
            </button>
          </div>

          {/* Compact Bottom-Left Help & Search Buttons */}
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1">
            <button
              type="button"
              className="dl-card dl-btn dl-btn-icon-sm"
              style={{ boxShadow: 'var(--shadow-float)' }}
              aria-label="Open keyboard shortcuts"
              onClick={() => openModal('help')}
            >
              <HelpCircle size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="dl-card dl-btn dl-btn-icon-sm"
              style={{ boxShadow: 'var(--shadow-float)' }}
              aria-label="Search workspace"
              onClick={() => openModal('command')}
            >
              <Search size={13} aria-hidden="true" />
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
