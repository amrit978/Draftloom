import getStroke from 'perfect-freehand';
import type {
  DiagramAst,
  DiagramLayout,
  DiagramNode,
  FreehandStroke,
  NodeLayout,
  ThemeMode,
} from '../model/types';
import { getIconById } from '../icons/catalog';
import { computeDeterministicLayout } from '../layout/autoLayout';
import {
  ELBOW_CORNER_RADIUS,
  buildElbowPoints,
  buildRoundedPolylinePath,
  pickBestFaces,
} from './roundedPath';
import { escapeXml } from './sanitize';

export interface SvgPalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  groupBg: string;
  edge: string;
  badgeBg: string;
  badgeText: string;
  stickyBg: string;
  stickyBorder: string;
}

export function getSvgPalette(theme: ThemeMode = 'light'): SvgPalette {
  switch (theme) {
    case 'dark':
      return {
        bg: '#131716',
        surface: '#212725',
        surfaceAlt: '#1A1F1E',
        ink: '#ECE9E2',
        muted: '#A6AFA9',
        border: '#495450',
        accent: '#47C7B1',
        groupBg: '#19211F',
        edge: '#9FB0AA',
        badgeBg: '#273A35',
        badgeText: '#8CE2D3',
        stickyBg: '#3A3420',
        stickyBorder: '#B49A42',
      };
    case 'high-contrast':
      return {
        bg: '#000000',
        surface: '#000000',
        surfaceAlt: '#141414',
        ink: '#FFFFFF',
        muted: '#E6E6E6',
        border: '#FFFFFF',
        accent: '#FFD829',
        groupBg: '#0A0A0A',
        edge: '#FFFFFF',
        badgeBg: '#FFD829',
        badgeText: '#000000',
        stickyBg: '#2A2200',
        stickyBorder: '#FFD829',
      };
    case 'colorblind':
      return {
        bg: '#FAF9F6',
        surface: '#FFFFFF',
        surfaceAlt: '#F0F3F7',
        ink: '#1A1E24',
        muted: '#454F59',
        border: '#5E6C7A',
        accent: '#0072B2',
        groupBg: '#EEF4FA',
        edge: '#2C3E50',
        badgeBg: '#E6F2FA',
        badgeText: '#005587',
        stickyBg: '#FFF4D6',
        stickyBorder: '#E69F00',
      };
    default:
      return {
        bg: '#FAF9F6',
        surface: '#FFFFFF',
        surfaceAlt: '#F2EFE9',
        ink: '#1B201E',
        muted: '#4F5854',
        border: '#7C857F',
        accent: '#0E6B5C',
        groupBg: '#F1F4F2',
        edge: '#3D4743',
        badgeBg: '#E4F1EE',
        badgeText: '#0B5347',
        stickyBg: '#FCF4CE',
        stickyBorder: '#B59B3B',
      };
  }
}

export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q']
  );
  d.push('Z');
  return d.join(' ');
}

function strokeToPath(s: FreehandStroke): string {
  const normalized = s.points.map(([x, y, p]) => [x, y, p ?? 0.5]);
  const outline = getStroke(normalized, {
    size: s.size,
    thinning: 0.45,
    smoothing: 0.5,
    streamline: 0.5,
  });
  return getSvgPathFromStroke(outline);
}

function dashArrayForStyle(lineStyle?: string): string | undefined {
  if (lineStyle === 'dashed') return '7 4';
  if (lineStyle === 'dotted') return '2 4';
  return undefined;
}

function renderShapeSvg(
  node: DiagramNode,
  box: NodeLayout,
  palette: SvgPalette
): string {
  const { x, y, width: w, height: h } = box;
  const fill = box.style?.fill ?? (node.shape === 'sticky' ? palette.stickyBg : palette.surface);
  const stroke =
    box.style?.stroke ?? (node.shape === 'sticky' ? palette.stickyBorder : palette.border);
  const strokeWidth = box.style?.strokeWidth ?? (node.shape === 'frame' ? 1.5 : 1.8);
  const textColor = box.style?.textColor ?? palette.ink;
  const dash = dashArrayForStyle(box.style?.lineStyle ?? (node.shape === 'frame' ? 'dashed' : undefined));
  const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
  const rot = box.rotation ? ` transform="rotate(${box.rotation} ${x + w / 2} ${y + h / 2})"` : '';
  const vertical = box.style?.textOrientation === 'vertical';

  const labelText = (cx: number, cy: number, color = textColor, fontSize = box.style?.fontSize ?? 13) => {
    if (vertical) {
      return `<text x="${cx}" y="${cy}" fill="${color}" font-family="Segoe UI, system-ui, sans-serif" font-size="${fontSize}" font-weight="500" text-anchor="middle" dominant-baseline="central" writing-mode="tb">${escapeXml(node.label)}</text>`;
    }
    const maxChars = Math.max(10, Math.floor((w - 18) / (fontSize * 0.56)));
    const words = node.label.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      if ((current + ' ' + word).trim().length <= maxChars) {
        current = (current + ' ' + word).trim();
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    const shown = lines.slice(0, 3);
    const lineH = fontSize + 4;
    const startY = cy - ((shown.length - 1) * lineH) / 2;
    return shown
      .map(
        (ln, idx) =>
          `<text x="${cx}" y="${startY + idx * lineH}" fill="${color}" font-family="Segoe UI, system-ui, sans-serif" font-size="${fontSize}" font-weight="500" text-anchor="middle" dominant-baseline="central">${escapeXml(ln)}</text>`
      )
      .join('');
  };

  // ER Entity table box
  if (node.isEntity) {
    const headerH = 34;
    const rows = (node.fields ?? [])
      .map((f, idx) => {
        const ry = y + headerH + idx * 24;
        const badge = f.constraints.length
          ? `<text x="${x + w - 10}" y="${ry + 15}" fill="${palette.accent}" font-family="Cascadia Code, monospace" font-size="10" font-weight="700" text-anchor="end">${escapeXml(f.constraints.join(' ').toUpperCase())}</text>`
          : '';
        return `<line x1="${x}" y1="${ry}" x2="${x + w}" y2="${ry}" stroke="${palette.border}" stroke-width="0.7" opacity="0.5"/>
          <text x="${x + 10}" y="${ry + 15}" fill="${textColor}" font-family="Cascadia Code, monospace" font-size="11.5">${escapeXml(f.name)}</text>
          <text x="${x + w * 0.56}" y="${ry + 15}" fill="${palette.muted}" font-family="Cascadia Code, monospace" font-size="10.5">${escapeXml(f.type)}</text>
          ${badge}`;
      })
      .join('');
    return `<g${rot}>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      <rect x="${x}" y="${y}" width="${w}" height="${headerH}" rx="6" fill="${palette.badgeBg}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      <rect x="${x}" y="${y + headerH - 6}" width="${w}" height="6" fill="${palette.badgeBg}"/>
      <text x="${x + 10}" y="${y + 21}" fill="${palette.badgeText}" font-family="Segoe UI, system-ui, sans-serif" font-size="13" font-weight="700">${escapeXml(node.label)}</text>
      ${rows}
    </g>`;
  }

  // Icon node
  if (node.icon || node.shape === 'icon') {
    const iconDef = getIconById(node.icon ?? box.iconId);
    const iconColor = box.style?.stroke ?? iconDef?.accent ?? palette.accent;
    const iconBoxSize = Math.min(w, h) * 0.58;
    const ix = x + (w - iconBoxSize) / 2;
    const iy = y + 6;
    const body = iconDef
      ? `<svg x="${ix}" y="${iy}" width="${iconBoxSize}" height="${iconBoxSize}" viewBox="0 0 32 32" color="${iconColor}">${iconDef.svgBody}</svg>`
      : `<rect x="${ix}" y="${iy}" width="${iconBoxSize}" height="${iconBoxSize}" rx="6" fill="${palette.badgeBg}" stroke="${iconColor}" stroke-width="1.6"/>`;
    return `<g${rot}>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${palette.border}" stroke-width="1.2"/>
      ${body}
      ${labelText(x + w / 2, y + h - 14, textColor, 11.5)}
    </g>`;
  }

  switch (node.shape) {
    case 'rounded':
      return `<g${rot}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
    case 'ellipse':
      return `<g${rot}><ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
    case 'diamond':
      return `<g${rot}><polygon points="${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
    case 'triangle':
      return `<g${rot}><polygon points="${x + w / 2},${y} ${x + w},${y + h} ${x},${y + h}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h * 0.66)}</g>`;
    case 'parallelogram': {
      const skew = Math.min(24, w * 0.16);
      return `<g${rot}><polygon points="${x + skew},${y} ${x + w},${y} ${x + w - skew},${y + h} ${x},${y + h}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
    }
    case 'hexagon': {
      const inset = Math.min(26, w * 0.18);
      return `<g${rot}><polygon points="${x + inset},${y} ${x + w - inset},${y} ${x + w},${y + h / 2} ${x + w - inset},${y + h} ${x + inset},${y + h} ${x},${y + h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
    }
    case 'cylinder': {
      const ry = Math.min(14, h * 0.18);
      return `<g${rot}>
        <path d="M ${x} ${y + ry} L ${x} ${y + h - ry} A ${w / 2} ${ry} 0 0 0 ${x + w} ${y + h - ry} L ${x + w} ${y + ry}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <ellipse cx="${x + w / 2}" cy="${y + ry}" rx="${w / 2}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        ${labelText(x + w / 2, y + h / 2 + ry * 0.3)}
      </g>`;
    }
    case 'cloud':
      return `<g${rot}>
        <path d="M ${x + w * 0.24} ${y + h * 0.78} C ${x + w * 0.04} ${y + h * 0.78} ${x + w * 0.02} ${y + h * 0.44} ${x + w * 0.2} ${y + h * 0.38} C ${x + w * 0.24} ${y + h * 0.1} ${x + w * 0.56} ${y + h * 0.08} ${x + w * 0.64} ${y + h * 0.26} C ${x + w * 0.82} ${y + h * 0.18} ${x + w * 0.96} ${y + h * 0.36} ${x + w * 0.88} ${y + h * 0.52} C ${x + w * 0.98} ${y + h * 0.66} ${x + w * 0.9} ${y + h * 0.78} ${x + w * 0.76} ${y + h * 0.78} Z" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>
        ${labelText(x + w / 2, y + h * 0.54)}
      </g>`;
    case 'document':
      return `<g${rot}>
        <path d="M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h - 14} Q ${x + w * 0.75} ${y + h - 26} ${x + w / 2} ${y + h - 10} T ${x} ${y + h - 10} Z" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        ${labelText(x + w / 2, y + h * 0.44)}
      </g>`;
    case 'queue':
      return `<g${rot}>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <line x1="${x + w * 0.25}" y1="${y}" x2="${x + w * 0.25}" y2="${y + h}" stroke="${stroke}" stroke-width="1" opacity="0.5"/>
        <line x1="${x + w * 0.75}" y1="${y}" x2="${x + w * 0.75}" y2="${y + h}" stroke="${stroke}" stroke-width="1" opacity="0.5"/>
        ${labelText(x + w / 2, y + h / 2)}
      </g>`;
    case 'actor': {
      const cx = x + w / 2;
      return `<g${rot}>
        <circle cx="${cx}" cy="${y + 18}" r="11" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <line x1="${cx}" y1="${y + 29}" x2="${cx}" y2="${y + 58}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <line x1="${cx - 18}" y1="${y + 40}" x2="${cx + 18}" y2="${y + 40}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <line x1="${cx}" y1="${y + 58}" x2="${cx - 16}" y2="${y + 78}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        <line x1="${cx}" y1="${y + 58}" x2="${cx + 16}" y2="${y + 78}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
        ${labelText(cx, y + h - 10, textColor, 12)}
      </g>`;
    }
    case 'text':
      return `<g${rot}>${labelText(x + w / 2, y + h / 2)}</g>`;
    case 'sticky':
      return `<g${rot}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>${labelText(x + w / 2, y + h / 2)}</g>`;
    case 'frame':
      return `<g${rot}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${palette.groupBg}" fill-opacity="0.5" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-dasharray="6 4"/><text x="${x + 12}" y="${y + 20}" fill="${palette.muted}" font-family="Segoe UI, system-ui, sans-serif" font-size="12" font-weight="600">${escapeXml(node.label)}</text></g>`;
    default:
      return `<g${rot}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dashAttr}/>${labelText(x + w / 2, y + h / 2)}</g>`;
  }
}

export function renderDiagramSvg(
  ast: DiagramAst,
  rawLayout: DiagramLayout,
  options: { theme?: ThemeMode; padding?: number; maxWidth?: number; includeTitle?: boolean } = {}
): string {
  const palette = getSvgPalette(options.theme ?? 'light');
  const layout = computeDeterministicLayout(ast, rawLayout, { onlyMissing: true });
  const pad = options.padding ?? 36;

  // Include extra canvas-only nodes if present
  const allNodes: DiagramNode[] = [...ast.nodes];
  if (layout.extraNodes) {
    for (const extra of Object.values(layout.extraNodes)) {
      if (!allNodes.some((n) => n.id === extra.id)) allNodes.push(extra);
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const grow = (x: number, y: number, w: number, h: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  };

  for (const grp of ast.groups) {
    const b = layout.groups[grp.id];
    if (b) grow(b.x, b.y, b.width, b.height);
  }
  for (const node of allNodes) {
    const b = layout.nodes[node.id];
    if (b) grow(b.x, b.y, b.width, b.height);
  }
  if (ast.kind === 'sequence') {
    const seqBottom = 160 + ast.edges.length * 52;
    maxY = Math.max(maxY, seqBottom);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 480;
    maxY = 260;
  }

  const vx = minX - pad;
  const vy = minY - pad - (options.includeTitle && ast.title ? 24 : 0);
  const vw = Math.max(240, maxX - minX + pad * 2);
  const vh = Math.max(160, maxY - minY + pad * 2 + (options.includeTitle && ast.title ? 24 : 0));

  const out: string[] = [];
  const widthAttr = options.maxWidth ? ` width="${options.maxWidth}"` : ` width="${vw}"`;
  const heightAttr = options.maxWidth
    ? ` height="${Math.round((vh / vw) * options.maxWidth)}"`
    : ` height="${vh}"`;

  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg"${widthAttr}${heightAttr} viewBox="${vx} ${vy} ${vw} ${vh}" role="img" aria-label="${escapeXml(ast.title || ast.kind + ' diagram')}">`
  );
  out.push(`<defs>
    <marker id="dl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 9 5 L 0 9 z" fill="${palette.edge}"/>
    </marker>
    <marker id="dl-arrow-start" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 9 1 L 1 5 L 9 9 z" fill="${palette.edge}"/>
    </marker>
  </defs>`);
  out.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${palette.bg}"/>`);

  if (options.includeTitle && ast.title) {
    out.push(
      `<text x="${vx + pad}" y="${vy + 26}" fill="${palette.ink}" font-family="Segoe UI, system-ui, sans-serif" font-size="16" font-weight="700">${escapeXml(ast.title)}</text>`
    );
  }

  // Groups / swimlanes
  for (const grp of ast.groups) {
    const b = layout.groups[grp.id];
    if (!b) continue;
    if (grp.isLane) {
      out.push(
        `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="4" fill="${palette.groupBg}" stroke="${palette.border}" stroke-width="1.4"/>`
      );
      out.push(
        `<rect x="${b.x}" y="${b.y}" width="38" height="${b.height}" fill="${palette.badgeBg}" stroke="${palette.border}" stroke-width="1.2"/>`
      );
      out.push(
        `<text x="${b.x + 19}" y="${b.y + b.height / 2}" fill="${palette.badgeText}" font-family="Segoe UI, system-ui, sans-serif" font-size="12" font-weight="700" text-anchor="middle" transform="rotate(-90 ${b.x + 19} ${b.y + b.height / 2})">${escapeXml(grp.label)}</text>`
      );
    } else {
      out.push(
        `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="8" fill="${palette.groupBg}" stroke="${palette.border}" stroke-width="1.3" stroke-dasharray="6 4"/>`
      );
      out.push(
        `<text x="${b.x + 12}" y="${b.y + 20}" fill="${palette.muted}" font-family="Segoe UI, system-ui, sans-serif" font-size="12" font-weight="600">${escapeXml(grp.label)}</text>`
      );
    }
  }

  // Sequence lifelines
  if (ast.kind === 'sequence') {
    const endY = maxY - 12;
    for (const node of allNodes) {
      const b = layout.nodes[node.id];
      if (!b) continue;
      const cx = b.x + b.width / 2;
      out.push(
        `<line x1="${cx}" y1="${b.y + b.height}" x2="${cx}" y2="${endY}" stroke="${palette.border}" stroke-width="1.4" stroke-dasharray="5 5"/>`
      );
    }
  }

  // Edges
  if (ast.kind === 'sequence') {
    ast.edges.forEach((edge, idx) => {
      const sb = layout.nodes[edge.source];
      const tb = layout.nodes[edge.target];
      if (!sb || !tb) return;
      const y = 178 + idx * 50;
      const x1 = sb.x + sb.width / 2;
      const x2 = tb.x + tb.width / 2;
      const dashed = edge.operator === '-->' ? ' stroke-dasharray="6 4"' : '';
      const markerEnd = edge.operator === '--' ? '' : ' marker-end="url(#dl-arrow)"';
      out.push(
        `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${palette.edge}" stroke-width="1.7"${dashed}${markerEnd}/>`
      );
      if (edge.label) {
        out.push(
          `<text x="${(x1 + x2) / 2}" y="${y - 8}" fill="${palette.ink}" font-family="Segoe UI, system-ui, sans-serif" font-size="11.5" text-anchor="middle">${escapeXml(edge.label)}</text>`
        );
      }
    });
  } else {
    for (const edge of ast.edges) {
      const sb = layout.nodes[edge.source];
      const tb = layout.nodes[edge.target];
      if (!sb || !tb) continue;
      const sx = sb.x + sb.width / 2;
      const sy = sb.y + sb.height / 2;
      const tx = tb.x + tb.width / 2;
      const ty = tb.y + tb.height / 2;
      const horizontal = Math.abs(tx - sx) >= Math.abs(ty - sy);
      const x1 = horizontal ? (tx >= sx ? sb.x + sb.width : sb.x) : sx;
      const y1 = horizontal ? sy : ty >= sy ? sb.y + sb.height : sb.y;
      const x2 = horizontal ? (tx >= sx ? tb.x : tb.x + tb.width) : tx;
      const y2 = horizontal ? ty : ty >= sy ? tb.y : tb.y + tb.height;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const d = horizontal
        ? `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`
        : `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
      const isCard = edge.operator.includes('--') && (edge.operator.includes('1') || edge.operator.includes('*'));
      const dashed = edge.operator === '-->' ? ' stroke-dasharray="6 4"' : '';
      const markerStart = edge.operator === '<->' ? ' marker-start="url(#dl-arrow-start)"' : '';
      const markerEnd =
        edge.operator === '--' || isCard ? '' : ' marker-end="url(#dl-arrow)"';
      const el = layout.edges[edge.id];
      const strokeColor = el?.stroke ?? palette.edge;
      out.push(
        `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${el?.strokeWidth ?? 1.7}"${dashed}${markerStart}${markerEnd}/>`
      );
      if (isCard) {
        const [leftCard, rightCard] = edge.operator.split('--');
        out.push(
          `<text x="${x1 + (x2 >= x1 ? 10 : -10)}" y="${y1 - 6}" fill="${palette.accent}" font-family="Cascadia Code, monospace" font-size="11" font-weight="700" text-anchor="middle">${escapeXml(leftCard)}</text>`
        );
        out.push(
          `<text x="${x2 + (x2 >= x1 ? -10 : 10)}" y="${y2 - 6}" fill="${palette.accent}" font-family="Cascadia Code, monospace" font-size="11" font-weight="700" text-anchor="middle">${escapeXml(rightCard)}</text>`
        );
      }
      if (edge.label) {
        const tw = Math.max(40, edge.label.length * 6.5 + 12);
        out.push(
          `<rect x="${mx - tw / 2}" y="${my - 10}" width="${tw}" height="20" rx="4" fill="${palette.surface}" stroke="${palette.border}" stroke-width="0.7"/>`
        );
        out.push(
          `<text x="${mx}" y="${my + 4}" fill="${palette.ink}" font-family="Segoe UI, system-ui, sans-serif" font-size="11" text-anchor="middle">${escapeXml(edge.label)}</text>`
        );
      }
    }
  }

  // Nodes
  for (const node of allNodes) {
    const b = layout.nodes[node.id];
    if (!b || b.hidden) continue;
    out.push(renderShapeSvg(node, b, palette));
  }

  // Freehand strokes
  for (const stroke of layout.strokes) {
    const path = strokeToPath(stroke);
    if (path) {
      out.push(`<path d="${path}" fill="${escapeXml(stroke.color)}" opacity="0.92"/>`);
    }
  }

  // Standalone free lines & arrows (supports rounded elbow, arc curve, and straight)
  for (const line of layout.freeLines ?? []) {
    const stroke = escapeXml(line.color ?? palette.edge);
    const sw = line.strokeWidth ?? 1.8;
    const dash = dashArrayForStyle(line.lineStyle);
    const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
    const marker = line.kind === 'arrow' ? ' marker-end="url(#dl-arrow)"' : '';
    const route = line.route ?? (line.kind === 'arrow' ? 'orthogonal' : 'straight');
    const bend = line.bendOffset ?? 0;

    let d: string;
    if (route === 'orthogonal') {
      const faces = pickBestFaces(
        { x: line.x1, y: line.y1, width: 1, height: 1 },
        { x: line.x2, y: line.y2, width: 1, height: 1 }
      );
      const pts = buildElbowPoints(line.x1, line.y1, line.x2, line.y2, faces.sourceFace, faces.targetFace, bend);
      d = buildRoundedPolylinePath(pts, ELBOW_CORNER_RADIUS);
    } else if (route === 'smooth') {
      const mx = (line.x1 + line.x2) / 2;
      const my = (line.y1 + line.y2) / 2;
      const dx = line.x2 - line.x1;
      const dy = line.y2 - line.y1;
      const len = Math.hypot(dx, dy) || 1;
      const cx = mx - (dy / len) * (bend || Math.min(48, len * 0.18));
      const cy = my + (dx / len) * (bend || Math.min(48, len * 0.18));
      d = `M ${line.x1} ${line.y1} Q ${cx} ${cy} ${line.x2} ${line.y2}`;
    } else {
      d = `M ${line.x1} ${line.y1} L ${line.x2} ${line.y2}`;
    }

    out.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dashAttr}${marker}/>`
    );
  }

  out.push('</svg>');
  return out.join('\n');
}
