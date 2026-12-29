import {
  type DiagramAst,
  type DiagramDirection,
  type DiagramEdge,
  type DiagramGroup,
  type DiagramKind,
  type DiagramNode,
  type DslError,
  type EdgeOperator,
  type EntityField,
  type ParseResult,
  type ShapeKind,
} from '../model/types';
import { tokenizeDsl, type Token } from './lexer';

const VALID_KINDS: ReadonlySet<string> = new Set([
  'flowchart',
  'architecture',
  'sequence',
  'er',
  'bpmn',
]);

const VALID_SHAPES: ReadonlySet<string> = new Set([
  'rectangle',
  'rounded',
  'ellipse',
  'diamond',
  'triangle',
  'parallelogram',
  'hexagon',
  'cylinder',
  'cloud',
  'document',
  'queue',
  'actor',
  'sticky',
  'text',
  'icon',
  'image',
  'frame',
]);

const VALID_CONSTRAINTS: ReadonlySet<string> = new Set(['pk', 'fk', 'unique']);

function defaultShapeForKind(kind: DiagramKind, attrs: Record<string, string>): ShapeKind {
  if (attrs.shape && VALID_SHAPES.has(attrs.shape)) {
    return attrs.shape as ShapeKind;
  }
  if (attrs.icon) {
    return 'icon';
  }
  switch (kind) {
    case 'sequence':
      return 'actor';
    case 'bpmn':
      return 'rounded';
    case 'er':
      return 'rectangle';
    case 'architecture':
      return 'rounded';
    default:
      return 'rectangle';
  }
}

export function parseDsl(source: string): ParseResult {
  const { tokens, errors: lexErrors } = tokenizeDsl(source);
  const errors: DslError[] = [...lexErrors];
  let pos = 0;

  const peek = (offset = 0): Token => {
    const idx = Math.min(pos + offset, tokens.length - 1);
    return tokens[idx];
  };

  const advance = (): Token => {
    const tok = tokens[Math.min(pos, tokens.length - 1)];
    if (pos < tokens.length - 1) pos++;
    return tok;
  };

  const skipNewlines = () => {
    while (peek().kind === 'newline') advance();
  };

  const consumeToLineEnd = () => {
    while (peek().kind !== 'newline' && peek().kind !== 'eof' && peek().kind !== 'rbrace') {
      advance();
    }
  };

  const parseAttrs = (): Record<string, string> => {
    const attrs: Record<string, string> = {};
    if (peek().kind !== 'lbracket') return attrs;
    const open = advance();
    let first = true;
    while (peek().kind !== 'rbracket' && peek().kind !== 'eof' && peek().kind !== 'newline') {
      if (!first) {
        if (peek().kind === 'comma') {
          advance();
        } else {
          errors.push({
            line: peek().line,
            column: peek().column,
            message: `Expected ',' or ']' in attribute list, found '${peek().value || peek().kind}'.`,
          });
          break;
        }
      }
      first = false;
      if (peek().kind === 'rbracket') break;
      const keyTok = peek();
      if (keyTok.kind !== 'ident' && keyTok.kind !== 'string') {
        errors.push({
          line: keyTok.line,
          column: keyTok.column,
          message: `Expected attribute key, found '${keyTok.value || keyTok.kind}'.`,
        });
        break;
      }
      advance();
      if (peek().kind !== 'colon') {
        errors.push({
          line: peek().line,
          column: peek().column,
          message: `Expected ':' after attribute key '${keyTok.value}'.`,
        });
        break;
      }
      advance();
      const valTok = peek();
      if (valTok.kind === 'ident' || valTok.kind === 'string' || valTok.kind === 'number') {
        advance();
        attrs[keyTok.value] = valTok.value;
      } else {
        errors.push({
          line: valTok.line,
          column: valTok.column,
          message: `Expected value for attribute '${keyTok.value}'.`,
        });
        break;
      }
    }
    if (peek().kind === 'rbracket') {
      advance();
    } else {
      errors.push({
        line: open.line,
        column: open.column,
        message: `Unclosed attribute list '['.`,
      });
    }
    return attrs;
  };

  skipNewlines();

  if (peek().kind === 'eof') {
    return {
      ast: null,
      errors: [
        ...errors,
        { line: 1, column: 1, message: "Empty diagram. Expected 'diagram <kind> [title]'." },
      ],
    };
  }

  let kind: DiagramKind = 'flowchart';
  let title = '';
  let direction: DiagramDirection = 'right';

  const headerTok = peek();
  if (headerTok.kind === 'ident' && headerTok.value === 'diagram') {
    advance();
    const kindTok = peek();
    if (kindTok.kind !== 'ident' || !VALID_KINDS.has(kindTok.value)) {
      errors.push({
        line: kindTok.line,
        column: kindTok.column,
        message: `Invalid diagram kind '${kindTok.value || 'missing'}'. Expected one of: flowchart, architecture, sequence, er, bpmn.`,
      });
      if (kindTok.kind === 'ident') advance();
    } else {
      kind = kindTok.value as DiagramKind;
      advance();
    }
    if (peek().kind === 'string') {
      title = advance().value;
    } else if (peek().kind === 'ident') {
      const parts: string[] = [];
      while (peek().kind === 'ident') parts.push(advance().value);
      title = parts.join(' ');
    }
    if (peek().kind !== 'newline' && peek().kind !== 'eof') {
      errors.push({
        line: peek().line,
        column: peek().column,
        message: `Unexpected token '${peek().value}' on diagram header line.`,
      });
      consumeToLineEnd();
    }
  } else {
    errors.push({
      line: headerTok.line,
      column: headerTok.column,
      message: `Expected 'diagram <kind> [title]' on the first line, found '${headerTok.value || headerTok.kind}'.`,
    });
  }

  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  const groups: DiagramGroup[] = [];
  const edgeIdCounts = new Map<string, number>();

  const ensureNode = (
    id: string,
    label?: string,
    attrs?: Record<string, string>,
    groupId?: string,
    isEntity?: boolean,
    fields?: EntityField[]
  ): DiagramNode => {
    const existing = nodeMap.get(id);
    if (existing) {
      if (label !== undefined && label !== '') existing.label = label;
      if (attrs && Object.keys(attrs).length > 0) {
        existing.attrs = { ...existing.attrs, ...attrs };
        if (attrs.icon) existing.icon = attrs.icon;
        if (attrs.shape && VALID_SHAPES.has(attrs.shape)) {
          existing.shape = attrs.shape as ShapeKind;
        } else if (attrs.icon) {
          existing.shape = 'icon';
        }
      }
      if (groupId && !existing.groupId) existing.groupId = groupId;
      if (isEntity) existing.isEntity = true;
      if (fields) existing.fields = fields;
      return existing;
    }
    const mergedAttrs = attrs ? { ...attrs } : {};
    const node: DiagramNode = {
      id,
      label: label !== undefined ? label : id,
      shape: defaultShapeForKind(kind, mergedAttrs),
      icon: mergedAttrs.icon,
      groupId,
      attrs: mergedAttrs,
      isEntity,
      fields,
    };
    nodeMap.set(id, node);
    return node;
  };

  const makeEdgeId = (source: string, target: string): string => {
    const base = `${source}__${target}`;
    const count = edgeIdCounts.get(base) ?? 0;
    edgeIdCounts.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  };

  const parseEntity = (parentGroupId?: string, parentGroup?: DiagramGroup) => {
    const kw = advance(); // 'entity'
    const idTok = peek();
    if (idTok.kind !== 'ident') {
      errors.push({
        line: idTok.line,
        column: idTok.column,
        message: `Expected entity identifier after 'entity'.`,
      });
      consumeToLineEnd();
      return;
    }
    const id = advance().value;
    let label = id;
    if (peek().kind === 'string') {
      label = advance().value;
    }
    const attrs = parseAttrs();
    skipNewlines();
    if (peek().kind !== 'lbrace') {
      errors.push({
        line: kw.line,
        column: kw.column,
        message: `Expected '{' to open entity '${id}'.`,
      });
      return;
    }
    advance(); // '{'
    const fields: EntityField[] = [];
    while (peek().kind !== 'rbrace' && peek().kind !== 'eof') {
      skipNewlines();
      if (peek().kind === 'rbrace' || peek().kind === 'eof') break;
      const nameTok = peek();
      if (nameTok.kind !== 'ident' && nameTok.kind !== 'string') {
        errors.push({
          line: nameTok.line,
          column: nameTok.column,
          message: `Expected field name inside entity '${id}'.`,
        });
        consumeToLineEnd();
        continue;
      }
      const fieldName = advance().value;
      const typeTok = peek();
      let fieldType = 'string';
      if (typeTok.kind === 'ident' || typeTok.kind === 'string') {
        fieldType = advance().value;
      } else {
        errors.push({
          line: typeTok.line,
          column: typeTok.column,
          message: `Expected field type for '${id}.${fieldName}'.`,
        });
      }
      const constraints: Array<'pk' | 'fk' | 'unique'> = [];
      while (peek().kind === 'ident') {
        const cTok = peek();
        if (VALID_CONSTRAINTS.has(cTok.value.toLowerCase())) {
          constraints.push(cTok.value.toLowerCase() as 'pk' | 'fk' | 'unique');
          advance();
        } else {
          errors.push({
            line: cTok.line,
            column: cTok.column,
            message: `Unknown field constraint '${cTok.value}'. Use pk, fk, or unique.`,
          });
          advance();
        }
      }
      fields.push({ name: fieldName, type: fieldType, constraints });
      if (peek().kind !== 'newline' && peek().kind !== 'rbrace' && peek().kind !== 'eof') {
        consumeToLineEnd();
      }
      skipNewlines();
    }
    if (peek().kind === 'rbrace') {
      advance();
    } else {
      errors.push({
        line: kw.line,
        column: kw.column,
        message: `Unclosed entity block '${id}'. Missing '}'.`,
      });
    }
    ensureNode(id, label, attrs, parentGroupId, true, fields);
    if (parentGroup && !parentGroup.nodeIds.includes(id)) {
      parentGroup.nodeIds.push(id);
    }
  };

  const parseGroup = (parentGroupId?: string) => {
    const kw = advance(); // 'group' | 'lane'
    const isLane = kw.value === 'lane';
    const idTok = peek();
    if (idTok.kind !== 'ident') {
      errors.push({
        line: idTok.line,
        column: idTok.column,
        message: `Expected identifier after '${kw.value}'.`,
      });
      consumeToLineEnd();
      return;
    }
    const id = advance().value;
    let label = id;
    if (peek().kind === 'string') {
      label = advance().value;
    }
    const attrs = parseAttrs();
    skipNewlines();
    if (peek().kind !== 'lbrace') {
      errors.push({
        line: peek().line,
        column: peek().column,
        message: `Expected '{' to open ${kw.value} '${id}'.`,
      });
      return;
    }
    advance(); // '{'
    const group: DiagramGroup = {
      id,
      label,
      isLane,
      parentGroupId,
      nodeIds: [],
      attrs,
    };
    groups.push(group);

    while (peek().kind !== 'rbrace' && peek().kind !== 'eof') {
      skipNewlines();
      if (peek().kind === 'rbrace' || peek().kind === 'eof') break;
      parseStatement(id, group);
    }
    if (peek().kind === 'rbrace') {
      advance();
    } else {
      errors.push({
        line: kw.line,
        column: kw.column,
        message: `Unclosed ${kw.value} block '${id}'. Missing '}'.`,
      });
    }
  };

  const parseStatement = (parentGroupId?: string, parentGroup?: DiagramGroup) => {
    skipNewlines();
    const tok = peek();
    if (tok.kind === 'eof' || tok.kind === 'rbrace') return;

    if (tok.kind === 'ident' && tok.value === 'direction') {
      advance();
      const dirTok = peek();
      if (dirTok.kind === 'ident' && (dirTok.value === 'right' || dirTok.value === 'down')) {
        direction = dirTok.value;
        advance();
      } else {
        errors.push({
          line: dirTok.line,
          column: dirTok.column,
          message: `Invalid direction '${dirTok.value || 'missing'}'. Expected 'right' or 'down'.`,
        });
      }
      consumeToLineEnd();
      return;
    }

    if (tok.kind === 'ident' && (tok.value === 'group' || tok.value === 'lane')) {
      parseGroup(parentGroupId);
      return;
    }

    if (tok.kind === 'ident' && tok.value === 'entity') {
      parseEntity(parentGroupId, parentGroup);
      return;
    }

    if (tok.kind !== 'ident') {
      errors.push({
        line: tok.line,
        column: tok.column,
        message: `Expected statement (node, edge, group, lane, entity, or direction), found '${tok.value || tok.kind}'.`,
      });
      consumeToLineEnd();
      return;
    }

    const firstId = advance().value;

    // Edge statement: id op target {, target} [: label] [attrs]
    if (peek().kind === 'op') {
      const op = advance().value as EdgeOperator;
      const targets: string[] = [];
      if (peek().kind !== 'ident') {
        errors.push({
          line: peek().line,
          column: peek().column,
          message: `Expected target node identifier after '${op}'.`,
        });
        consumeToLineEnd();
        return;
      }
      targets.push(advance().value);
      while (peek().kind === 'comma') {
        advance();
        if (peek().kind !== 'ident') {
          errors.push({
            line: peek().line,
            column: peek().column,
            message: `Expected target identifier after ','.`,
          });
          break;
        }
        targets.push(advance().value);
      }

      let edgeLabel: string | undefined;
      if (peek().kind === 'colon') {
        advance();
        if (peek().kind === 'string') {
          edgeLabel = advance().value;
        } else {
          const labelParts: string[] = [];
          while (
            peek().kind !== 'lbracket' &&
            peek().kind !== 'newline' &&
            peek().kind !== 'eof' &&
            peek().kind !== 'rbrace'
          ) {
            labelParts.push(advance().value);
          }
          edgeLabel = labelParts.join(' ').trim();
        }
      }

      const attrs = parseAttrs();
      ensureNode(firstId, undefined, undefined, parentGroupId);
      if (parentGroup && !parentGroup.nodeIds.includes(firstId)) {
        parentGroup.nodeIds.push(firstId);
      }
      for (const target of targets) {
        ensureNode(target, undefined, undefined, parentGroupId);
        if (parentGroup && !parentGroup.nodeIds.includes(target)) {
          parentGroup.nodeIds.push(target);
        }
        edges.push({
          id: makeEdgeId(firstId, target),
          source: firstId,
          target,
          operator: op,
          label: edgeLabel,
          attrs,
        });
      }
      if (peek().kind !== 'newline' && peek().kind !== 'eof' && peek().kind !== 'rbrace') {
        errors.push({
          line: peek().line,
          column: peek().column,
          message: `Unexpected token '${peek().value}' after edge statement.`,
        });
        consumeToLineEnd();
      }
      return;
    }

    // Node statement: id [label] [attrs]
    let label: string | undefined;
    if (peek().kind === 'string') {
      label = advance().value;
    } else if (peek().kind === 'ident') {
      const labelParts: string[] = [];
      while (peek().kind === 'ident') {
        labelParts.push(advance().value);
      }
      label = labelParts.join(' ');
    }
    const attrs = parseAttrs();
    ensureNode(firstId, label, attrs, parentGroupId);
    if (parentGroup && !parentGroup.nodeIds.includes(firstId)) {
      parentGroup.nodeIds.push(firstId);
    }

    if (peek().kind !== 'newline' && peek().kind !== 'eof' && peek().kind !== 'rbrace') {
      errors.push({
        line: peek().line,
        column: peek().column,
        message: `Unexpected token '${peek().value}' after node '${firstId}'.`,
      });
      consumeToLineEnd();
    }
  };

  while (peek().kind !== 'eof') {
    skipNewlines();
    if (peek().kind === 'eof') break;
    if (peek().kind === 'rbrace') {
      errors.push({
        line: peek().line,
        column: peek().column,
        message: `Unexpected closing brace '}'.`,
      });
      advance();
      continue;
    }
    parseStatement();
  }

  const ast: DiagramAst = {
    kind,
    title,
    direction,
    nodes: Array.from(nodeMap.values()),
    edges,
    groups,
  };

  return { ast: errors.length === 0 ? ast : null, errors };
}
