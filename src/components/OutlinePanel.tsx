import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ShapeKind } from '../core/model/types';
import { useEditorStore } from '../store/useEditorStore';

/**
 * Fully keyboard- and screen-reader-operable tree editor synced with the canvas.
 * Provides non-drag alternatives for creating, renaming, moving, connecting,
 * grouping, locking, and deleting diagram elements.
 */
export function OutlinePanel() {
  const {
    doc,
    activeDiagramId,
    lastValidAst,
    selectedNodeIds,
    setSelection,
    addNode,
    renameNode,
    deleteNodeById,
    deleteEdgeById,
    moveNodeByDelta,
    moveNodeToGroup,
    addEdge,
    addGroup,
    updateNodeLayout,
  } = useEditorStore();

  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeShape, setNewNodeShape] = useState<ShapeKind>('rounded');
  const [connectSource, setConnectSource] = useState('');
  const [connectTarget, setConnectTarget] = useState('');
  const [connectLabel, setConnectLabel] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');

  const activeDiagram = doc?.diagrams.find((d) => d.id === activeDiagramId) ?? doc?.diagrams[0];
  if (!activeDiagram || !lastValidAst) return null;

  return (
    <aside
      className="w-72 shrink-0 border-l flex flex-col overflow-hidden"
      style={{ background: 'var(--bg-chrome)', borderColor: 'var(--border)' }}
      aria-label="Diagram outline tree editor"
    >
      <div className="px-3 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 className="text-xs font-semibold">Outline ({lastValidAst.nodes.length} nodes)</h2>
        <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          Keyboard tree synced with canvas
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {/* Create Node */}
        <form
          className="dl-card p-2 space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newNodeLabel.trim()) return;
            addNode({ label: newNodeLabel.trim(), shape: newNodeShape });
            setNewNodeLabel('');
          }}
        >
          <div className="text-[11px] font-semibold">Add node</div>
          <label htmlFor="outline-node-label" className="sr-only">
            Node label
          </label>
          <input
            id="outline-node-label"
            className="dl-input w-full text-xs py-1"
            placeholder="Node label"
            value={newNodeLabel}
            onChange={(e) => setNewNodeLabel(e.target.value)}
          />
          <div className="flex gap-1">
            <label htmlFor="outline-node-shape" className="sr-only">
              Node shape
            </label>
            <select
              id="outline-node-shape"
              className="dl-input text-xs py-1 flex-1"
              value={newNodeShape}
              onChange={(e) => setNewNodeShape(e.target.value as ShapeKind)}
            >
              <option value="rectangle">Rectangle</option>
              <option value="rounded">Rounded</option>
              <option value="ellipse">Ellipse</option>
              <option value="diamond">Diamond</option>
              <option value="cylinder">Database</option>
              <option value="cloud">Cloud</option>
              <option value="queue">Queue</option>
              <option value="actor">Actor</option>
              <option value="document">Document</option>
              <option value="hexagon">Hexagon</option>
            </select>
            <button type="submit" className="dl-btn dl-btn-primary text-xs px-2" aria-label="Add node">
              <Plus size={12} aria-hidden="true" />
              Add
            </button>
          </div>
        </form>

        {/* Nodes list */}
        <div>
          <div className="text-[11px] font-semibold mb-1.5 px-1">Nodes &amp; entities</div>
          <ul className="space-y-1.5" role="tree" aria-label="Diagram nodes">
            {lastValidAst.nodes.map((node) => {
              const selected = selectedNodeIds.includes(node.id);
              const layout = activeDiagram.layout.nodes[node.id];
              const locked = Boolean(layout?.locked);
              return (
                <li
                  key={node.id}
                  role="treeitem"
                  aria-selected={selected}
                  className="dl-card p-2 space-y-1.5"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border)',
                    background: selected ? 'var(--bg-active)' : 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    {editingId === node.id ? (
                      <form
                        className="flex gap-1 flex-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameNode(node.id, editLabel.trim() || node.label);
                          setEditingId(null);
                        }}
                      >
                        <label htmlFor={`edit-node-${node.id}`} className="sr-only">
                          Edit label for {node.id}
                        </label>
                        <input
                          id={`edit-node-${node.id}`}
                          className="dl-input text-xs py-0.5 flex-1 min-w-0"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          autoFocus
                        />
                        <button type="submit" className="dl-btn dl-btn-primary text-xs px-2">
                          OK
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="text-left text-xs font-medium flex-1 truncate"
                        onClick={() => setSelection([node.id])}
                        onDoubleClick={() => {
                          setEditingId(node.id);
                          setEditLabel(node.label);
                        }}
                      >
                        {node.label || node.id}{' '}
                        <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          ({node.shape})
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="dl-btn dl-btn-ghost w-6 h-6 min-w-6 min-h-6 p-0 shrink-0"
                      aria-label={locked ? `Unlock ${node.label}` : `Lock ${node.label}`}
                      onClick={() => updateNodeLayout(node.id, { locked: !locked }, true)}
                    >
                      {locked ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      className="dl-btn dl-btn-ghost w-6 h-6 min-w-6 min-h-6 p-0 shrink-0"
                      aria-label={`Delete ${node.label}`}
                      style={{ color: 'var(--danger)' }}
                      onClick={() => deleteNodeById(node.id)}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Non-drag move & group controls */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      className="dl-btn text-[10px] h-6 px-1.5"
                      onClick={() => {
                        setEditingId(node.id);
                        setEditLabel(node.label);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="dl-btn w-6 h-6 p-0"
                      aria-label={`Move ${node.label} left`}
                      disabled={locked}
                      onClick={() => moveNodeByDelta(node.id, -24, 0)}
                    >
                      <ArrowLeft size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="dl-btn w-6 h-6 p-0"
                      aria-label={`Move ${node.label} right`}
                      disabled={locked}
                      onClick={() => moveNodeByDelta(node.id, 24, 0)}
                    >
                      <ArrowRight size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="dl-btn w-6 h-6 p-0"
                      aria-label={`Move ${node.label} up`}
                      disabled={locked}
                      onClick={() => moveNodeByDelta(node.id, 0, -24)}
                    >
                      <ArrowUp size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="dl-btn w-6 h-6 p-0"
                      aria-label={`Move ${node.label} down`}
                      disabled={locked}
                      onClick={() => moveNodeByDelta(node.id, 0, 24)}
                    >
                      <ArrowDown size={11} aria-hidden="true" />
                    </button>
                    {lastValidAst.groups.length > 0 && (
                      <select
                        aria-label={`Group for ${node.label}`}
                        className="dl-input text-[10px] py-0 px-1 h-6 max-w-28"
                        value={node.groupId ?? ''}
                        onChange={(e) => moveNodeToGroup(node.id, e.target.value || null)}
                      >
                        <option value="">No group</option>
                        {lastValidAst.groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Add connection without dragging */}
        <form
          className="dl-card p-2 space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!connectSource || !connectTarget || connectSource === connectTarget) return;
            addEdge(connectSource, connectTarget, undefined, connectLabel.trim() || undefined);
            setConnectLabel('');
          }}
        >
          <div className="text-[11px] font-semibold">Connect nodes</div>
          <label htmlFor="outline-edge-src" className="sr-only">
            Source node
          </label>
          <select
            id="outline-edge-src"
            className="dl-input w-full text-xs py-1"
            value={connectSource}
            onChange={(e) => setConnectSource(e.target.value)}
          >
            <option value="">From...</option>
            {lastValidAst.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
          <label htmlFor="outline-edge-tgt" className="sr-only">
            Target node
          </label>
          <select
            id="outline-edge-tgt"
            className="dl-input w-full text-xs py-1"
            value={connectTarget}
            onChange={(e) => setConnectTarget(e.target.value)}
          >
            <option value="">To...</option>
            {lastValidAst.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
          <label htmlFor="outline-edge-lbl" className="sr-only">
            Edge label
          </label>
          <input
            id="outline-edge-lbl"
            className="dl-input w-full text-xs py-1"
            placeholder="Optional label"
            value={connectLabel}
            onChange={(e) => setConnectLabel(e.target.value)}
          />
          <button type="submit" className="dl-btn dl-btn-primary w-full text-xs">
            Add connection
          </button>
        </form>

        {/* Groups / Lanes */}
        <form
          className="dl-card p-2 space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newGroupName.trim()) return;
            addGroup(newGroupName.trim(), lastValidAst.kind === 'bpmn');
            setNewGroupName('');
          }}
        >
          <div className="text-[11px] font-semibold">
            {lastValidAst.kind === 'bpmn' ? 'Add swimlane' : 'Add group / frame'}
          </div>
          <div className="flex gap-1">
            <label htmlFor="outline-group-name" className="sr-only">
              Group name
            </label>
            <input
              id="outline-group-name"
              className="dl-input flex-1 min-w-0 text-xs py-1"
              placeholder="Group name"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
            />
            <button type="submit" className="dl-btn text-xs px-2" aria-label="Add group">
              Add
            </button>
          </div>
        </form>

        {/* Edges list */}
        <div>
          <div className="text-[11px] font-semibold mb-1.5 px-1">
            Connections ({lastValidAst.edges.length})
          </div>
          <ul className="space-y-1">
            {lastValidAst.edges.map((edge) => (
              <li
                key={edge.id}
                className="dl-card px-2 py-1.5 flex items-center justify-between gap-1 text-[11px]"
              >
                <span className="truncate font-mono">
                  {edge.source} {edge.operator} {edge.target}
                  {edge.label ? ` : ${edge.label}` : ''}
                </span>
                <button
                  type="button"
                  className="dl-btn dl-btn-ghost w-6 h-6 min-w-6 min-h-6 p-0 shrink-0"
                  aria-label={`Delete connection ${edge.source} to ${edge.target}`}
                  onClick={() => deleteEdgeById(edge.id)}
                >
                  <Trash2 size={11} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
