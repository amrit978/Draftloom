import { useState } from 'react';
import {
  ArrowRight,
  Copy,
  Eraser,
  Group,
  Lock,
  Minus,
  MoreHorizontal,
  Pen,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  DiagramEdge,
  DiagramNode,
  EdgeLayout,
  FreeLine,
  LineStyle,
  NodeLayout,
  RouteStyle,
  ShapeKind,
} from '../../core/model/types';

const SHAPE_GRID: Array<{ shape: ShapeKind; label: string; icon: string }> = [
  { shape: 'rectangle', label: 'Rectangle', icon: '<rect x="3" y="5" width="18" height="14" rx="1"/>' },
  { shape: 'rounded', label: 'Rounded', icon: '<rect x="3" y="5" width="18" height="14" rx="5"/>' },
  { shape: 'ellipse', label: 'Ellipse', icon: '<ellipse cx="12" cy="12" rx="9" ry="7"/>' },
  { shape: 'diamond', label: 'Diamond', icon: '<polygon points="12,3 21,12 12,21 3,12"/>' },
  { shape: 'triangle', label: 'Triangle', icon: '<polygon points="12,4 21,20 3,20"/>' },
  { shape: 'parallelogram', label: 'Parallelogram', icon: '<polygon points="6,5 21,5 18,19 3,19"/>' },
  { shape: 'hexagon', label: 'Hexagon', icon: '<polygon points="7,4 17,4 21,12 17,20 7,20 3,12"/>' },
  { shape: 'cylinder', label: 'Cylinder', icon: '<ellipse cx="12" cy="7" rx="8" ry="3"/><path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7"/>' },
  { shape: 'cloud', label: 'Cloud', icon: '<path d="M6 18h12a4 4 0 0 0 0-8 5 5 0 0 0-9.6-1.5A3.5 3.5 0 0 0 6 18z"/>' },
  { shape: 'document', label: 'Document', icon: '<path d="M4 4h16v13q-4-3-8 1t-8-1z"/>' },
  { shape: 'queue', label: 'Queue', icon: '<rect x="3" y="6" width="18" height="12" rx="2"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="18"/>' },
  { shape: 'actor', label: 'Actor', icon: '<circle cx="12" cy="6" r="3"/><path d="M12 9v6M7 11h10M12 15l-4 5M12 15l4 5"/>' },
];

const PEN_SIZES = [
  { id: 'S', size: 2.5, dot: 5 },
  { id: 'M', size: 5, dot: 9 },
  { id: 'L', size: 9, dot: 13 },
];

interface FloatingCanvasToolbarProps {
  activeTool: string;
  selectedNode?: DiagramNode;
  selectedLayout?: NodeLayout;
  selectedNodeCount: number;
  selectedEdge?: DiagramEdge;
  selectedEdgeLayout?: EdgeLayout;
  selectedFreeLine?: FreeLine;
  drawMode: 'pen' | 'eraser';
  drawColor: string;
  drawSize: number;
  onSetDrawMode: (m: 'pen' | 'eraser') => void;
  onSetDrawColor: (c: string) => void;
  onSetDrawSize: (s: number) => void;
  onClearStrokes: () => void;
  onDoneDraw: () => void;
  onUpdateNodeLayout: (id: string, patch: Partial<NodeLayout>, recordUndo?: boolean) => void;
  onUpdateNodeShape: (id: string, shape: ShapeKind) => void;
  onUpdateSelectedStyle: (patch: Partial<NonNullable<NodeLayout['style']>>) => void;
  onDuplicate: () => void;
  onGroup: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
  onRenameEdge: (edgeId: string, label: string, operator?: DiagramEdge['operator']) => void;
  onUpdateEdgeLayout: (edgeId: string, patch: Partial<EdgeLayout>) => void;
  onUpdateFreeLine: (id: string, patch: Partial<FreeLine>, recordUndo?: boolean) => void;
  onDeleteFreeLine: (id: string) => void;
}

export function FloatingCanvasToolbar({
  activeTool,
  selectedNode,
  selectedLayout,
  selectedNodeCount,
  selectedEdge,
  selectedEdgeLayout,
  selectedFreeLine,
  drawMode,
  drawColor,
  drawSize,
  onSetDrawMode,
  onSetDrawColor,
  onSetDrawSize,
  onClearStrokes,
  onDoneDraw,
  onUpdateNodeLayout,
  onUpdateNodeShape,
  onUpdateSelectedStyle,
  onDuplicate,
  onGroup,
  onToggleLock,
  onDelete,
  onRenameEdge,
  onUpdateEdgeLayout,
  onUpdateFreeLine,
  onDeleteFreeLine,
}: FloatingCanvasToolbarProps) {
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // 1. Draw / Eraser Dock (matches video t=120.5s)
  if (activeTool === 'draw') {
    return (
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 dl-card px-2 py-1.5 flex items-center gap-1.5 text-xs"
        style={{ boxShadow: 'var(--shadow-float)' }}
        role="toolbar"
        aria-label="Drawing tools"
      >
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          style={{
            background: drawMode === 'pen' ? 'var(--bg-active)' : undefined,
            color: drawMode === 'pen' ? 'var(--accent)' : undefined,
          }}
          aria-pressed={drawMode === 'pen'}
          aria-label="Pen"
          title="Pen"
          onClick={() => onSetDrawMode('pen')}
        >
          <Pen size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          style={{
            background: drawMode === 'eraser' ? 'var(--bg-active)' : undefined,
            color: drawMode === 'eraser' ? 'var(--accent)' : undefined,
          }}
          aria-pressed={drawMode === 'eraser'}
          aria-label="Eraser"
          title="Eraser (drag over strokes to erase)"
          onClick={() => onSetDrawMode('eraser')}
        >
          <Eraser size={14} aria-hidden="true" />
        </button>
        <span className="h-4 w-px mx-0.5" style={{ background: 'var(--border)' }} aria-hidden="true" />
        <input
          type="color"
          aria-label="Pen color"
          className="w-6 h-6 border rounded cursor-pointer p-0.5"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
          value={drawColor}
          onChange={(e) => {
            onSetDrawColor(e.target.value);
            onSetDrawMode('pen');
          }}
        />
        <span className="h-4 w-px mx-0.5" style={{ background: 'var(--border)' }} aria-hidden="true" />
        {PEN_SIZES.map((p) => (
          <button
            key={p.id}
            type="button"
            className="dl-btn dl-btn-ghost dl-btn-icon-sm"
            style={{
              background: drawSize === p.size ? 'var(--bg-active)' : undefined,
            }}
            aria-label={`Stroke size ${p.id}`}
            aria-pressed={drawSize === p.size}
            onClick={() => {
              onSetDrawSize(p.size);
              onSetDrawMode('pen');
            }}
          >
            <span
              className="rounded-full block"
              style={{
                width: p.dot,
                height: p.dot,
                background: drawSize === p.size ? 'var(--accent)' : 'var(--ink)',
              }}
              aria-hidden="true"
            />
          </button>
        ))}
        <span className="h-4 w-px mx-0.5" style={{ background: 'var(--border)' }} aria-hidden="true" />
        <button type="button" className="dl-btn text-xs h-7 px-2" onClick={onClearStrokes}>
          Clear
        </button>
        <button type="button" className="dl-btn dl-btn-primary text-xs h-7 px-2.5" onClick={onDoneDraw}>
          Done
        </button>
      </div>
    );
  }

  // 2. Standalone Free Line / Arrow Toolbar (matches video t=108.5s)
  if (selectedFreeLine) {
    return (
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 dl-card px-2 py-1.5 flex items-center gap-1.5 text-xs"
        style={{ boxShadow: 'var(--shadow-float)' }}
        role="region"
        aria-label="Selected line properties"
      >
        <input
          type="color"
          aria-label="Line color"
          className="w-6 h-6 border rounded cursor-pointer p-0.5"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
          value={selectedFreeLine.color ?? '#4c5551'}
          onChange={(e) => onUpdateFreeLine(selectedFreeLine.id, { color: e.target.value }, true)}
        />
        <select
          aria-label="Line routing"
          className="dl-select h-7"
          value={selectedFreeLine.route ?? (selectedFreeLine.kind === 'arrow' ? 'orthogonal' : 'straight')}
          onChange={(e) =>
            onUpdateFreeLine(selectedFreeLine.id, { route: e.target.value as RouteStyle }, true)
          }
        >
          <option value="orthogonal">Elbow (bend)</option>
          <option value="smooth">Arc (curve)</option>
          <option value="straight">Straight</option>
        </select>
        <select
          aria-label="Line style"
          className="dl-select h-7"
          value={selectedFreeLine.lineStyle ?? 'solid'}
          onChange={(e) =>
            onUpdateFreeLine(selectedFreeLine.id, { lineStyle: e.target.value as LineStyle }, true)
          }
        >
          <option value="solid">Solid</option>
          <option value="dashed">Dashed</option>
          <option value="dotted">Dotted</option>
        </select>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          style={{
            background: selectedFreeLine.kind === 'arrow' ? 'var(--bg-active)' : undefined,
            color: selectedFreeLine.kind === 'arrow' ? 'var(--accent)' : undefined,
          }}
          aria-label="Toggle arrowhead"
          title={selectedFreeLine.kind === 'arrow' ? 'Change to plain line' : 'Change to arrow'}
          onClick={() =>
            onUpdateFreeLine(
              selectedFreeLine.id,
              { kind: selectedFreeLine.kind === 'arrow' ? 'line' : 'arrow' },
              true
            )
          }
        >
          {selectedFreeLine.kind === 'arrow' ? (
            <ArrowRight size={14} aria-hidden="true" />
          ) : (
            <Minus size={14} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          aria-label="Delete line"
          style={{ color: 'var(--danger)' }}
          onClick={() => onDeleteFreeLine(selectedFreeLine.id)}
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    );
  }

  // 3. Connected Arrow / Edge Toolbar (matches video t=36.1s & t=96.4s)
  if (selectedEdge) {
    return (
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 dl-card px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-xs max-w-[calc(100%-24px)]"
        style={{ boxShadow: 'var(--shadow-float)' }}
        role="region"
        aria-label="Selected connector properties"
      >
        <select
          id="edge-route-select"
          aria-label="Connector routing"
          className="dl-select h-7"
          value={selectedEdgeLayout?.route ?? 'orthogonal'}
          onChange={(e) =>
            onUpdateEdgeLayout(selectedEdge.id, { route: e.target.value as RouteStyle })
          }
        >
          <option value="orthogonal">Elbow</option>
          <option value="straight">Straight</option>
          <option value="smooth">Arc</option>
        </select>
        <select
          id="edge-op-select"
          aria-label="Connector style"
          className="dl-select font-mono h-7"
          value={selectedEdge.operator}
          onChange={(e) =>
            onRenameEdge(
              selectedEdge.id,
              selectedEdge.label ?? '',
              e.target.value as DiagramEdge['operator']
            )
          }
        >
          <option value="->">-&gt; Solid</option>
          <option value="-->">--&gt; Dashed</option>
          <option value="--">-- Line</option>
          <option value="<->">&lt;-&gt; Both</option>
          <option value="1--1">1--1</option>
          <option value="1--*">1--*</option>
          <option value="*--*">*--*</option>
        </select>
        <input
          id="edge-label-input"
          aria-label="Connector label"
          className="dl-input text-xs py-1 w-28"
          placeholder="Label..."
          value={selectedEdge.label ?? ''}
          onChange={(e) => onRenameEdge(selectedEdge.id, e.target.value, selectedEdge.operator)}
        />
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          title="Delete connector"
          aria-label="Delete connector"
          style={{ color: 'var(--danger)' }}
          onClick={onDelete}
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    );
  }

  // 4. Multi-Selection Toolbar (matches video t=48.2s)
  if (selectedNodeCount > 1) {
    return (
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 dl-card px-2.5 py-1.5 flex items-center gap-1.5 text-xs"
        style={{ boxShadow: 'var(--shadow-float)' }}
        role="region"
        aria-label="Multiple shapes properties"
      >
        <span className="font-semibold px-1">{selectedNodeCount} shapes selected</span>
        <span className="h-4 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />
        <button
          type="button"
          className="dl-btn text-xs h-7 px-2"
          onClick={() => onUpdateSelectedStyle({ fill: 'transparent' })}
        >
          Transparent
        </button>
        <button
          type="button"
          className="dl-btn text-xs h-7 px-2"
          onClick={() => onUpdateSelectedStyle({ fill: '#ffffff' })}
        >
          Solid fill
        </button>
        <input
          type="color"
          aria-label="Fill color for selected shapes"
          className="w-6 h-6 border rounded cursor-pointer p-0.5"
          style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
          defaultValue="#ffffff"
          onChange={(e) => onUpdateSelectedStyle({ fill: e.target.value })}
        />
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          title="Group selected"
          aria-label="Group selected nodes"
          onClick={onGroup}
        >
          <Group size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          title="Duplicate selected"
          aria-label="Duplicate selected nodes"
          onClick={onDuplicate}
        >
          <Copy size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          title="Lock or unlock selected"
          aria-label="Toggle lock selected nodes"
          onClick={onToggleLock}
        >
          <Lock size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          title="Delete selected"
          aria-label="Delete selected nodes"
          style={{ color: 'var(--danger)' }}
          onClick={onDelete}
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    );
  }

  // 5. Single Shape Toolbar with Visual Shape-Picker Icon Grid (matches video t=60.3s, t=72.3s, t=84.4s)
  if (!selectedNode || !selectedLayout) return null;

  const isTransparent = selectedLayout.style?.fill === 'transparent';

  return (
    <div
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 dl-card px-2 py-1.5 flex items-center gap-1.5 text-xs"
      style={{ boxShadow: 'var(--shadow-float)' }}
      role="region"
      aria-label="Selected node properties"
    >
      {/* Visual Shape-Picker Grid Popover */}
      <div className="relative">
        <button
          type="button"
          className="dl-btn dl-btn-ghost h-7 px-2 gap-1"
          aria-expanded={shapeMenuOpen}
          aria-label="Change shape"
          title="Switch shape (keeps arrows attached)"
          onClick={() => {
            setShapeMenuOpen((v) => !v);
            setMoreOpen(false);
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            aria-hidden="true"
            dangerouslySetInnerHTML={{
              __html:
                SHAPE_GRID.find((s) => s.shape === selectedNode.shape)?.icon ??
                SHAPE_GRID[0].icon,
            }}
          />
          <span className="sr-only">{selectedNode.shape}</span>
        </button>

        {shapeMenuOpen && (
          <div
            className="absolute bottom-10 left-0 z-40 dl-card p-2 grid grid-cols-4 gap-1 w-48"
            style={{ boxShadow: 'var(--shadow-float)' }}
            role="menu"
            aria-label="Shape picker"
          >
            {SHAPE_GRID.map((item) => {
              const active = selectedNode.shape === item.shape;
              return (
                <button
                  key={item.shape}
                  type="button"
                  role="menuitem"
                  title={item.label}
                  aria-label={item.label}
                  className="dl-btn dl-btn-ghost h-9 w-full p-0"
                  style={{
                    background: active ? 'var(--accent)' : undefined,
                    color: active ? 'var(--accent-ink)' : 'var(--ink)',
                  }}
                  onClick={() => {
                    onUpdateNodeShape(selectedNode.id, item.shape);
                    setShapeMenuOpen(false);
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: item.icon }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <span className="h-4 w-px" style={{ background: 'var(--border)' }} aria-hidden="true" />

      {/* Transparent / Filled Toggle + Color */}
      <button
        type="button"
        className="dl-btn text-xs h-7 px-2"
        aria-pressed={isTransparent}
        style={{
          background: isTransparent ? 'var(--bg-active)' : undefined,
          borderColor: isTransparent ? 'var(--accent)' : undefined,
          color: isTransparent ? 'var(--accent)' : undefined,
        }}
        title="Toggle transparent or filled interior"
        onClick={() =>
          onUpdateNodeLayout(
            selectedNode.id,
            { style: { fill: isTransparent ? '#ffffff' : 'transparent' } },
            true
          )
        }
      >
        {isTransparent ? 'Transparent' : 'Filled'}
      </button>
      <input
        id="prop-fill"
        type="color"
        aria-label="Fill color"
        className="w-6 h-6 border rounded cursor-pointer p-0.5"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-surface)' }}
        value={
          selectedLayout.style?.fill && selectedLayout.style.fill !== 'transparent'
            ? selectedLayout.style.fill
            : '#ffffff'
        }
        onChange={(e) =>
          onUpdateNodeLayout(selectedNode.id, { style: { fill: e.target.value } }, true)
        }
      />

      <select
        id="prop-line-style"
        aria-label="Line style"
        className="dl-select h-7"
        value={selectedLayout.style?.lineStyle ?? 'solid'}
        onChange={(e) =>
          onUpdateNodeLayout(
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

      <div className="relative">
        <button
          type="button"
          className="dl-btn dl-btn-ghost dl-btn-icon-sm"
          aria-expanded={moreOpen}
          aria-label="More shape actions"
          title="More actions"
          onClick={() => {
            setMoreOpen((v) => !v);
            setShapeMenuOpen(false);
          }}
        >
          <MoreHorizontal size={15} aria-hidden="true" />
        </button>
        {moreOpen && (
          <div
            className="absolute bottom-10 right-0 z-40 w-44 dl-card p-1 space-y-0.5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            role="menu"
          >
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              onClick={() => {
                onUpdateNodeLayout(
                  selectedNode.id,
                  { rotation: ((selectedLayout.rotation ?? 0) + 15) % 360 },
                  true
                );
                setMoreOpen(false);
              }}
            >
              Rotate 15 deg
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              onClick={() => {
                onUpdateNodeLayout(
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
                );
                setMoreOpen(false);
              }}
            >
              {selectedLayout.style?.textOrientation === 'vertical'
                ? 'Horizontal text'
                : 'Vertical text'}
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              onClick={() => {
                onDuplicate();
                setMoreOpen(false);
              }}
            >
              <Copy size={13} aria-hidden="true" /> Duplicate
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              onClick={() => {
                onGroup();
                setMoreOpen(false);
              }}
            >
              <Group size={13} aria-hidden="true" /> Group
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              onClick={() => {
                onToggleLock();
                setMoreOpen(false);
              }}
            >
              {selectedLayout.locked ? (
                <Unlock size={13} aria-hidden="true" />
              ) : (
                <Lock size={13} aria-hidden="true" />
              )}{' '}
              {selectedLayout.locked ? 'Unlock' : 'Lock'}
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full dl-btn dl-btn-ghost justify-start text-xs"
              style={{ color: 'var(--danger)' }}
              onClick={() => {
                onDelete();
                setMoreOpen(false);
              }}
            >
              <Trash2 size={13} aria-hidden="true" /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
