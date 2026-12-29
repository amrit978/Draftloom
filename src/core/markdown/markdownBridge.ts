import { sanitizeHtml } from '../render/sanitize';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineMdToHtml(line: string): string {
  return escapeHtml(line)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
}

/**
 * Converts a subset of GitHub-Flavoured Markdown to safe HTML for TipTap loading.
 * Source mode always preserves the exact raw doc.md bytes.
 */
export function markdownToHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fence = line.match(/^```(\w*)/);
    if (fence) {
      const lang = fence[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // closing fence
      out.push(
        `<pre><code class="language-${escapeHtml(lang)}">${escapeHtml(codeLines.join('\n'))}</code></pre>`
      );
      continue;
    }

    // Headings
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      const lvl = h[1].length;
      out.push(`<h${lvl}>${inlineMdToHtml(h[2])}</h${lvl}>`);
      i++;
      continue;
    }

    // Blockquote / Callout
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote><p>${inlineMdToHtml(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|/.test(lines[i + 1])) {
      const parseRow = (row: string) =>
        row
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      const th = headers.map((c) => `<th><p>${inlineMdToHtml(c)}</p></th>`).join('');
      const trs = rows
        .map(
          (r) => `<tr>${r.map((c) => `<td><p>${inlineMdToHtml(c)}</p></td>`).join('')}</tr>`
        )
        .join('');
      out.push(`<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`);
      continue;
    }

    // Task list
    if (/^[-*]\s+\[[ xX]\]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+\[[ xX]\]\s+/.test(lines[i])) {
        const m = lines[i].match(/^[-*]\s+\[([ xX])\]\s+(.*)$/)!;
        const checked = m[1].toLowerCase() === 'x';
        items.push(
          `<li data-type="taskItem" data-checked="${checked}"><label><input type="checkbox"${checked ? ' checked="checked"' : ''}><span></span></label><div><p>${inlineMdToHtml(m[2])}</p></div></li>`
        );
        i++;
      }
      out.push(`<ul data-type="taskList">${items.join('')}</ul>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li><p>${inlineMdToHtml(lines[i].replace(/^[-*]\s+/, ''))}</p></li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      out.push('<hr>');
      i++;
      continue;
    }

    out.push(`<p>${inlineMdToHtml(line)}</p>`);
    i++;
  }

  return sanitizeHtml(out.join('\n'));
}

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = () => Array.from(el.childNodes).map(nodeToMarkdown).join('');

  switch (tag) {
    case 'h1':
      return `# ${children().trim()}\n\n`;
    case 'h2':
      return `## ${children().trim()}\n\n`;
    case 'h3':
      return `### ${children().trim()}\n\n`;
    case 'p':
      return `${children()}\n\n`;
    case 'strong':
    case 'b':
      return `**${children()}**`;
    case 'em':
    case 'i':
      return `*${children()}*`;
    case 'code':
      if (el.parentElement?.tagName.toLowerCase() === 'pre') return el.textContent ?? '';
      return `\`${el.textContent ?? ''}\``;
    case 'pre': {
      const codeEl = el.querySelector('code');
      const cls = codeEl?.className ?? '';
      const langMatch = cls.match(/language-([a-zA-Z0-9_-]+)/);
      const lang = langMatch ? langMatch[1] : '';
      return `\`\`\`${lang}\n${(codeEl?.textContent ?? el.textContent ?? '').replace(/\n$/, '')}\n\`\`\`\n\n`;
    }
    case 'blockquote': {
      const text = children().trim().replace(/\n\n+/g, '\n');
      return (
        text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n') + '\n\n'
      );
    }
    case 'ul': {
      if (el.getAttribute('data-type') === 'taskList') {
        return (
          Array.from(el.children)
            .map((li) => {
              const checked = li.getAttribute('data-checked') === 'true';
              const txt = Array.from(li.childNodes)
                .filter((c) => !(c instanceof HTMLElement && c.tagName.toLowerCase() === 'label'))
                .map(nodeToMarkdown)
                .join('')
                .trim();
              return `- [${checked ? 'x' : ' '}] ${txt}`;
            })
            .join('\n') + '\n\n'
        );
      }
      return (
        Array.from(el.children)
          .map((li) => `- ${nodeToMarkdown(li).trim()}`)
          .join('\n') + '\n\n'
      );
    }
    case 'ol':
      return (
        Array.from(el.children)
          .map((li, idx) => `${idx + 1}. ${nodeToMarkdown(li).trim()}`)
          .join('\n') + '\n\n'
      );
    case 'table': {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((cell) => cell.textContent?.trim() ?? '')
      );
      if (rows.length === 0) return '';
      const header = `| ${rows[0].join(' | ')} |`;
      const sep = `| ${rows[0].map(() => '---').join(' | ')} |`;
      const body = rows.slice(1).map((r) => `| ${r.join(' | ')} |`);
      return [header, sep, ...body].join('\n') + '\n\n';
    }
    case 'hr':
      return '---\n\n';
    case 'a':
      return `[${children()}](${el.getAttribute('href') ?? ''})`;
    case 'br':
      return '\n';
    default:
      return children();
  }
}

export function htmlToMarkdown(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return nodeToMarkdown(parsed.body).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function extractWikilinks(md: string): string[] {
  const links: string[] = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const raw = m[1].trim();
    if (!raw.startsWith('diagram:')) links.push(raw);
  }
  return Array.from(new Set(links));
}

export function extractDiagramEmbeds(md: string): string[] {
  const ids: string[] = [];
  const re = /\[\[diagram:([a-zA-Z0-9_-]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    ids.push(m[1]);
  }
  return Array.from(new Set(ids));
}
