import ELK from 'elkjs/lib/elk.bundled.js';
import type { DiagramAst, DiagramLayout, NodeLayout } from '../model/types';
import { defaultNodeSize } from '../model/schema';

const elk = new ELK();

export interface LayoutOptions {
  /** Only compute coordinates for nodes missing from existing layout */
  onlyMissing?: boolean;
  spacing?: number;
}

/**
 * Computes deterministic fallback positions without async ELK worker overhead
 * (used for synchronous previews, thumbnails, and unit tests).
 */
export function computeDeterministicLayout(
  ast: DiagramAst,
  existing: DiagramLayout,
  options: LayoutOptions = {}
): DiagramLayout {
  const next: DiagramLayout = {
    ...existing,
    nodes: { ...existing.nodes },
    groups: { ...existing.groups },
  };
  const onlyMissing = options.onlyMissing ?? true;
  const horizontal = ast.direction === 'right';
  const gapX = options.spacing ?? 72;
  const gapY = options.spacing ?? 64;

  // Specialized layouts for sequence, er, and bpmn
  if (ast.kind === 'sequence') {
    ast.nodes.forEach((node, idx) => {
      if (onlyMissing && next.nodes[node.id]) return;
      const size = defaultNodeSize('actor');
      next.nodes[node.id] = {
        x: 60 + idx * (size.width + 92),
        y: 50,
        width: size.width,
        height: size.height,
        iconId: node.icon,
      };
    });
    return next;
  }

  if (ast.kind === 'bpmn' && ast.groups.length > 0) {
    let laneY = 40;
    for (const grp of ast.groups) {
      let colX = 120;
      let maxH = 120;
      const memberBounds: NodeLayout[] = [];
      for (const nid of grp.nodeIds) {
        const node = ast.nodes.find((n) => n.id === nid);
        if (!node) continue;
        const size = defaultNodeSize(node.shape);
        if (!onlyMissing || !next.nodes[nid]) {
          next.nodes[nid] = {
            x: colX,
            y: laneY + 46,
            width: size.width,
            height: size.height,
            parentGroupId: grp.id,
            iconId: node.icon,
          };
        }
        memberBounds.push(next.nodes[nid]);
        colX += size.width + 58;
        maxH = Math.max(maxH, size.height + 84);
      }
      if (!onlyMissing || !next.groups[grp.id]) {
        const minX = memberBounds.length > 0 ? Math.min(...memberBounds.map((b) => b.x)) - 80 : 40;
        const maxX =
          memberBounds.length > 0 ? Math.max(...memberBounds.map((b) => b.x + b.width)) + 48 : 640;
        next.groups[grp.id] = {
          x: Math.min(40, minX),
          y: laneY,
          width: Math.max(600, maxX - Math.min(40, minX)),
          height: Math.max(150, maxH),
        };
      }
      laneY += Math.max(150, maxH) + 20;
    }
    return next;
  }

  // Topological level layering for flowchart / architecture / er
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const n of ast.nodes) {
    inDegree.set(n.id, 0);
    outgoing.set(n.id, []);
  }
  for (const e of ast.edges) {
    if (inDegree.has(e.target) && outgoing.has(e.source)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
      outgoing.get(e.source)!.push(e.target);
    }
  }

  const level = new Map<string, number>();
  const queue = ast.nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  for (const id of queue) level.set(id, 0);

  let qi = 0;
  while (qi < queue.length) {
    const curr = queue[qi++];
    const currLv = level.get(curr) ?? 0;
    for (const target of outgoing.get(curr) ?? []) {
      const prev = level.get(target) ?? -1;
      if (currLv + 1 > prev) {
        level.set(target, currLv + 1);
      }
      const nextDeg = (inDegree.get(target) ?? 1) - 1;
      inDegree.set(target, nextDeg);
      if (nextDeg <= 0) queue.push(target);
    }
  }

  // Place unvisited / cyclic nodes sequentially
  let maxAssigned = 0;
  for (const lv of level.values()) maxAssigned = Math.max(maxAssigned, lv);
  ast.nodes.forEach((n, idx) => {
    if (!level.has(n.id)) level.set(n.id, ast.kind === 'er' ? idx % 3 : maxAssigned + 1);
  });

  const layers = new Map<number, string[]>();
  for (const n of ast.nodes) {
    const lv = level.get(n.id) ?? 0;
    const arr = layers.get(lv) ?? [];
    arr.push(n.id);
    layers.set(lv, arr);
  }

  const sortedLevels = Array.from(layers.keys()).sort((a, b) => a - b);
  let cursorPrimary = 60;
  for (const lv of sortedLevels) {
    const ids = layers.get(lv)!;
    let cursorSecondary = 60;
    let maxPrimarySize = 0;
    for (const id of ids) {
      const node = ast.nodes.find((n) => n.id === id)!;
      const baseSize = defaultNodeSize(node.shape);
      const width = node.isEntity ? Math.max(210, baseSize.width) : baseSize.width;
      const height = node.isEntity
        ? Math.max(88, 38 + (node.fields?.length ?? 1) * 24)
        : baseSize.height;
      if (!onlyMissing || !next.nodes[id]) {
        next.nodes[id] = {
          x: horizontal ? cursorPrimary : cursorSecondary,
          y: horizontal ? cursorSecondary : cursorPrimary,
          width,
          height,
          parentGroupId: node.groupId,
          iconId: node.icon,
        };
      }
      cursorSecondary += (horizontal ? height : width) + gapY;
      maxPrimarySize = Math.max(maxPrimarySize, horizontal ? width : height);
    }
    cursorPrimary += maxPrimarySize + gapX;
  }

  // Wrap group boxes tightly around member nodes
  for (const grp of ast.groups) {
    const memberLayouts = grp.nodeIds
      .map((id) => next.nodes[id])
      .filter((l): l is NodeLayout => Boolean(l));
    if (memberLayouts.length === 0) {
      if (!onlyMissing || !next.groups[grp.id]) {
        next.groups[grp.id] = { x: 40, y: 40, width: 320, height: 180 };
      }
      continue;
    }
    if (onlyMissing && next.groups[grp.id]) continue;
    const minX = Math.min(...memberLayouts.map((m) => m.x)) - 28;
    const minY = Math.min(...memberLayouts.map((m) => m.y)) - 52;
    const maxX = Math.max(...memberLayouts.map((m) => m.x + m.width)) + 28;
    const maxY = Math.max(...memberLayouts.map((m) => m.y + m.height)) + 28;
    next.groups[grp.id] = {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  return next;
}

/**
 * Explicit ELK auto-layout. Never runs automatically on manual nodes unless
 * the user clicks "Auto layout" or requests full re-layout.
 */
export async function runElkAutoLayout(
  ast: DiagramAst,
  existing: DiagramLayout,
  options: LayoutOptions = {}
): Promise<DiagramLayout> {
  if (ast.nodes.length === 0) return existing;
  if (ast.kind === 'sequence' || (ast.kind === 'bpmn' && ast.groups.length > 0)) {
    return computeDeterministicLayout(ast, existing, { ...options, onlyMissing: false });
  }

  const onlyMissing = options.onlyMissing ?? false;
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': ast.direction === 'down' ? 'DOWN' : 'RIGHT',
      'elk.spacing.nodeNode': '48',
      'elk.layered.spacing.nodeNodeBetweenLayers': '72',
      'elk.padding': '[top=48,left=40,bottom=32,right=40]',
    },
    children: ast.nodes.map((node) => {
      const base = defaultNodeSize(node.shape);
      const width = node.isEntity ? Math.max(210, base.width) : existing.nodes[node.id]?.width ?? base.width;
      const height = node.isEntity
        ? Math.max(88, 38 + (node.fields?.length ?? 1) * 24)
        : existing.nodes[node.id]?.height ?? base.height;
      return { id: node.id, width, height };
    }),
    edges: ast.edges
      .filter(
        (e) =>
          ast.nodes.some((n) => n.id === e.source) && ast.nodes.some((n) => n.id === e.target)
      )
      .map((e) => ({
        id: e.id,
        sources: [e.source],
        targets: [e.target],
      })),
  };

  try {
    const result = await elk.layout(graph);
    const next: DiagramLayout = {
      ...existing,
      nodes: { ...existing.nodes },
      groups: { ...existing.groups },
    };
    for (const child of result.children ?? []) {
      if (onlyMissing && next.nodes[child.id]) continue;
      const prev = next.nodes[child.id];
      const node = ast.nodes.find((n) => n.id === child.id);
      next.nodes[child.id] = {
        ...prev,
        x: Math.round(child.x ?? 40),
        y: Math.round(child.y ?? 40),
        width: Math.round(child.width ?? prev?.width ?? 164),
        height: Math.round(child.height ?? prev?.height ?? 68),
        parentGroupId: node?.groupId ?? prev?.parentGroupId,
        iconId: node?.icon ?? prev?.iconId,
      };
    }

    // Fit groups around computed members
    for (const grp of ast.groups) {
      const memberLayouts = grp.nodeIds
        .map((id) => next.nodes[id])
        .filter((l): l is NodeLayout => Boolean(l));
      if (memberLayouts.length === 0) continue;
      const minX = Math.min(...memberLayouts.map((m) => m.x)) - 28;
      const minY = Math.min(...memberLayouts.map((m) => m.y)) - 42;
      const maxX = Math.max(...memberLayouts.map((m) => m.x + m.width)) + 28;
      const maxY = Math.max(...memberLayouts.map((m) => m.y + m.height)) + 24;
      next.groups[grp.id] = {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      };
    }
    return next;
  } catch {
    return computeDeterministicLayout(ast, existing, options);
  }
}
