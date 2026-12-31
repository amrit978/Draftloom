export type Point2 = [number, number];
export type FaceSide = 'top' | 'right' | 'bottom' | 'left';

export const ELBOW_CORNER_RADIUS = 6;
export const TERMINAL_LEAD_PX = 36;
export const PARALLEL_TRACK_GAP_PX = 12;

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Emits SVG path data for an open polyline with circular-arc rounded interior
 * corners. Radius clamps to half the shorter adjacent leg so consecutive bends
 * never overlap. Both terminals stay exact so arrowheads point accurately.
 */
export function buildRoundedPolylinePath(
  points: readonly Point2[],
  radius = ELBOW_CORNER_RADIUS
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${f(points[0][0])} ${f(points[0][1])}`;
  if (radius <= 0 || points.length === 2) {
    return (
      `M ${f(points[0][0])} ${f(points[0][1])}` +
      points
        .slice(1)
        .map((p) => ` L ${f(p[0])} ${f(p[1])}`)
        .join('')
    );
  }

  const out: string[] = [`M ${f(points[0][0])} ${f(points[0][1])}`];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1e-3 || len2 < 1e-3) {
      out.push(`L ${f(curr[0])} ${f(curr[1])}`);
      continue;
    }

    const cross = v1x * v2y - v1y * v2x;
    if (Math.abs(cross) < 1e-3) {
      out.push(`L ${f(curr[0])} ${f(curr[1])}`);
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    if (r < 0.5) {
      out.push(`L ${f(curr[0])} ${f(curr[1])}`);
      continue;
    }

    const startX = curr[0] + (v1x / len1) * r;
    const startY = curr[1] + (v1y / len1) * r;
    const endX = curr[0] + (v2x / len2) * r;
    const endY = curr[1] + (v2y / len2) * r;
    // Sweep direction determined by cross product sign in SVG screen coordinates
    const sweep = cross < 0 ? 1 : 0;

    out.push(`L ${f(startX)} ${f(startY)}`);
    out.push(`A ${f(r)} ${f(r)} 0 0 ${sweep} ${f(endX)} ${f(endY)}`);
  }

  const last = points[points.length - 1];
  out.push(`L ${f(last[0])} ${f(last[1])}`);
  return out.join(' ');
}

/**
 * Picks the cleanest exit/entry face pair between two rectangular nodes.
 */
export function pickBestFaces(source: RectBox, target: RectBox): {
  sourceFace: FaceSide;
  targetFace: FaceSide;
} {
  const scx = source.x + source.width / 2;
  const scy = source.y + source.height / 2;
  const tcx = target.x + target.width / 2;
  const tcy = target.y + target.height / 2;
  const dx = tcx - scx;
  const dy = tcy - scy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceFace: 'right', targetFace: 'left' }
      : { sourceFace: 'left', targetFace: 'right' };
  }
  return dy >= 0
    ? { sourceFace: 'bottom', targetFace: 'top' }
    : { sourceFace: 'top', targetFace: 'bottom' };
}

export function facePoint(box: RectBox, face: FaceSide, offset = 0): Point2 {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  switch (face) {
    case 'top':
      return [cx + offset, box.y];
    case 'bottom':
      return [cx + offset, box.y + box.height];
    case 'left':
      return [box.x, cy + offset];
    case 'right':
      return [box.x + box.width, cy + offset];
  }
}

/**
 * Computes an orthogonal elbow polyline with terminal lead-out clearance and
 * clean parallel track separation.
 */
export function buildElbowPoints(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  sourceFace: FaceSide,
  targetFace: FaceSide,
  trackOffset = 0
): Point2[] {
  const isSrcH = sourceFace === 'left' || sourceFace === 'right';
  const isTgtH = targetFace === 'left' || targetFace === 'right';
  const sLeadX = sourceFace === 'right' ? TERMINAL_LEAD_PX : sourceFace === 'left' ? -TERMINAL_LEAD_PX : 0;
  const sLeadY = sourceFace === 'bottom' ? TERMINAL_LEAD_PX : sourceFace === 'top' ? -TERMINAL_LEAD_PX : 0;
  const tLeadX = targetFace === 'right' ? TERMINAL_LEAD_PX : targetFace === 'left' ? -TERMINAL_LEAD_PX : 0;
  const tLeadY = targetFace === 'bottom' ? TERMINAL_LEAD_PX : targetFace === 'top' ? -TERMINAL_LEAD_PX : 0;

  if (isSrcH && isTgtH) {
    const forward = (sourceFace === 'right' && tx >= sx) || (sourceFace === 'left' && tx <= sx);
    if (forward && Math.abs(sy - ty) < 2) {
      return [
        [sx, sy],
        [tx, ty],
      ];
    }
    if (forward) {
      const midX = (sx + tx) / 2 + trackOffset;
      return [
        [sx, sy],
        [midX, sy],
        [midX, ty],
        [tx, ty],
      ];
    }
    const midY = (sy + ty) / 2 + trackOffset;
    return [
      [sx, sy],
      [sx + sLeadX, sy],
      [sx + sLeadX, midY],
      [tx + tLeadX, midY],
      [tx + tLeadX, ty],
      [tx, ty],
    ];
  }

  if (!isSrcH && !isTgtH) {
    const forward = (sourceFace === 'bottom' && ty >= sy) || (sourceFace === 'top' && ty <= sy);
    if (forward && Math.abs(sx - tx) < 2) {
      return [
        [sx, sy],
        [tx, ty],
      ];
    }
    if (forward) {
      const midY = (sy + ty) / 2 + trackOffset;
      return [
        [sx, sy],
        [sx, midY],
        [tx, midY],
        [tx, ty],
      ];
    }
    const midX = (sx + tx) / 2 + trackOffset;
    return [
      [sx, sy],
      [sx, sy + sLeadY],
      [midX, sy + sLeadY],
      [midX, ty + tLeadY],
      [tx, ty + tLeadY],
      [tx, ty],
    ];
  }

  // Orthogonal corner (one horizontal, one vertical)
  if (isSrcH) {
    return [
      [sx, sy],
      [tx, sy],
      [tx, ty],
    ];
  }
  return [
    [sx, sy],
    [sx, ty],
    [tx, ty],
  ];
}

export function polylineMidpoint(points: readonly Point2[]): Point2 {
  if (points.length === 0) return [0, 0];
  if (points.length === 1) return points[0];
  let total = 0;
  const segLens: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    segLens.push(len);
    total += len;
  }
  let target = total / 2;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i] || i === segLens.length - 1) {
      const ratio = segLens[i] > 1e-4 ? target / segLens[i] : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * ratio,
        points[i][1] + (points[i + 1][1] - points[i][1]) * ratio,
      ];
    }
    target -= segLens[i];
  }
  return points[Math.floor(points.length / 2)];
}

export function boxesIntersect(a: RectBox, b: RectBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function boxContainsPoint(box: RectBox, x: number, y: number, pad = 10): boolean {
  return (
    x >= box.x - pad &&
    x <= box.x + box.width + pad &&
    y >= box.y - pad &&
    y <= box.y + box.height + pad
  );
}

function f(n: number): number {
  return Math.round(n * 100) / 100;
}
