import { describe, expect, it } from 'vitest';
import { computeDragToDrawBox, computeSnapAndGuides } from '../src/core/layout/snapping';

describe('Excalidraw-style snapping and drag-to-draw geometry', () => {
  it('snaps dragging node edges and centers with guide lines', () => {
    const others = [
      { id: 'ref', x: 100, y: 200, width: 160, height: 80 },
    ];
    // Left edge near 100, vertical center near 240
    const res = computeSnapAndGuides(
      { id: 'moving', x: 104, y: 196, width: 120, height: 80 },
      others,
      1
    );
    expect(res.x).toBe(100);
    expect(res.y).toBe(200);
    expect(res.guides).toHaveLength(2);
    expect(res.guides.some((g) => g.orientation === 'vertical' && g.pos === 100)).toBe(true);
    expect(res.guides.some((g) => g.orientation === 'horizontal' && g.pos === 200)).toBe(true);
  });

  it('respects zoom-adjusted snap threshold', () => {
    const others = [{ id: 'ref', x: 100, y: 100, width: 100, height: 60 }];
    // At zoom 2, threshold is 4px, so 6px away should NOT snap
    const zoomedIn = computeSnapAndGuides(
      { id: 'm', x: 106, y: 250, width: 100, height: 60 },
      others,
      2
    );
    expect(zoomedIn.offsetX).toBe(0);
    expect(zoomedIn.guides).toHaveLength(0);
  });

  it('computes drag-to-draw boxes in any direction with Shift and Alt modifiers', () => {
    const normal = computeDragToDrawBox({ x: 100, y: 100 }, { x: 240, y: 180 });
    expect(normal).toEqual({ x: 100, y: 100, width: 140, height: 80 });

    const reverse = computeDragToDrawBox({ x: 200, y: 200 }, { x: 120, y: 140 });
    expect(reverse).toEqual({ x: 120, y: 140, width: 80, height: 60 });

    const square = computeDragToDrawBox(
      { x: 100, y: 100 },
      { x: 220, y: 160 },
      { shiftKey: true }
    );
    expect(square).toEqual({ x: 100, y: 100, width: 120, height: 120 });

    const centered = computeDragToDrawBox(
      { x: 200, y: 200 },
      { x: 260, y: 240 },
      { altKey: true }
    );
    expect(centered).toEqual({ x: 140, y: 160, width: 120, height: 80 });
  });
});
