import { describe, expect, it } from 'vitest';
import { parseDsl } from '../src/core/dsl';
import {
  exportDiagramAsDrawioXml,
  exportDiagramAsSvg,
  exportDocumentAsMarkdown,
  generateSimplePdfBytes,
} from '../src/core/export/exporters';
import {
  importDrawioXml,
  importJsonDocument,
  importMarkdown,
  importMermaid,
  importSqlDdl,
  importTerraformHcl,
} from '../src/core/import/importers';
import { createEmptyLayout } from '../src/core/model/types';
import { sanitizeSvg } from '../src/core/render/sanitize';

describe('Importers, exporters, and SVG sanitization', () => {
  it('converts Mermaid flowchart and reports unconvertible directives', () => {
    const res = importMermaid(`flowchart LR
  A[Client] --> B[API]
  B -.->|async| C[(DB)]
  classDef hot fill:#f00`);
    expect(res.dsl).toBeDefined();
    expect(parseDsl(res.dsl!).errors).toEqual([]);
    expect(res.unconvertible.length).toBe(1);
  });

  it('converts SQL DDL into ER DSL with PK/FK relationships', () => {
    const res = importSqlDdl(`
      CREATE TABLE users (
        id uuid PRIMARY KEY,
        email text UNIQUE
      );
      CREATE TABLE invoices (
        id uuid PRIMARY KEY,
        user_id uuid REFERENCES users(id)
      );
    `);
    expect(res.format).toBe('sql');
    expect(res.dsl).toBeDefined();
    const parsed = parseDsl(res.dsl!);
    expect(parsed.errors).toEqual([]);
    expect(parsed.ast?.kind).toBe('er');
    expect(parsed.ast?.edges).toHaveLength(1);
  });

  it('converts Markdown, JSON, draw.io XML, and Terraform HCL', () => {
    const md = importMarkdown('# Hello\n```mermaid\nflowchart TD\nA --> B\n```');
    expect(md.title).toBe('Hello');
    expect(md.dsl).toBeDefined();

    const json = importJsonDocument(JSON.stringify({ kind: 'flowchart', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ source: 'a', target: 'b' }] }));
    expect(parseDsl(json.dsl!).errors).toEqual([]);

    const drawio = importDrawioXml(`<mxfile><diagram><mxGraphModel><root><mxCell id="2" value="Web" vertex="1"/><mxCell id="3" value="DB" style="shape=cylinder;" vertex="1"/><mxCell id="4" edge="1" source="2" target="3"/></root></mxGraphModel></diagram></mxfile>`);
    expect(parseDsl(drawio.dsl!).errors).toEqual([]);

    const tf = importTerraformHcl(`resource "aws_lambda_function" "api" {\n  role = aws_rds_instance.main\n}\nresource "aws_rds_instance" "main" {\n  engine = "postgres"\n}`);
    expect(parseDsl(tf.dsl!).errors).toEqual([]);
  });

  it('exports SVG, draw.io XML, Markdown, and PDF bytes', () => {
    const ast = parseDsl(`diagram architecture "Test"\na "Client" [icon: generic/client]\nb "DB" [icon: aws/rds]\na -> b : "SQL"`).ast!;
    const svg = exportDiagramAsSvg(ast, createEmptyLayout(), 'light');
    expect(svg).toContain('<svg');
    expect(svg).toContain('Client');

    const xml = exportDiagramAsDrawioXml(ast, createEmptyLayout());
    expect(xml).toContain('<mxfile');

    const pdf = generateSimplePdfBytes('Test Spec', ['Line 1', 'Line 2']);
    expect(new TextDecoder().decode(pdf.slice(0, 8))).toBe('%PDF-1.4');

    const md = exportDocumentAsMarkdown({
      meta: {
        schemaVersion: 1,
        id: '1',
        slug: 'test',
        title: 'Test',
        folderId: null,
        starred: false,
        isTemplate: false,
        trashed: false,
        tags: [],
        createdAt: '',
        updatedAt: '',
      },
      docMd: '# Test',
      diagrams: [{ id: 'd1', name: 'Main', dsl: 'diagram flowchart "D"\na -> b', layout: createEmptyLayout() }],
      assets: [],
      contentHash: 'abc',
    });
    expect(md).toContain('```draftloom');
  });

  it('sanitizes dangerous SVG scripts and event handlers', () => {
    const dirty = `<svg><script>alert(1)</script><rect onclick="evil()" width="10" height="10"/><foreignObject><div>bad</div></foreignObject></svg>`;
    const clean = sanitizeSvg(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('foreignObject');
  });
});
