export interface BoxRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GuideLine {
  orientation: 'vertical' | 'horizontal';
  pos: number;
  start: number;
  end: number;
}

export interface SnapResult {
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  guides: GuideLine[];
}

/** Matches Excalidraw's zoom-adjusted snap distance behavior. */
export const BASE_SNAP_DISTANCE = 8;

export function computeSnapAndGuides(
  dragging: BoxRect,
  others: BoxRect[],
  zoom = 1,
  thresholdPx = BASE_SNAP_DISTANCE
): SnapResult {
  const threshold = thresholdPx / Math.max(0.25, zoom);

  const dLeft = dragging.x;
  const dCenterX = dragging.x + dragging.width / 2;
  const dRight = dragging.x + dragging.width;
  const dTop = dragging.y;
  const dCenterY = dragging.y + dragging.height / 2;
  const dBottom = dragging.y + dragging.height;

  const dragXs = [dLeft, dCenterX, dRight];
  const dragYs = [dTop, dCenterY, dBottom];

  let bestDx = Number.POSITIVE_INFINITY;
  let bestXTarget = 0;
  let bestXRef: BoxRect | null = null;

  let bestDy = Number.POSITIVE_INFINITY;
  let bestYTarget = 0;
  let bestYRef: BoxRect | null = null;

  for (const other of others) {
    if (other.id === dragging.id) continue;
    const otherXs = [other.x, other.x + other.width / 2, other.x + other.width];
    const otherYs = [other.y, other.y + other.height / 2, other.y + other.height];

    for (const dxAnchor of dragXs) {
      for (const ox of otherXs) {
        const diff = ox - dxAnchor;
        if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDx)) {
          bestDx = diff;
          bestXTarget = ox;
          bestXRef = other;
        }
      }
    }

    for (const dyAnchor of dragYs) {
      for (const oy of otherYs) {
        const diff = oy - dyAnchor;
        if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDy)) {
          bestDy = diff;
          bestYTarget = oy;
          bestYRef = other;
        }
      }
    }
  }

  const offsetX = Number.isFinite(bestDx) ? bestDx : 0;
  const offsetY = Number.isFinite(bestDy) ? bestDy : 0;
  const snappedX = dragging.x + offsetX;
  const snappedY = dragging.y + offsetY;
  const guides: GuideLine[] = [];

  if (bestXRef) {
    guides.push({
      orientation: 'vertical',
      pos: bestXTarget,
      start: Math.min(snappedY, bestXRef.y) - 20,
      end: Math.max(snappedY + dragging.height, bestXRef.y + bestXRef.height) + 20,
    });
  }

  if (bestYRef) {
    guides.push({
      orientation: 'horizontal',
      pos: bestYTarget,
      start: Math.min(snappedX, bestYRef.x) - 20,
      end: Math.max(snappedX + dragging.width, bestYRef.x + bestYRef.width) + 20,
    });
  }

  return {
    x: snappedX,
    y: snappedY,
    offsetX,
    offsetY,
    guides,
  };
}

export interface Point2D {
  x: number;
  y: number;
}

export interface DragBoxOptions {
  shiftKey?: boolean;
  altKey?: boolean;
}

/**
 * Excalidraw-style drag-to-draw bounding box math:
 * - Works in any drag quadrant (left/up/right/down)
 * - Shift locks 1:1 square/circle aspect ratio
 * - Alt draws symmetrically from the starting point as center
 */
export function computeDragToDrawBox(
  origin: Point2D,
  current: Point2D,
  options: DragBoxOptions = {}
): { x: number; y: number; width: number; height: number } {
  let dx = current.x - origin.x;
  let dy = current.y - origin.y;

  if (options.shiftKey) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = (dx < 0 ? -1 : 1) * size;
    dy = (dy < 0 ? -1 : 1) * size;
  }

  if (options.altKey) {
    return {
      x: origin.x - Math.abs(dx),
      y: origin.y - Math.abs(dy),
      width: Math.abs(dx) * 2,
      height: Math.abs(dy) * 2,
    };
  }

  return {
    x: dx < 0 ? origin.x + dx : origin.x,
    y: dy < 0 ? origin.y + dy : origin.y,
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
}
