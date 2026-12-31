import { describe, expect, it } from 'vitest';
import {
  extractDiagramLabels,
  formatDsl,
  parseDsl,
  patchAddEdge,
  patchAddNode,
  patchDeleteNode,
  patchMoveNodeToGroup,
  patchRenameNode,
} from '../src/core/dsl';
import { computeDeterministicLayout } from '../src/core/layout/autoLayout';
import { createEmptyLayout } from '../src/core/model/types';

describe('Draftloom DSL', () => {
  it('parses flowchart with branching edges and shapes', () => {
    const dsl = `diagram flowchart "Signup Flow"
direction right
start "Start" [shape: ellipse]
check "Valid?" [shape: diamond]
ok "Create User" [shape: rounded]
err "Reject" [shape: rounded]
start -> check
check -> ok, err : "branch"`;
    const res = parseDsl(dsl);
    expect(res.errors).toEqual([]);
    expect(res.ast?.kind).toBe('flowchart');
    expect(res.ast?.title).toBe('Signup Flow');
    expect(res.ast?.nodes).toHaveLength(4);
    expect(res.ast?.edges).toHaveLength(3);
    expect(res.ast?.edges[1].label).toBe('branch');
    expect(res.ast?.edges[2].target).toBe('err');
  });

  it('parses cloud architecture with groups and icons', () => {
    const dsl = `diagram architecture "Edge"
direction right
group vpc "VPC" {
  gw "API Gateway" [icon: aws/api-gateway]
  fn "Order Lambda" [icon: aws/lambda]
}
db "RDS" [icon: aws/rds]
gw -> fn : "Invoke"
fn --> db : "Async"`;
    const res = parseDsl(dsl);
    expect(res.errors).toEqual([]);
    expect(res.ast?.groups).toHaveLength(1);
    expect(res.ast?.groups[0].nodeIds).toContain('gw');
    expect(res.ast?.nodes.find((n) => n.id === 'fn')?.icon).toBe('aws/lambda');
    expect(res.ast?.edges[1].operator).toBe('-->');
  });

  it('parses sequence, ER, and BPMN swimlane diagrams', () => {
    const seq = parseDsl(`diagram sequence "Auth"\nuser "User"\napi "API"\nuser -> api : "Login"\napi --> user : "JWT"`);
    expect(seq.errors).toEqual([]);
    expect(seq.ast?.kind).toBe('sequence');

    const er = parseDsl(`diagram er "Orders"
entity users "users" {
  id uuid pk
  email text unique
}
entity orders "orders" {
  id uuid pk
  user_id uuid fk
}
users 1--* orders : "places"`);
    expect(er.errors).toEqual([]);
    expect(er.ast?.nodes[0].isEntity).toBe(true);
    expect(er.ast?.nodes[0].fields?.[0].constraints).toContain('pk');
    expect(er.ast?.edges[0].operator).toBe('1--*');

    const bpmn = parseDsl(`diagram bpmn "Review"
lane ops "Ops" {
  start "Alert" [shape: ellipse]
}
lane eng "Engineering" {
  fix "Fix" [shape: rounded]
}
start -> fix`);
    expect(bpmn.errors).toEqual([]);
    expect(bpmn.ast?.groups.every((g) => g.isLane)).toBe(true);
  });

  it('reports line-numbered errors for invalid DSL', () => {
    const res = parseDsl(`diagram unknown_kind "Bad"\na ->`);
    expect(res.ast).toBeNull();
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
    expect(res.errors[0].line).toBe(1);
    expect(res.errors[1].line).toBe(2);
  });

  it('round-trips through formatter and supports two-way patches', () => {
    const initial = `diagram flowchart "Demo"\ndirection right\na "Alpha"\nb "Beta"\na -> b : "go"\n`;
    let patched = patchAddNode(initial, { id: 'c', label: 'Gamma', shape: 'cylinder' });
    patched = patchRenameNode(patched, 'a', 'Alpha Prime');
    patched = patchAddEdge(patched, { source: 'b', target: 'c', label: 'store' });
    patched = patchMoveNodeToGroup(patched, 'c', null);
    patched = patchDeleteNode(patched, 'z_nonexistent');

    const parsed = parseDsl(patched);
    expect(parsed.errors).toEqual([]);
    const formatted = formatDsl(parsed.ast!);
    const reparsed = parseDsl(formatted);
    expect(reparsed.errors).toEqual([]);
    expect(extractDiagramLabels(formatted)).toContain('Alpha Prime');
    expect(extractDiagramLabels(formatted)).toContain('Gamma');
  });

  it('preserves manual node coordinates across re-parses', () => {
    const layout = createEmptyLayout();
    layout.nodes['a'] = { x: 420, y: 260, width: 164, height: 68 };

    const updated = parseDsl(`diagram flowchart "Pos"\na "A Renamed"\nb "B"\nc "C"\na -> b\nb -> c`).ast!;
    const nextLayout = computeDeterministicLayout(updated, layout, { onlyMissing: true });
    expect(nextLayout.nodes['a'].x).toBe(420);
    expect(nextLayout.nodes['a'].y).toBe(260);
    expect(nextLayout.nodes['c']).toBeDefined();
  });

  it('round-trips blank shape labels cleanly without falling back to node id', () => {
    const dsl = `diagram flowchart "Blank"\nrectangle "" [shape: rectangle]\nellipse "" [shape: ellipse]\n`;
    const parsed = parseDsl(dsl);
    expect(parsed.errors).toEqual([]);
    expect(parsed.ast?.nodes[0].label).toBe('');
    expect(parsed.ast?.nodes[1].label).toBe('');
    const formatted = formatDsl(parsed.ast!);
    expect(formatted).toContain('rectangle ""');
    const reparsed = parseDsl(formatted);
    expect(reparsed.ast?.nodes[0].label).toBe('');
  });
});
