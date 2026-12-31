import { describe, expect, it } from 'vitest';
import {
  boxContainsPoint,
  boxesIntersect,
  buildElbowPoints,
  buildRoundedPolylinePath,
  facePoint,
  pickBestFaces,
  polylineMidpoint,
} from '../src/core/render/roundedPath';

describe('Rounded orthogonal routing and marquee intersection helpers', () => {
  it('emits circular arc corners clamped to half the shorter leg', () => {
    const d = buildRoundedPolylinePath(
      [
        [0, 0],
        [50, 0],
        [50, 50],
        [100, 50],
      ],
      6
    );
    expect(d).toContain('A 6 6');
    expect(d.endsWith('100 50')).toBe(true);
  });

  it('picks best faces and builds elbow points with track offset', () => {
    const a = { x: 0, y: 0, width: 100, height: 60 };
    const b = { x: 240, y: 80, width: 100, height: 60 };
    const faces = pickBestFaces(a, b);
    expect(faces).toEqual({ sourceFace: 'right', targetFace: 'left' });
    const start = facePoint(a, faces.sourceFace);
    const end = facePoint(b, faces.targetFace);
    const pts = buildElbowPoints(start[0], start[1], end[0], end[1], faces.sourceFace, faces.targetFace, 12);
    expect(pts[0]).toEqual(start);
    expect(pts[pts.length - 1]).toEqual(end);
    expect(polylineMidpoint(pts)[0]).toBeGreaterThan(100);
  });

  it('detects marquee intersection and generous node hit testing', () => {
    const marquee = { x: 50, y: 50, width: 200, height: 100 };
    const inside = { x: 80, y: 60, width: 50, height: 40 };
    const touching = { x: 240, y: 120, width: 80, height: 60 };
    const outside = { x: 400, y: 400, width: 80, height: 60 };
    expect(boxesIntersect(marquee, inside)).toBe(true);
    expect(boxesIntersect(marquee, touching)).toBe(true);
    expect(boxesIntersect(marquee, outside)).toBe(false);
    expect(boxContainsPoint(inside, 75, 70, 10)).toBe(true);
  });
});
