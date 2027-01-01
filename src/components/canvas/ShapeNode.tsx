import { useEffect, useRef, useState } from 'react';
import { Handle, NodeResizer, Position, type Node, type NodeProps } from '@xyflow/react';
import { getIconById } from '../../core/icons/catalog';
import type { EntityField, NodeStyle, ShapeKind } from '../../core/model/types';

export interface ShapeNodeData extends Record<string, unknown> {
  label: string;
  shape: ShapeKind;
  icon?: string;
  isEntity?: boolean;
  fields?: EntityField[];
  rotation?: number;
  locked?: boolean;
  style?: NodeStyle;
  imageUrl?: string;
  isSequenceActor?: boolean;
  lifelineHeight?: number;
  connectHighlight?: boolean;
  onResize?: (id: string, rect: { x: number; y: number; width: number; height: number }) => void;
  onResizeEnd?: (id: string, rect: { x: number; y: number; width: number; height: number }) => void;
  onRename?: (id: string, label: string) => void;
}

export type DraftloomFlowNode = Node<ShapeNodeData, 'draftloomShape'>;

function strokeDash(lineStyle?: string): string | undefined {
  if (lineStyle === 'dashed') return '7 4';
  if (lineStyle === 'dotted') return '2 4';
  return undefined;
}

export function ShapeNode({ id, data, selected, width, height }: NodeProps<DraftloomFlowNode>) {
  const [editing, setEditing] = useState(false);
  const [draftLabel, setDraftLabel] = useState(data.label);
  const [shiftHeld, setShiftHeld] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftLabel(data.label);
  }, [data.label]);

  useEffect(() => {
    if (!selected) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [selected]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftLabel.trim();
    if (trimmed !== data.label) {
      data.onRename?.(id, trimmed);
    }
  };

  const w = width ?? 164;
  const h = height ?? 68;
  const isTransparent = data.style?.fill === 'transparent';
  const fill = isTransparent
    ? 'transparent'
    : (data.style?.fill ??
      (data.shape === 'sticky' ? '#FCF4CE' : data.shape === 'frame' ? 'transparent' : 'var(--bg-surface)'));
  const stroke = data.connectHighlight
    ? 'var(--accent)'
    : (data.style?.stroke ?? (selected ? 'var(--accent)' : data.shape === 'sticky' ? '#B59B3B' : 'var(--border-strong)'));
  const strokeWidth = data.connectHighlight ? 2.6 : (data.style?.strokeWidth ?? (selected ? 2.2 : 1.5));
  const textColor =
    data.style?.textColor ?? (data.shape === 'sticky' ? '#1B201E' : 'var(--ink)');
  const vertical = data.style?.textOrientation === 'vertical';
  const dash = strokeDash(data.style?.lineStyle ?? (data.shape === 'frame' ? 'dashed' : undefined));
  const rotation = data.rotation ? `rotate(${data.rotation}deg)` : undefined;

  const iconDef = getIconById(data.icon);

  const labelEl = editing ? (
    <input
      ref={inputRef}
      value={draftLabel}
      aria-label={`Edit label for ${data.label}`}
      className="nodrag nopan px-1.5 py-0.5 text-center text-[13px] font-medium rounded border max-w-[90%]"
      style={{
        background: 'var(--bg-surface)',
        color: 'var(--ink)',
        borderColor: 'var(--accent)',
        outline: 'none',
      }}
      onChange={(e) => setDraftLabel(e.target.value)}
      onBlur={commitRename}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commitRename();
        if (e.key === 'Escape') {
          setDraftLabel(data.label);
          setEditing(false);
        }
      }}
    />
  ) : data.label ? (
    <div
      className="px-2 text-center font-medium leading-snug break-words select-none"
      style={{
        color: textColor,
        fontSize: data.style?.fontSize ?? 13,
        writingMode: vertical ? 'vertical-rl' : undefined,
        textOrientation: vertical ? 'mixed' : undefined,
        maxHeight: vertical ? h - 16 : undefined,
      }}
    >
      {data.label}
    </div>
  ) : null;

  // All 4 ports act as loose connection endpoints so dragging from any side connects cleanly
  const handles = (
    <>
      <Handle type="source" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="source" position={Position.Left} id="left" />
    </>
  );

  const handleResize = (_evt: unknown, params: { x: number; y: number; width: number; height: number }) => {
    data.onResize?.(id, {
      x: Math.round(params.x),
      y: Math.round(params.y),
      width: Math.round(params.width),
      height: Math.round(params.height),
    });
  };

  const handleResizeEnd = (_evt: unknown, params: { x: number; y: number; width: number; height: number }) => {
    data.onResizeEnd?.(id, {
      x: Math.round(params.x),
      y: Math.round(params.y),
      width: Math.round(params.width),
      height: Math.round(params.height),
    });
  };

  return (
    <div
      className={`dl-flow-node relative w-full h-full flex items-center justify-center ${
        selected ? 'dl-flow-node-selected' : ''
      } ${data.connectHighlight ? 'rounded-lg ring-2 ring-[var(--accent)] ring-offset-2' : ''}`}
      style={{ transform: rotation }}
      role="group"
      aria-label={
        data.label
          ? `${data.isEntity ? 'Entity' : data.shape} ${data.label}`
          : `${data.isEntity ? 'Entity' : data.shape} shape`
      }
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!data.locked) setEditing(true);
      }}
    >
      <NodeResizer
        isVisible={Boolean(selected && !data.locked && !editing)}
        minWidth={48}
        minHeight={36}
        keepAspectRatio={shiftHeld}
        color="var(--accent)"
        handleStyle={{
          width: 9,
          height: 9,
          borderRadius: 2,
          background: 'var(--bg-surface)',
          border: '2px solid var(--accent)',
        }}
        lineStyle={{ borderColor: 'var(--accent)', borderWidth: 1.5 }}
        onResize={handleResize}
        onResizeEnd={handleResizeEnd}
      />

      {handles}

      {/* ER Entity Box */}
      {data.isEntity ? (
        <div className="relative w-full h-full flex flex-col rounded-md">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={1.5}
              y={1.5}
              width={Math.max(1, w - 3)}
              height={Math.max(1, h - 3)}
              rx={6}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
            />
            <line x1={1.5} y1={28} x2={Math.max(2, w - 1.5)} y2={28} stroke={stroke} strokeWidth={1.6} />
          </svg>
          <div
            className="relative z-10 px-2.5 py-1.5 font-semibold text-xs truncate"
            style={{ color: 'var(--ink)' }}
          >
            {editing ? labelEl : data.label}
          </div>
          <div className="relative z-10 p-1.5 space-y-1 flex-1 overflow-hidden">
            {(data.fields ?? []).map((f) => (
              <div
                key={f.name}
                className="flex items-center justify-between gap-2 text-[11px] font-mono"
              >
                <span className="truncate" style={{ color: textColor }}>
                  {f.name}
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>{f.type}</span>
                {f.constraints.length > 0 && (
                  <span className="font-bold text-[10px]" style={{ color: 'var(--accent)' }}>
                    {f.constraints.join(',').toUpperCase()}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : data.icon || data.shape === 'icon' ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center p-1.5 gap-1">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={1.5}
              y={1.5}
              width={Math.max(1, w - 3)}
              height={Math.max(1, h - 3)}
              rx={8}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
              strokeDasharray={dash}
            />
          </svg>
          {iconDef ? (
            <svg
              width={Math.min(w, h) * 0.5}
              height={Math.min(w, h) * 0.5}
              viewBox="0 0 32 32"
              className="relative z-10"
              style={{ color: data.style?.stroke ?? iconDef.accent }}
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: iconDef.svgBody }}
            />
          ) : (
            <div
              className="relative z-10 w-8 h-8 rounded border"
              style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}
            />
          )}
          <div className="relative z-10 text-[11px] font-medium text-center leading-tight line-clamp-2 w-full">
            {editing ? labelEl : <span style={{ color: textColor }}>{data.label}</span>}
          </div>
        </div>
      ) : data.shape === 'image' && data.imageUrl ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={1.5}
              y={1.5}
              width={Math.max(1, w - 3)}
              height={Math.max(1, h - 3)}
              rx={4}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
            />
          </svg>
          <img
            src={data.imageUrl}
            alt={data.label}
            className="relative z-10 w-full h-full object-contain p-1"
          />
        </div>
      ) : data.shape === 'frame' ? (
        <div className="relative w-full h-full">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={1.5}
              y={1.5}
              width={Math.max(1, w - 3)}
              height={Math.max(1, h - 3)}
              rx={8}
              fill="var(--bg-chrome)"
              fillOpacity={0.55}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
              strokeDasharray="6 5"
            />
          </svg>
          <div
            className="relative z-10 px-2.5 py-1 text-[11px] font-semibold"
            style={{ color: 'var(--ink-muted)' }}
          >
            {editing ? labelEl : data.label}
          </div>
        </div>
      ) : data.shape === 'sticky' ? (
        <div className="relative w-full h-full flex items-center justify-center p-2">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={1.5}
              y={1.5}
              width={Math.max(1, w - 3)}
              height={Math.max(1, h - 3)}
              rx={3}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
            />
          </svg>
          <div className="relative z-10 w-full flex justify-center">{labelEl}</div>
        </div>
      ) : data.shape === 'text' ? (
        <div className="w-full h-full flex items-center justify-center">{labelEl}</div>
      ) : data.shape === 'rounded' || data.shape === 'rectangle' ? (
        <div className="relative w-full h-full flex items-center justify-center">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            <rect
              x={2}
              y={2}
              width={Math.max(1, w - 4)}
              height={Math.max(1, h - 4)}
              rx={data.shape === 'rounded' ? 12 : 3}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(1.8, strokeWidth)}
              strokeDasharray={dash}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="relative z-10 w-full flex justify-center">{labelEl}</div>
        </div>
      ) : (
        <div className="relative w-full h-full flex items-center justify-center">
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="absolute inset-0 pointer-events-none"
            style={{ overflow: 'visible', filter: 'url(#dl-chalk-stroke)' }}
            aria-hidden="true"
          >
            {data.shape === 'ellipse' && (
              <ellipse
                cx={w / 2}
                cy={h / 2}
                rx={w / 2 - 2}
                ry={h / 2 - 2}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'diamond' && (
              <polygon
                points={`${w / 2},2 ${w - 2},${h / 2} ${w / 2},${h - 2} 2,${h / 2}`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'triangle' && (
              <polygon
                points={`${w / 2},2 ${w - 2},${h - 2} 2,${h - 2}`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'parallelogram' && (
              <polygon
                points={`${Math.min(22, w * 0.16)},2 ${w - 2},2 ${w - Math.min(22, w * 0.16)},${h - 2} 2,${h - 2}`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'hexagon' && (
              <polygon
                points={`${Math.min(24, w * 0.18)},2 ${w - Math.min(24, w * 0.18)},2 ${w - 2},${h / 2} ${w - Math.min(24, w * 0.18)},${h - 2} ${Math.min(24, w * 0.18)},${h - 2} 2,${h / 2}`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'cylinder' && (
              <>
                <path
                  d={`M 2 14 L 2 ${h - 14} A ${w / 2 - 2} 12 0 0 0 ${w - 2} ${h - 14} L ${w - 2} 14`}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
                <ellipse
                  cx={w / 2}
                  cy={14}
                  rx={w / 2 - 2}
                  ry={12}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
              </>
            )}
            {data.shape === 'cloud' && (
              <path
                d={`M ${w * 0.24} ${h * 0.78} C ${w * 0.04} ${h * 0.78} ${w * 0.02} ${h * 0.44} ${w * 0.2} ${h * 0.38} C ${w * 0.24} ${h * 0.1} ${w * 0.56} ${h * 0.08} ${w * 0.64} ${h * 0.26} C ${w * 0.82} ${h * 0.18} ${w * 0.96} ${h * 0.36} ${w * 0.88} ${h * 0.52} C ${w * 0.98} ${h * 0.66} ${w * 0.9} ${h * 0.78} ${w * 0.76} ${h * 0.78} Z`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
              />
            )}
            {data.shape === 'document' && (
              <path
                d={`M 2 2 L ${w - 2} 2 L ${w - 2} ${h - 14} Q ${w * 0.75} ${h - 24} ${w / 2} ${h - 10} T 2 ${h - 10} Z`}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            )}
            {data.shape === 'queue' && (
              <>
                <rect
                  x={2}
                  y={2}
                  width={w - 4}
                  height={h - 4}
                  rx={6}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
                <line x1={w * 0.24} y1={2} x2={w * 0.24} y2={h - 2} stroke={stroke} strokeWidth={1} opacity={0.45} />
                <line x1={w * 0.76} y1={2} x2={w * 0.76} y2={h - 2} stroke={stroke} strokeWidth={1} opacity={0.45} />
              </>
            )}
            {data.shape === 'actor' && (
              <>
                <circle cx={w / 2} cy={18} r={11} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
                <line x1={w / 2} y1={29} x2={w / 2} y2={58} stroke={stroke} strokeWidth={strokeWidth} />
                <line x1={w / 2 - 18} y1={40} x2={w / 2 + 18} y2={40} stroke={stroke} strokeWidth={strokeWidth} />
                <line x1={w / 2} y1={58} x2={w / 2 - 16} y2={76} stroke={stroke} strokeWidth={strokeWidth} />
                <line x1={w / 2} y1={58} x2={w / 2 + 16} y2={76} stroke={stroke} strokeWidth={strokeWidth} />
              </>
            )}
          </svg>
          <div className="relative z-10 w-full flex justify-center" style={{ marginTop: data.shape === 'actor' ? 66 : data.shape === 'triangle' ? 22 : 0 }}>
            {labelEl}
          </div>
          {data.isSequenceActor && data.lifelineHeight && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: '50%',
                top: h,
                height: data.lifelineHeight,
                borderLeft: '1.5px dashed var(--border-strong)',
              }}
            />
          )}
        </div>
      )}

      {data.locked && (
        <span
          className="absolute -top-2 -right-2 px-1.5 py-0 text-[9px] font-mono rounded border"
          style={{
            background: 'var(--bg-chrome)',
            borderColor: 'var(--border)',
            color: 'var(--ink-muted)',
          }}
        >
          LOCK
        </span>
      )}
    </div>
  );
}
