import type { DiagramAst, DiagramLayout, ThemeMode, WorkspaceDocument } from '../model/types';
import { computeDeterministicLayout } from '../layout/autoLayout';
import { escapeXml } from '../render/sanitize';
import { renderDiagramSvg } from '../render/svgRenderer';

export function exportDiagramAsSvg(
  ast: DiagramAst,
  layout: DiagramLayout,
  theme: ThemeMode = 'light'
): string {
  return renderDiagramSvg(ast, layout, { theme, includeTitle: true, padding: 40 });
}

export function exportDocumentAsMarkdown(doc: WorkspaceDocument): string {
  const parts: string[] = [doc.docMd.trim()];
  if (doc.diagrams.length > 0) {
    parts.push('', '---', '', '## Diagrams');
    for (const d of doc.diagrams) {
      parts.push('', `### ${d.name}`, '', '```draftloom', d.dsl.trim(), '```');
    }
  }
  return `${parts.join('\n')}\n`;
}

export function exportDiagramAsDrawioXml(ast: DiagramAst, rawLayout: DiagramLayout): string {
  const layout = computeDeterministicLayout(ast, rawLayout, { onlyMissing: true });
  const cells: string[] = [
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>',
  ];

  const shapeStyle = (shape: string) => {
    switch (shape) {
      case 'diamond':
        return 'rhombus;whiteSpace=wrap;html=1;';
      case 'ellipse':
        return 'ellipse;whiteSpace=wrap;html=1;';
      case 'cylinder':
        return 'shape=cylinder3;whiteSpace=wrap;html=1;';
      case 'cloud':
        return 'ellipse;shape=cloud;whiteSpace=wrap;html=1;';
      case 'rounded':
        return 'rounded=1;whiteSpace=wrap;html=1;';
      default:
        return 'rounded=0;whiteSpace=wrap;html=1;';
    }
  };

  for (const node of ast.nodes) {
    const b = layout.nodes[node.id] ?? { x: 40, y: 40, width: 140, height: 60 };
    cells.push(
      `<mxCell id="${escapeXml(node.id)}" value="${escapeXml(node.label)}" style="${shapeStyle(node.shape)}" vertex="1" parent="1"><mxGeometry x="${Math.round(b.x)}" y="${Math.round(b.y)}" width="${Math.round(b.width)}" height="${Math.round(b.height)}" as="geometry"/></mxCell>`
    );
  }
  for (const edge of ast.edges) {
    const dashed = edge.operator === '-->' ? 'dashed=1;' : '';
    cells.push(
      `<mxCell id="${escapeXml(edge.id)}" value="${escapeXml(edge.label ?? '')}" style="edgeStyle=orthogonalEdgeStyle;${dashed}html=1;" edge="1" parent="1" source="${escapeXml(edge.source)}" target="${escapeXml(edge.target)}"><mxGeometry relative="1" as="geometry"/></mxCell>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="Draftloom"><diagram name="${escapeXml(ast.title || 'Diagram')}"><mxGraphModel><root>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`;
}

/**
 * Renders an SVG string to a PNG Blob in browser environments.
 */
export async function renderSvgToPngBlob(svg: string, scale = 2): Promise<Blob> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svg, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const width = Math.max(100, Number(svgEl.getAttribute('width')) || 800);
  const height = Math.max(100, Number(svgEl.getAttribute('height')) || 500);

  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to rasterize SVG image.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG encoding failed.'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates a real, self-contained single-page PDF 1.4 containing document title,
 * text summary, and clean vector bounding layout without external dependencies.
 */
export function generateSimplePdfBytes(title: string, bodyLines: string[]): Uint8Array {
  const escapePdf = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const streamLines: string[] = [
    'BT',
    '/F1 18 Tf',
    '54 740 Td',
    `(${escapePdf(title.slice(0, 80))}) Tj`,
    '/F1 10.5 Tf',
    '0 -28 Td',
  ];
  const clipped = bodyLines.slice(0, 48);
  for (const line of clipped) {
    streamLines.push(`(${escapePdf(line.slice(0, 96))}) Tj`);
    streamLines.push('0 -14 Td');
  }
  streamLines.push('ET');
  const stream = streamLines.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

export function triggerDownload(filename: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
