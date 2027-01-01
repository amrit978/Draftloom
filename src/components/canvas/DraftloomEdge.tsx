import { BaseEdge, EdgeLabelRenderer, Position, type Edge, type EdgeProps } from '@xyflow/react';
import type { RouteStyle } from '../../core/model/types';
import {
  ELBOW_CORNER_RADIUS,
  buildElbowPoints,
  buildRoundedPolylinePath,
  polylineMidpoint,
  type FaceSide,
} from '../../core/render/roundedPath';

export interface DraftloomEdgeData extends Record<string, unknown> {
  routeStyle?: RouteStyle;
  trackOffset?: number;
  labelText?: string;
}

export type DraftloomFlowEdge = Edge<DraftloomEdgeData, 'draftloomEdge'>;

function posToFace(pos: Position): FaceSide {
  switch (pos) {
    case Position.Top:
      return 'top';
    case Position.Bottom:
      return 'bottom';
    case Position.Left:
      return 'left';
    default:
      return 'right';
  }
}

export function DraftloomEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerStart,
  markerEnd,
  label,
  data,
  selected,
}: EdgeProps<DraftloomFlowEdge>) {
  const routeStyle = data?.routeStyle ?? 'orthogonal';
  const trackOffset = data?.trackOffset ?? 0;

  let path = '';
  let labelX = (sourceX + targetX) / 2;
  let labelY = (sourceY + targetY) / 2;

  if (routeStyle === 'straight') {
    path = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  } else if (routeStyle === 'smooth') {
    const mx = (sourceX + targetX) / 2;
    const my = (sourceY + targetY) / 2;
    const dx = targetX - sourceX;
    const dy = targetY - sourceY;
    const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(48, Math.max(18, len * 0.14)) + trackOffset * 0.6;
    const cx = mx - (dy / len) * bend;
    const cy = my + (dx / len) * bend;
    path = `M ${sourceX} ${sourceY} Q ${cx} ${cy} ${targetX} ${targetY}`;
    labelX = 0.25 * sourceX + 0.5 * cx + 0.25 * targetX;
    labelY = 0.25 * sourceY + 0.5 * cy + 0.25 * targetY;
  } else {
    const pts = buildElbowPoints(
      sourceX,
      sourceY,
      targetX,
      targetY,
      posToFace(sourcePosition),
      posToFace(targetPosition),
      trackOffset
    );
    path = buildRoundedPolylinePath(pts, ELBOW_CORNER_RADIUS);
    const mid = polylineMidpoint(pts);
    labelX = mid[0];
    labelY = mid[1];
  }

  const labelText = (data?.labelText ?? (typeof label === 'string' ? label : '')).trim();

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerStart={markerStart}
        markerEnd={markerEnd}
        interactionWidth={18}
        style={{
          ...style,
          filter: 'url(#dl-chalk-stroke)',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          stroke: selected ? 'var(--accent)' : style?.stroke ?? 'var(--border-strong)',
          strokeWidth: selected ? 2.6 : Math.max(2, Number(style?.strokeWidth ?? 2)),
        }}
      />
      {labelText && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
              background: 'var(--bg-canvas)',
              color: selected ? 'var(--accent)' : 'var(--ink)',
              padding: '1px 6px',
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 500,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
            }}
            className="nodrag nopan"
          >
            {labelText}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
