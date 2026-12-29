import { describe, expect, it } from 'vitest';
import {
  extractDiagramEmbeds,
  extractWikilinks,
  htmlToMarkdown,
  markdownToHtml,
} from '../src/core/markdown/markdownBridge';

describe('Markdown bridge and wikilinks', () => {
  it('round-trips headings, lists, checklists, tables, and code blocks', () => {
    const md = `# Title

## Section

- [x] Done item
- [ ] Open item

| A | B |
| --- | --- |
| 1 | 2 |

\`\`\`sql
SELECT 1;
\`\`\``;
    const html = markdownToHtml(md);
    const round = htmlToMarkdown(html);
    expect(round).toContain('# Title');
    expect(round).toContain('## Section');
    expect(round).toContain('- [x] Done item');
    expect(round).toContain('| A | B |');
    expect(round).toContain('```sql');
  });

  it('extracts wikilinks separately from diagram embeds', () => {
    const md = 'See [[Orders-ER-Schema]] and [[Checkout-Sequence-Flow]] plus [[diagram:arch-main]].';
    expect(extractWikilinks(md)).toEqual(['Orders-ER-Schema', 'Checkout-Sequence-Flow']);
    expect(extractDiagramEmbeds(md)).toEqual(['arch-main']);
  });
});
