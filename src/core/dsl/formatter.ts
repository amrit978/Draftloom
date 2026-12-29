import type { DiagramAst, DiagramGroup, DiagramNode } from '../model/types';

function quoteIfNeeded(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

function formatAttrs(attrs: Record<string, string>): string {
  const entries = Object.entries(attrs).filter(([, v]) => v !== undefined && v !== '');
  if (entries.length === 0) return '';
  const body = entries
    .map(([k, v]) => {
      const safeVal = /^[a-zA-Z0-9_.-]+$/.test(v) ? v : quoteIfNeeded(v);
      return `${k}: ${safeVal}`;
    })
    .join(', ');
  return ` [${body}]`;
}

function formatNodeLine(node: DiagramNode, indent: string): string {
  if (node.isEntity) {
    const labelPart = node.label && node.label !== node.id ? ` ${quoteIfNeeded(node.label)}` : '';
    const attrsPart = formatAttrs(node.attrs);
    const lines = [`${indent}entity ${node.id}${labelPart}${attrsPart} {`];
    for (const f of node.fields ?? []) {
      const cons = f.constraints.length > 0 ? ` ${f.constraints.join(' ')}` : '';
      lines.push(`${indent}  ${f.name} ${f.type}${cons}`);
    }
    lines.push(`${indent}}`);
    return lines.join('\n');
  }
  const attrs: Record<string, string> = { ...node.attrs };
  if (node.icon && !attrs.icon) attrs.icon = node.icon;
  if (node.shape && node.shape !== 'rectangle' && node.shape !== 'icon' && !attrs.shape) {
    attrs.shape = node.shape;
  }
  const labelPart = node.label ? ` ${quoteIfNeeded(node.label)}` : '';
  return `${indent}${node.id}${labelPart}${formatAttrs(attrs)}`;
}

export function formatDsl(ast: DiagramAst): string {
  const lines: string[] = [];
  const titlePart = ast.title ? ` ${quoteIfNeeded(ast.title)}` : '';
  lines.push(`diagram ${ast.kind}${titlePart}`);
  lines.push(`direction ${ast.direction}`);
  lines.push('');

  const nodeById = new Map(ast.nodes.map((n) => [n.id, n]));
  const renderedNodes = new Set<string>();
  const childGroupsByParent = new Map<string, DiagramGroup[]>();
  const topGroups: DiagramGroup[] = [];

  for (const g of ast.groups) {
    if (g.parentGroupId) {
      const list = childGroupsByParent.get(g.parentGroupId) ?? [];
      list.push(g);
      childGroupsByParent.set(g.parentGroupId, list);
    } else {
      topGroups.push(g);
    }
  }

  const renderGroup = (group: DiagramGroup, indent: string) => {
    const kw = group.isLane ? 'lane' : 'group';
    const labelPart =
      group.label && group.label !== group.id ? ` ${quoteIfNeeded(group.label)}` : '';
    lines.push(`${indent}${kw} ${group.id}${labelPart}${formatAttrs(group.attrs)} {`);
    for (const nodeId of group.nodeIds) {
      const node = nodeById.get(nodeId);
      if (node && !renderedNodes.has(nodeId)) {
        renderedNodes.add(nodeId);
        lines.push(formatNodeLine(node, `${indent}  `));
      }
    }
    for (const child of childGroupsByParent.get(group.id) ?? []) {
      renderGroup(child, `${indent}  `);
    }
    lines.push(`${indent}}`);
    lines.push('');
  };

  for (const g of topGroups) {
    renderGroup(g, '');
  }

  const ungrouped = ast.nodes.filter((n) => !renderedNodes.has(n.id));
  if (ungrouped.length > 0) {
    for (const node of ungrouped) {
      lines.push(formatNodeLine(node, ''));
      renderedNodes.add(node.id);
    }
    lines.push('');
  }

  for (const edge of ast.edges) {
    const labelPart = edge.label ? ` : ${quoteIfNeeded(edge.label)}` : '';
    lines.push(`${edge.source} ${edge.operator} ${edge.target}${labelPart}${formatAttrs(edge.attrs)}`);
  }

  return `${lines.join('\n').trim()}\n`;
}
