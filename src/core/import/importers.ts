import { formatDsl, parseDsl } from '../dsl';
import { sanitizeId } from '../model/schema';
import type { DiagramAst, DiagramKind, EntityField } from '../model/types';

export interface ImportResult {
  title: string;
  docMd: string;
  dsl?: string;
  format: 'markdown' | 'mermaid' | 'json' | 'drawio' | 'sql' | 'terraform';
  warnings: string[];
  unconvertible: string[];
}

export function importMarkdown(source: string, fallbackTitle = 'Imported Document'): ImportResult {
  const headingMatch = source.match(/^#\s+(.+)$/m);
  const title = headingMatch ? headingMatch[1].trim() : fallbackTitle;
  const warnings: string[] = [];
  const unconvertible: string[] = [];
  // Detect embedded mermaid code blocks and optionally flag
  const mermaidBlocks = source.match(/```mermaid[\s\S]*?```/gi);
  let dsl: string | undefined;
  if (mermaidBlocks && mermaidBlocks.length > 0) {
    const inner = mermaidBlocks[0].replace(/^```mermaid\s*/i, '').replace(/```$/, '').trim();
    const conv = importMermaid(inner, title);
    dsl = conv.dsl;
    warnings.push(...conv.warnings);
    unconvertible.push(...conv.unconvertible);
    if (mermaidBlocks.length > 1) {
      warnings.push(
        `Converted the first Mermaid block (${mermaidBlocks.length - 1} additional blocks remain inline in Markdown).`
      );
    }
  }
  return { title, docMd: source, dsl, format: 'markdown', warnings, unconvertible };
}

export function importMermaid(source: string, fallbackTitle = 'Imported Mermaid'): ImportResult {
  const lines = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('%%'));

  const warnings: string[] = [];
  const unconvertible: string[] = [];
  let kind: DiagramKind = 'flowchart';
  let direction: 'right' | 'down' = 'right';

  const header = lines[0]?.toLowerCase() ?? '';
  if (header.startsWith('sequencediagram')) kind = 'sequence';
  else if (header.startsWith('erdiagram')) kind = 'er';
  else if (header.startsWith('flowchart') || header.startsWith('graph')) {
    kind = 'flowchart';
    if (/\b(td|tb)\b/.test(header)) direction = 'down';
    else direction = 'right';
  }

  const ast: DiagramAst = {
    kind,
    title: fallbackTitle,
    direction,
    nodes: [],
    edges: [],
    groups: [],
  };
  const nodeMap = new Map<string, (typeof ast.nodes)[number]>();
  const ensure = (id: string, label?: string, shape: (typeof ast.nodes)[number]['shape'] = 'rectangle') => {
    const safe = sanitizeId(id);
    const existing = nodeMap.get(safe);
    if (existing) {
      if (label && label !== safe) existing.label = label;
      return existing;
    }
    const n = { id: safe, label: label || id, shape, attrs: {} as Record<string, string> };
    nodeMap.set(safe, n);
    ast.nodes.push(n);
    return n;
  };

  const parseNodeToken = (tok: string): string => {
    const diamond = tok.match(/^([a-zA-Z0-9_]+)\{([^}]+)\}$/);
    if (diamond) return ensure(diamond[1], diamond[2].replace(/^"|"$/g, ''), 'diamond').id;
    const round = tok.match(/^([a-zA-Z0-9_]+)\(\(([^)]+)\)\)$/);
    if (round) return ensure(round[1], round[2].replace(/^"|"$/g, ''), 'ellipse').id;
    const db = tok.match(/^([a-zA-Z0-9_]+)\[\(([^)]+)\)\]$/);
    if (db) return ensure(db[1], db[2].replace(/^"|"$/g, ''), 'cylinder').id;
    const rounded = tok.match(/^([a-zA-Z0-9_]+)\(([^)]+)\)$/);
    if (rounded) return ensure(rounded[1], rounded[2].replace(/^"|"$/g, ''), 'rounded').id;
    const rect = tok.match(/^([a-zA-Z0-9_]+)\[([^\]]+)\]$/);
    if (rect) return ensure(rect[1], rect[2].replace(/^"|"$/g, ''), 'rectangle').id;
    return ensure(tok.trim()).id;
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('style ') || line.startsWith('classDef ') || line.startsWith('class ')) {
      unconvertible.push(`Line ${i + 1}: ${line}`);
      continue;
    }

    if (kind === 'sequence') {
      const pMatch = line.match(/^participant\s+([a-zA-Z0-9_]+)(?:\s+as\s+(.+))?$/i);
      if (pMatch) {
        ensure(pMatch[1], pMatch[2]?.trim() || pMatch[1], 'actor');
        continue;
      }
      const mMatch = line.match(/^([a-zA-Z0-9_]+)\s*(-->>|->>|-->|->)\s*([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
      if (mMatch) {
        const s = ensure(mMatch[1], undefined, 'actor').id;
        const t = ensure(mMatch[3], undefined, 'actor').id;
        ast.edges.push({
          id: `${s}__${t}_${ast.edges.length}`,
          source: s,
          target: t,
          operator: mMatch[2].startsWith('--') ? '-->' : '->',
          label: mMatch[4].trim(),
          attrs: {},
        });
        continue;
      }
      unconvertible.push(`Line ${i + 1}: ${line}`);
      continue;
    }

    // Flowchart arrow patterns: A -->|label| B  or A --> B  or A -.-> B
    const arrowMatch = line.match(
      /^(.+?)\s*(-->|-\.->|---|==>|<-->|->)\s*(?:\|([^|]+)\|)?\s*(.+)$/
    );
    if (arrowMatch) {
      const s = parseNodeToken(arrowMatch[1].trim());
      const t = parseNodeToken(arrowMatch[4].trim());
      const rawOp = arrowMatch[2];
      const op =
        rawOp === '-.->'
          ? '-->'
          : rawOp === '<-->'
            ? '<->'
            : rawOp === '---'
              ? '--'
              : '->';
      ast.edges.push({
        id: `${s}__${t}_${ast.edges.length}`,
        source: s,
        target: t,
        operator: op,
        label: arrowMatch[3]?.trim(),
        attrs: {},
      });
      continue;
    }

    // Standalone node
    if (/^[a-zA-Z0-9_]+(\[|\(|\{)/.test(line)) {
      parseNodeToken(line);
      continue;
    }

    unconvertible.push(`Line ${i + 1}: ${line}`);
  }

  if (unconvertible.length > 0) {
    warnings.push(`${unconvertible.length} Mermaid directive(s) could not be converted.`);
  }

  return {
    title: fallbackTitle,
    docMd: `# ${fallbackTitle}\n\nImported from Mermaid.\n`,
    dsl: formatDsl(ast),
    format: 'mermaid',
    warnings,
    unconvertible,
  };
}

export function importSqlDdl(sql: string, fallbackTitle = 'Database Schema'): ImportResult {
  const warnings: string[] = [];
  const unconvertible: string[] = [];
  const ast: DiagramAst = {
    kind: 'er',
    title: fallbackTitle,
    direction: 'right',
    nodes: [],
    edges: [],
    groups: [],
  };

  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`]?([a-zA-Z0-9_]+)["`]?\.)?["`]?([a-zA-Z0-9_]+)["`]?\s*\(([\s\S]*?)\)\s*;/gi;
  let match: RegExpExecArray | null;
  const fkEdges: Array<{ from: string; to: string; col: string }> = [];

  while ((match = tableRegex.exec(sql)) !== null) {
    const tableName = match[2];
    const body = match[3];
    const tableId = sanitizeId(tableName);
    const fields: EntityField[] = [];
    const tablePk = new Set<string>();

    // Split by top-level commas
    const parts: string[] = [];
    let depth = 0;
    let buf = '';
    for (const ch of body) {
      if (ch === '(') depth++;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        parts.push(buf.trim());
        buf = '';
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) parts.push(buf.trim());

    for (const rawPart of parts) {
      const part = rawPart.replace(/\s+/g, ' ').trim();
      if (!part) continue;
      const pkLine = part.match(/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      if (pkLine) {
        pkLine[1]
          .split(',')
          .map((s) => sanitizeId(s.replace(/["`]/g, '')))
          .forEach((c) => tablePk.add(c));
        continue;
      }
      const fkLine = part.match(
        /^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(["`]?([a-zA-Z0-9_]+)["`]?\)\s*REFERENCES\s+["`]?([a-zA-Z0-9_]+)["`]?/i
      );
      if (fkLine) {
        fkEdges.push({ from: tableId, to: sanitizeId(fkLine[2]), col: fkLine[1] });
        continue;
      }
      if (/^(UNIQUE|CHECK|INDEX|KEY)\b/i.test(part)) {
        unconvertible.push(`${tableName}: ${part}`);
        continue;
      }

      const colMatch = part.match(/^["`]?([a-zA-Z0-9_]+)["`]?\s+([a-zA-Z0-9_]+(?:\([^)]*\))?)(.*)$/);
      if (colMatch) {
        const colName = colMatch[1];
        const colType = colMatch[2].replace(/\s+/g, '');
        const rest = colMatch[3] ?? '';
        const constraints: Array<'pk' | 'fk' | 'unique'> = [];
        if (/PRIMARY\s+KEY/i.test(rest)) constraints.push('pk');
        if (/\bUNIQUE\b/i.test(rest)) constraints.push('unique');
        const inlineRef = rest.match(/REFERENCES\s+["`]?([a-zA-Z0-9_]+)["`]?/i);
        if (inlineRef) {
          constraints.push('fk');
          fkEdges.push({ from: tableId, to: sanitizeId(inlineRef[1]), col: colName });
        }
        fields.push({ name: colName, type: colType, constraints });
      }
    }

    for (const f of fields) {
      if (tablePk.has(sanitizeId(f.name)) && !f.constraints.includes('pk')) {
        f.constraints.push('pk');
      }
      if (
        fkEdges.some((fk) => fk.from === tableId && sanitizeId(fk.col) === sanitizeId(f.name)) &&
        !f.constraints.includes('fk')
      ) {
        f.constraints.push('fk');
      }
    }

    ast.nodes.push({
      id: tableId,
      label: tableName,
      shape: 'rectangle',
      isEntity: true,
      fields,
      attrs: {},
    });
  }

  for (const fk of fkEdges) {
    if (ast.nodes.some((n) => n.id === fk.to)) {
      ast.edges.push({
        id: `${fk.from}__${fk.to}_${fk.col}`,
        source: fk.to,
        target: fk.from,
        operator: '1--*',
        label: fk.col,
        attrs: {},
      });
    } else {
      unconvertible.push(`Unresolved FK target '${fk.to}' from '${fk.from}.${fk.col}'.`);
    }
  }

  if (ast.nodes.length === 0) {
    warnings.push('No CREATE TABLE statements found. Make sure statements end with a semicolon.');
  }

  return {
    title: fallbackTitle,
    docMd: `# ${fallbackTitle}\n\nER diagram generated from SQL DDL.\n`,
    dsl: ast.nodes.length > 0 ? formatDsl(ast) : undefined,
    format: 'sql',
    warnings,
    unconvertible,
  };
}

export function importDrawioXml(xml: string, fallbackTitle = 'Imported draw.io'): ImportResult {
  const warnings: string[] = [];
  const unconvertible: string[] = [];
  const ast: DiagramAst = {
    kind: 'flowchart',
    title: fallbackTitle,
    direction: 'right',
    nodes: [],
    edges: [],
    groups: [],
  };

  const cellRegex = /<mxCell\b([^>]*?)(?:\/>|>[\s\S]*?<\/mxCell>)/gi;
  let match: RegExpExecArray | null;
  const getAttr = (attrs: string, name: string): string | undefined => {
    const m = attrs.match(new RegExp(`${name}="([^"]*)"`, 'i'));
    return m ? m[1] : undefined;
  };
  const decode = (s: string) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/<[^>]+>/g, '')
      .trim();

  while ((match = cellRegex.exec(xml)) !== null) {
    const attrs = match[1];
    const id = getAttr(attrs, 'id');
    if (!id || id === '0' || id === '1') continue;
    const isVertex = getAttr(attrs, 'vertex') === '1';
    const isEdge = getAttr(attrs, 'edge') === '1';
    const val = decode(getAttr(attrs, 'value') ?? id);
    const style = getAttr(attrs, 'style') ?? '';

    if (isVertex) {
      let shape: (typeof ast.nodes)[number]['shape'] = 'rectangle';
      if (style.includes('rhombus')) shape = 'diamond';
      else if (style.includes('ellipse')) shape = 'ellipse';
      else if (style.includes('cylinder')) shape = 'cylinder';
      else if (style.includes('cloud')) shape = 'cloud';
      else if (style.includes('rounded=1')) shape = 'rounded';
      ast.nodes.push({ id: sanitizeId(id), label: val || id, shape, attrs: {} });
    } else if (isEdge) {
      const src = getAttr(attrs, 'source');
      const tgt = getAttr(attrs, 'target');
      if (src && tgt) {
        ast.edges.push({
          id: sanitizeId(id),
          source: sanitizeId(src),
          target: sanitizeId(tgt),
          operator: style.includes('dashed=1') ? '-->' : '->',
          label: val && val !== id ? val : undefined,
          attrs: {},
        });
      } else {
        unconvertible.push(`Edge cell '${id}' missing source or target.`);
      }
    }
  }

  if (ast.nodes.length === 0) {
    warnings.push('No vertex mxCell elements found in draw.io XML.');
  }

  return {
    title: fallbackTitle,
    docMd: `# ${fallbackTitle}\n\nImported from draw.io XML.\n`,
    dsl: ast.nodes.length > 0 ? formatDsl(ast) : undefined,
    format: 'drawio',
    warnings,
    unconvertible,
  };
}

export function importTerraformHcl(hcl: string, fallbackTitle = 'Terraform Architecture'): ImportResult {
  const warnings: string[] = [];
  const unconvertible: string[] = [];
  const ast: DiagramAst = {
    kind: 'architecture',
    title: fallbackTitle,
    direction: 'right',
    nodes: [],
    edges: [],
    groups: [],
  };

  const iconForResource = (type: string): string | undefined => {
    if (type.includes('lambda')) return 'aws/lambda';
    if (type.includes('api_gateway') || type.includes('apigateway')) return 'aws/api-gateway';
    if (type.includes('cloudfront')) return 'aws/cloudfront';
    if (type.includes('lb') || type.includes('alb')) return 'aws/load-balancer';
    if (type.includes('db_instance') || type.includes('rds')) return 'aws/rds';
    if (type.includes('dynamodb')) return 'aws/dynamodb';
    if (type.includes('sqs')) return 'aws/sqs';
    if (type.includes('sns')) return 'aws/sns';
    if (type.includes('kinesis')) return 'aws/kinesis';
    if (type.includes('s3_bucket')) return 'aws/s3';
    if (type.includes('instance')) return 'aws/ec2';
    if (type.includes('cloud_run')) return 'gcp/cloud-run';
    if (type.includes('pubsub')) return 'gcp/pubsub';
    if (type.includes('bigquery')) return 'gcp/bigquery';
    if (type.includes('spanner')) return 'gcp/spanner';
    if (type.includes('kubernetes')) return 'k8s/cluster';
    return 'generic/service';
  };

  const resRegex = /resource\s+"([a-zA-Z0-9_]+)"\s+"([a-zA-Z0-9_]+)"\s*\{([\s\S]*?)\n\}/g;
  const blocks: Array<{ fullRef: string; id: string; body: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = resRegex.exec(hcl)) !== null) {
    const [, type, name, body] = match;
    const id = sanitizeId(`${type}_${name}`);
    blocks.push({ fullRef: `${type}.${name}`, id, body });
    ast.nodes.push({
      id,
      label: name,
      shape: 'icon',
      icon: iconForResource(type),
      attrs: { resource: type },
    });
  }

  for (const b of blocks) {
    for (const target of blocks) {
      if (target.id === b.id) continue;
      if (b.body.includes(target.fullRef)) {
        ast.edges.push({
          id: `${b.id}__${target.id}`,
          source: b.id,
          target: target.id,
          operator: '->',
          label: 'refs',
          attrs: {},
        });
      }
    }
  }

  if (blocks.length === 0) {
    warnings.push('No Terraform resource blocks detected.');
  } else {
    warnings.push('Terraform import is heuristic and inspects top-level resource references only.');
  }

  return {
    title: fallbackTitle,
    docMd: `# ${fallbackTitle}\n\nArchitecture generated from Terraform HCL.\n`,
    dsl: blocks.length > 0 ? formatDsl(ast) : undefined,
    format: 'terraform',
    warnings,
    unconvertible,
  };
}

export function importJsonDocument(raw: string, fallbackTitle = 'Imported JSON'): ImportResult {
  const warnings: string[] = [];
  const unconvertible: string[] = [];
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.dsl === 'string') {
      const check = parseDsl(parsed.dsl);
      if (check.errors.length > 0) {
        warnings.push(...check.errors.map((e) => `Line ${e.line}: ${e.message}`));
      }
      return {
        title: typeof parsed.title === 'string' ? parsed.title : fallbackTitle,
        docMd: typeof parsed.docMd === 'string' ? parsed.docMd : `# ${fallbackTitle}\n`,
        dsl: parsed.dsl,
        format: 'json',
        warnings,
        unconvertible,
      };
    }
    if (Array.isArray(parsed.nodes)) {
      const ast: DiagramAst = {
        kind: (parsed.kind as DiagramKind) || 'flowchart',
        title: typeof parsed.title === 'string' ? parsed.title : fallbackTitle,
        direction: parsed.direction === 'down' ? 'down' : 'right',
        nodes: parsed.nodes.map((n: Record<string, unknown>, idx: number) => ({
          id: sanitizeId(String(n.id ?? `node_${idx}`)),
          label: String(n.label ?? n.id ?? `Node ${idx + 1}`),
          shape: (String(n.shape ?? 'rectangle') as DiagramAst['nodes'][number]['shape']),
          attrs: {},
        })),
        edges: Array.isArray(parsed.edges)
          ? parsed.edges.map((e: Record<string, unknown>, idx: number) => ({
              id: sanitizeId(String(e.id ?? `edge_${idx}`)),
              source: sanitizeId(String(e.source ?? '')),
              target: sanitizeId(String(e.target ?? '')),
              operator: '->',
              label: e.label ? String(e.label) : undefined,
              attrs: {},
            }))
          : [],
        groups: [],
      };
      return {
        title: ast.title,
        docMd: `# ${ast.title}\n\nImported from JSON graph.\n`,
        dsl: formatDsl(ast),
        format: 'json',
        warnings,
        unconvertible,
      };
    }
    unconvertible.push('JSON did not contain a Draftloom DSL or { nodes, edges } graph.');
    return {
      title: fallbackTitle,
      docMd: `# ${fallbackTitle}\n\n\`\`\`json\n${raw.slice(0, 4000)}\n\`\`\`\n`,
      format: 'json',
      warnings,
      unconvertible,
    };
  } catch (err) {
    return {
      title: fallbackTitle,
      docMd: '',
      format: 'json',
      warnings: [],
      unconvertible: [`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
}
