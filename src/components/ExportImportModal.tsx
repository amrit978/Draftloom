import { useEffect, useState } from 'react';
import { Download, FolderDown, Upload } from 'lucide-react';
import { getBackend } from '../backend';
import {
  exportDiagramAsDrawioXml,
  exportDiagramAsSvg,
  exportDocumentAsMarkdown,
  generateSimplePdfBytes,
  renderSvgToPngBlob,
  triggerDownload,
} from '../core/export/exporters';
import {
  importDrawioXml,
  importJsonDocument,
  importMarkdown,
  importMermaid,
  importSqlDdl,
  importTerraformHcl,
  type ImportResult,
} from '../core/import/importers';
import { parseDsl } from '../core/dsl';
import { useAppStore } from '../store/useAppStore';
import { useEditorStore } from '../store/useEditorStore';
import { Modal } from './ui/Modal';

export function ExportImportModal() {
  const { activeModal, closeModal, theme, documents, refreshWorkspace, announce } = useAppStore();
  const { doc, activeDiagramId, lastValidAst, openDocument } = useEditorStore();
  const open = activeModal === 'export-import';

  const [tab, setTab] = useState<'export' | 'import'>(doc ? 'export' : 'import');
  const [importFormat, setImportFormat] = useState<ImportResult['format']>('mermaid');
  const [importText, setImportText] = useState('');
  const [importReport, setImportReport] = useState<ImportResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(doc ? 'export' : 'import');
      setStatusMessage(null);
    }
  }, [open, doc]);

  const activeDiagram = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];

  const handleExportSvg = () => {
    if (!lastValidAst || !activeDiagram) return;
    const svg = exportDiagramAsSvg(lastValidAst, activeDiagram.layout, theme);
    triggerDownload(`${activeDiagram.id}.svg`, svg, 'image/svg+xml;charset=utf-8');
    setStatusMessage(`Exported ${activeDiagram.id}.svg.`);
  };

  const handleExportPng = async () => {
    if (!lastValidAst || !activeDiagram) return;
    try {
      const svg = exportDiagramAsSvg(lastValidAst, activeDiagram.layout, theme);
      const blob = await renderSvgToPngBlob(svg, 2);
      triggerDownload(`${activeDiagram.id}.png`, blob, 'image/png');
      setStatusMessage(`Exported ${activeDiagram.id}.png (2x scale).`);
    } catch (err) {
      setStatusMessage(`PNG export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportMarkdown = () => {
    if (!doc) return;
    const md = exportDocumentAsMarkdown(doc);
    triggerDownload(`${doc.meta.slug}.md`, md, 'text/markdown;charset=utf-8');
    setStatusMessage(`Exported ${doc.meta.slug}.md.`);
  };

  const handleExportPdf = () => {
    if (!doc) return;
    const lines = [
      ...doc.docMd.split(/\r?\n/),
      '',
      ...(activeDiagram ? ['--- Diagram DSL ---', ...activeDiagram.dsl.split(/\r?\n/)] : []),
    ];
    const pdfBytes = generateSimplePdfBytes(doc.meta.title, lines);
    triggerDownload(`${doc.meta.slug}.pdf`, pdfBytes as BlobPart, 'application/pdf');
    setStatusMessage(`Exported ${doc.meta.slug}.pdf.`);
  };

  const handleExportDrawio = () => {
    if (!lastValidAst || !activeDiagram) return;
    const xml = exportDiagramAsDrawioXml(lastValidAst, activeDiagram.layout);
    triggerDownload(`${activeDiagram.id}.drawio`, xml, 'application/xml;charset=utf-8');
    setStatusMessage(`Exported ${activeDiagram.id}.drawio.`);
  };

  const handleBatchExport = async () => {
    const backend = getBackend();
    const bundle: Array<{ slug: string; title: string; markdown: string; svgs: string[] }> = [];
    for (const summary of documents.filter((d) => !d.trashed && !d.isTemplate)) {
      const full = await backend.getDocument(summary.id);
      if (!full) continue;
      const svgs = full.diagrams
        .map((dg) => {
          const parsed = parseDsl(dg.dsl);
          return parsed.ast ? exportDiagramAsSvg(parsed.ast, dg.layout, theme) : '';
        })
        .filter(Boolean);
      bundle.push({
        slug: full.meta.slug,
        title: full.meta.title,
        markdown: exportDocumentAsMarkdown(full),
        svgs,
      });
    }
    triggerDownload(
      'draftloom-workspace-export.json',
      JSON.stringify({ exportedAt: new Date().toISOString(), count: bundle.length, files: bundle }, null, 2),
      'application/json'
    );
    setStatusMessage(`Batch exported ${bundle.length} workspace file(s).`);
  };

  const handleRunImport = async () => {
    if (!importText.trim()) return;
    let result: ImportResult;
    switch (importFormat) {
      case 'markdown':
        result = importMarkdown(importText);
        break;
      case 'mermaid':
        result = importMermaid(importText);
        break;
      case 'json':
        result = importJsonDocument(importText);
        break;
      case 'drawio':
        result = importDrawioXml(importText);
        break;
      case 'sql':
        result = importSqlDdl(importText);
        break;
      case 'terraform':
        result = importTerraformHcl(importText);
        break;
    }
    setImportReport(result);
    if (!result.docMd && !result.dsl) return;
    const created = await getBackend().createDocument({
      title: result.title,
      docMd: result.docMd,
      initialDiagram: result.dsl ? { name: `${result.format} import`, dsl: result.dsl } : undefined,
    });
    await refreshWorkspace();
    announce(`Imported ${result.title} from ${result.format}.`);
    await openDocument(created.meta.id);
  };

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Import & Export"
      description="Export diagrams and docs locally, or import Mermaid, Markdown, JSON, draw.io, SQL DDL, and Terraform."
      widthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex gap-1 border-b pb-2" style={{ borderColor: 'var(--border)' }} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'export'}
            className="dl-btn text-xs"
            style={{
              background: tab === 'export' ? 'var(--bg-active)' : undefined,
              borderColor: tab === 'export' ? 'var(--accent)' : undefined,
            }}
            onClick={() => setTab('export')}
          >
            <Download size={13} aria-hidden="true" />
            Export
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'import'}
            className="dl-btn text-xs"
            style={{
              background: tab === 'import' ? 'var(--bg-active)' : undefined,
              borderColor: tab === 'import' ? 'var(--accent)' : undefined,
            }}
            onClick={() => setTab('import')}
          >
            <Upload size={13} aria-hidden="true" />
            Import
          </button>
        </div>

        {statusMessage && (
          <div
            className="p-2.5 rounded border text-xs"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
            role="status"
          >
            {statusMessage}
          </div>
        )}

        {tab === 'export' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              className="dl-card p-3 text-left"
              disabled={!lastValidAst}
              onClick={handleExportSvg}
            >
              <div className="font-semibold text-sm">SVG Vector</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Crisp vector diagram in active theme ({theme})
              </div>
            </button>
            <button
              type="button"
              className="dl-card p-3 text-left"
              disabled={!lastValidAst}
              onClick={() => void handleExportPng()}
            >
              <div className="font-semibold text-sm">PNG Image (2x)</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Rasterized high-DPI snapshot
              </div>
            </button>
            <button
              type="button"
              className="dl-card p-3 text-left"
              disabled={!doc}
              onClick={handleExportMarkdown}
            >
              <div className="font-semibold text-sm">Markdown (.md)</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Document prose plus fenced DSL blocks
              </div>
            </button>
            <button
              type="button"
              className="dl-card p-3 text-left"
              disabled={!doc}
              onClick={handleExportPdf}
            >
              <div className="font-semibold text-sm">PDF Document</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Self-contained offline PDF 1.4 export
              </div>
            </button>
            <button
              type="button"
              className="dl-card p-3 text-left"
              disabled={!lastValidAst}
              onClick={handleExportDrawio}
            >
              <div className="font-semibold text-sm">draw.io XML (.drawio)</div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Interchange format with node positions
              </div>
            </button>
            <button
              type="button"
              className="dl-card p-3 text-left"
              onClick={() => void handleBatchExport()}
            >
              <div className="font-semibold text-sm flex items-center gap-1.5">
                <FolderDown size={14} aria-hidden="true" />
                Batch export workspace
              </div>
              <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Bundle all non-trashed files as JSON (MD + SVG)
              </div>
            </button>
          </div>
        )}

        {tab === 'import' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="import-format" className="text-xs font-medium">
                Source format
              </label>
              <select
                id="import-format"
                className="dl-input text-xs"
                value={importFormat}
                onChange={(e) => setImportFormat(e.target.value as ImportResult['format'])}
              >
                <option value="mermaid">Mermaid (flowchart / sequence)</option>
                <option value="markdown">Markdown (.md)</option>
                <option value="sql">SQL DDL (CREATE TABLE to ER)</option>
                <option value="drawio">draw.io XML</option>
                <option value="json">JSON (Draftloom or graph)</option>
                <option value="terraform">Terraform HCL (heuristic)</option>
              </select>
              <label className="dl-btn text-xs cursor-pointer">
                Load file
                <input
                  type="file"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setImportText(await file.text());
                  }}
                />
              </label>
            </div>

            <label htmlFor="import-text" className="sr-only">
              Paste content to import
            </label>
            <textarea
              id="import-text"
              className="dl-input w-full font-mono text-xs"
              rows={8}
              placeholder={
                importFormat === 'sql'
                  ? 'CREATE TABLE users (id uuid PRIMARY KEY, email text UNIQUE);'
                  : importFormat === 'mermaid'
                    ? 'flowchart LR\n  A[Client] --> B[API]\n  B --> C[(Database)]'
                    : 'Paste source content or load a file above...'
              }
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="dl-btn dl-btn-primary"
                disabled={!importText.trim()}
                onClick={() => void handleRunImport()}
              >
                Convert &amp; create document
              </button>
            </div>

            {importReport && (
              <div className="dl-card p-3 space-y-1.5 text-xs">
                <div className="font-semibold">Conversion report</div>
                {importReport.warnings.map((w, idx) => (
                  <div key={idx} style={{ color: 'var(--warn)' }}>
                    Warning: {w}
                  </div>
                ))}
                {importReport.unconvertible.length > 0 && (
                  <div style={{ color: 'var(--danger)' }}>
                    <div className="font-medium">Could not convert:</div>
                    <ul className="list-disc pl-4 font-mono text-[11px]">
                      {importReport.unconvertible.map((u, idx) => (
                        <li key={idx}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {importReport.warnings.length === 0 && importReport.unconvertible.length === 0 && (
                  <div style={{ color: 'var(--accent)' }}>All elements converted cleanly.</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
