import type {
  DiagramAst,
  DiagramDirection,
  DiagramEdge,
  DiagramGroup,
  DiagramNode,
  EdgeOperator,
  EntityField,
  ShapeKind,
} from '../model/types';
import { formatDsl } from './formatter';
import { parseDsl } from './parser';

function updateAst(source: string, mutate: (ast: DiagramAst) => void): string {
  const { ast } = parseDsl(source);
  if (!ast) return source;
  mutate(ast);
  return formatDsl(ast);
}

export function patchAddNode(
  source: string,
  node: { id: string; label: string; shape?: ShapeKind; icon?: string; attrs?: Record<string, string> },
  groupId?: string
): string {
  return updateAst(source, (ast) => {
    if (ast.nodes.some((n) => n.id === node.id)) return;
    const newNode: DiagramNode = {
      id: node.id,
      label: node.label,
      shape: node.shape ?? (node.icon ? 'icon' : 'rectangle'),
      icon: node.icon,
      groupId,
      attrs: { ...(node.attrs ?? {}) },
    };
    if (node.icon) newNode.attrs.icon = node.icon;
    if (node.shape && node.shape !== 'icon') newNode.attrs.shape = node.shape;
    ast.nodes.push(newNode);
    if (groupId) {
      const grp = ast.groups.find((g) => g.id === groupId);
      if (grp && !grp.nodeIds.includes(node.id)) grp.nodeIds.push(node.id);
    }
  });
}

export function patchRenameNode(source: string, nodeId: string, newLabel: string): string {
  return updateAst(source, (ast) => {
    const node = ast.nodes.find((n) => n.id === nodeId);
    if (node) node.label = newLabel;
  });
}

export function patchUpdateNodeAttrs(
  source: string,
  nodeId: string,
  attrs: Record<string, string>
): string {
  return updateAst(source, (ast) => {
    const node = ast.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    for (const [k, v] of Object.entries(attrs)) {
      if (v === '') delete node.attrs[k];
      else node.attrs[k] = v;
    }
    if (attrs.shape) node.shape = attrs.shape as ShapeKind;
    if (attrs.icon !== undefined) node.icon = attrs.icon || undefined;
  });
}

export function patchDeleteNode(source: string, nodeId: string): string {
  return updateAst(source, (ast) => {
    ast.nodes = ast.nodes.filter((n) => n.id !== nodeId);
    ast.edges = ast.edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
    for (const g of ast.groups) {
      g.nodeIds = g.nodeIds.filter((id) => id !== nodeId);
    }
  });
}

export function patchAddEdge(
  source: string,
  edge: { source: string; target: string; operator?: EdgeOperator; label?: string }
): string {
  return updateAst(source, (ast) => {
    const newEdge: DiagramEdge = {
      id: `${edge.source}__${edge.target}`,
      source: edge.source,
      target: edge.target,
      operator: edge.operator ?? (ast.kind === 'er' ? '1--*' : '->'),
      label: edge.label,
      attrs: {},
    };
    ast.edges.push(newEdge);
  });
}

export function patchDeleteEdge(source: string, edgeId: string): string {
  return updateAst(source, (ast) => {
    ast.edges = ast.edges.filter((e) => e.id !== edgeId);
  });
}

export function patchRenameEdge(
  source: string,
  edgeId: string,
  label: string,
  operator?: EdgeOperator
): string {
  return updateAst(source, (ast) => {
    const edge = ast.edges.find((e) => e.id === edgeId);
    if (!edge) return;
    edge.label = label || undefined;
    if (operator) edge.operator = operator;
  });
}

export function patchReconnectEdge(
  source: string,
  edgeId: string,
  end: 'source' | 'target',
  newNodeId: string
): string {
  return updateAst(source, (ast) => {
    const edge = ast.edges.find((e) => e.id === edgeId);
    if (!edge) return;
    if (end === 'source' && edge.target !== newNodeId) {
      edge.source = newNodeId;
      edge.id = `${newNodeId}__${edge.target}`;
    } else if (end === 'target' && edge.source !== newNodeId) {
      edge.target = newNodeId;
      edge.id = `${edge.source}__${newNodeId}`;
    }
  });
}

export function patchAddGroup(source: string, group: { id: string; label: string; isLane?: boolean }): string {
  return updateAst(source, (ast) => {
    if (ast.groups.some((g) => g.id === group.id)) return;
    const g: DiagramGroup = {
      id: group.id,
      label: group.label,
      isLane: group.isLane ?? ast.kind === 'bpmn',
      nodeIds: [],
      attrs: {},
    };
    ast.groups.push(g);
  });
}

export function patchMoveNodeToGroup(
  source: string,
  nodeId: string,
  groupId: string | null
): string {
  return updateAst(source, (ast) => {
    for (const g of ast.groups) {
      g.nodeIds = g.nodeIds.filter((id) => id !== nodeId);
    }
    const node = ast.nodes.find((n) => n.id === nodeId);
    if (node) node.groupId = groupId ?? undefined;
    if (groupId) {
      const target = ast.groups.find((g) => g.id === groupId);
      if (target && !target.nodeIds.includes(nodeId)) {
        target.nodeIds.push(nodeId);
      }
    }
  });
}

export function patchSetDirection(source: string, direction: DiagramDirection): string {
  return updateAst(source, (ast) => {
    ast.direction = direction;
  });
}

export function patchEntityFields(source: string, entityId: string, fields: EntityField[]): string {
  return updateAst(source, (ast) => {
    const node = ast.nodes.find((n) => n.id === entityId);
    if (!node) return;
    node.isEntity = true;
    node.fields = fields;
  });
}

export function extractDiagramLabels(source: string): string[] {
  const { ast } = parseDsl(source);
  if (!ast) return [];
  const labels: string[] = [];
  if (ast.title) labels.push(ast.title);
  for (const g of ast.groups) labels.push(g.label);
  for (const n of ast.nodes) {
    labels.push(n.label);
    if (n.fields) {
      for (const f of n.fields) labels.push(`${f.name} ${f.type}`);
    }
  }
  for (const e of ast.edges) {
    if (e.label) labels.push(e.label);
  }
  return labels;
}
