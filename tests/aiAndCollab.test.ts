import { describe, expect, it } from 'vitest';
import {
  computeLineDiff,
  extractDslFromResponse,
  prepareFolderContext,
  scrubSecrets,
  validateAiDsl,
} from '../src/core/ai/engine';
import { createLanInvite, mergeLwwMap, parseLanInvite } from '../src/core/collab/lanCollab';

describe('AI context filtering and LAN collab primitives', () => {
  it('filters .gitignore files and redacts secrets before cloud calls', () => {
    const ctx = prepareFolderContext([
      { path: 'src/index.ts', content: 'export const ok = true;' },
      { path: '.env.local', content: 'OPENAI_API_KEY=sk-1234567890abcdefghij' },
      { path: 'node_modules/pkg/index.js', content: 'module.exports = {}' },
      { path: 'src/config.ts', content: 'const k = "sk-1234567890abcdefghij";' },
    ]);
    expect(ctx.included).toHaveLength(2);
    expect(ctx.skipped).toHaveLength(2);
    expect(ctx.redactions).toBe(1);
    expect(ctx.included[1].content).toContain('[REDACTED_SECRET]');
    expect(scrubSecrets('AIzaSyD1234567890abcdefghij').redactions).toBe(1);
  });

  it('extracts, validates, and diffs DSL proposals', () => {
    const raw = '```draftloom\ndiagram flowchart "AI"\na "In"\nb "Out"\na -> b\n```';
    const dsl = extractDslFromResponse(raw);
    expect(validateAiDsl(dsl).valid).toBe(true);
    const diff = computeLineDiff('diagram flowchart "Old"\na -> b', dsl);
    expect(diff.some((d) => d.kind === 'add')).toBe(true);
    expect(diff.some((d) => d.kind === 'remove')).toBe(true);
  });

  it('round-trips encrypted LAN invite codes and merges CRDT LWW maps', () => {
    const invite = createLanInvite('192.168.1.42', 14820);
    const parsed = parseLanInvite(invite.code);
    expect(parsed?.roomId).toBe(invite.roomId);
    expect(parsed?.hostAddress).toBe('192.168.1.42');
    expect(parsed?.port).toBe(14820);
    expect(parseLanInvite('bad-code')).toBeNull();

    const merged = mergeLwwMap(
      { a: { value: 'local', timestamp: 10, peerId: 'p1' } },
      {
        a: { value: 'remote', timestamp: 12, peerId: 'p2' },
        b: { value: 'new', timestamp: 5, peerId: 'p2' },
      }
    );
    expect(merged.a.value).toBe('remote');
    expect(merged.b.value).toBe('new');
  });
});
