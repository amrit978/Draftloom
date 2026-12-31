export type DiagramKind = 'flowchart' | 'architecture' | 'sequence' | 'er' | 'bpmn';

export type DiagramDirection = 'right' | 'down';

export type ShapeKind =
  | 'rectangle'
  | 'rounded'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'parallelogram'
  | 'hexagon'
  | 'cylinder'
  | 'cloud'
  | 'document'
  | 'queue'
  | 'actor'
  | 'sticky'
  | 'text'
  | 'icon'
  | 'image'
  | 'frame';

export type EdgeOperator = '->' | '-->' | '--' | '<->' | '1--1' | '1--*' | '*--1' | '*--*';

export type LineStyle = 'solid' | 'dashed' | 'dotted';

export type RouteStyle = 'orthogonal' | 'straight' | 'smooth';

export type PortSide = 'top' | 'right' | 'bottom' | 'left';

export type TextOrientation = 'horizontal' | 'vertical';

export type ThemeMode = 'light' | 'dark' | 'high-contrast' | 'colorblind';

export type EditorLayoutMode = 'document' | 'split' | 'canvas';

export type SidebarSection = 'all' | 'recent' | 'starred' | 'local' | 'templates' | 'trash';

export interface NodeStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  lineStyle?: LineStyle;
  textColor?: string;
  textOrientation?: TextOrientation;
  fontSize?: number;
  opacity?: number;
}

export interface NodeLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex?: number;
  locked?: boolean;
  hidden?: boolean;
  style?: NodeStyle;
  imageAssetId?: string;
  iconId?: string;
  parentGroupId?: string;
}

export interface EntityField {
  name: string;
  type: string;
  constraints: Array<'pk' | 'fk' | 'unique'>;
}

export interface DiagramNode {
  id: string;
  label: string;
  shape: ShapeKind;
  icon?: string;
  groupId?: string;
  attrs: Record<string, string>;
  fields?: EntityField[];
  isEntity?: boolean;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  operator: EdgeOperator;
  label?: string;
  attrs: Record<string, string>;
}

export interface DiagramGroup {
  id: string;
  label: string;
  isLane: boolean;
  parentGroupId?: string;
  nodeIds: string[];
  attrs: Record<string, string>;
}

export interface DiagramAst {
  kind: DiagramKind;
  title: string;
  direction: DiagramDirection;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups: DiagramGroup[];
}

export interface EdgeLayout {
  route?: RouteStyle;
  lineStyle?: LineStyle;
  stroke?: string;
  strokeWidth?: number;
  sourcePort?: PortSide;
  targetPort?: PortSide;
}

export interface FreehandStroke {
  id: string;
  points: Array<[number, number, number?]>;
  color: string;
  size: number;
  locked?: boolean;
}

export interface FreeLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'arrow' | 'line';
  route?: RouteStyle;
  bendOffset?: number;
  color?: string;
  strokeWidth?: number;
  lineStyle?: LineStyle;
}

export interface CommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface DiagramComment {
  id: string;
  x: number;
  y: number;
  nodeId?: string;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: string;
  replies: CommentReply[];
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface DiagramLayout {
  schemaVersion: number;
  nodes: Record<string, NodeLayout>;
  edges: Record<string, EdgeLayout>;
  groups: Record<string, NodeLayout>;
  strokes: FreehandStroke[];
  freeLines?: FreeLine[];
  comments: DiagramComment[];
  viewport: ViewportState;
  extraNodes?: Record<string, DiagramNode>;
}

export interface DiagramFile {
  id: string;
  name: string;
  dsl: string;
  layout: DiagramLayout;
}

export interface DocumentMeta {
  schemaVersion: number;
  id: string;
  slug: string;
  title: string;
  folderId: string | null;
  starred: boolean;
  isTemplate: boolean;
  trashed: boolean;
  trashedAt?: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AssetEntry {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface WorkspaceDocument {
  meta: DocumentMeta;
  docMd: string;
  diagrams: DiagramFile[];
  assets: AssetEntry[];
  contentHash: string;
}

export interface FolderEntry {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  slug: string;
  title: string;
  folderId: string | null;
  starred: boolean;
  isTemplate: boolean;
  trashed: boolean;
  tags: string[];
  updatedAt: string;
  diagramCount: number;
  snippet: string;
  thumbnailSvg?: string;
  contentHash: string;
}

export interface SearchHit {
  documentId: string;
  title: string;
  snippet: string;
  matchSource: 'title' | 'doc' | 'diagram' | 'tag';
  diagramId?: string;
}

export interface SnapshotEntry {
  id: string;
  documentId: string;
  label: string;
  createdAt: string;
  contentHash: string;
}

export interface DslError {
  line: number;
  column: number;
  message: string;
}

export interface ParseResult {
  ast: DiagramAst | null;
  errors: DslError[];
}

export const SCHEMA_VERSION = 1;

export function createEmptyLayout(): DiagramLayout {
  return {
    schemaVersion: SCHEMA_VERSION,
    nodes: {},
    edges: {},
    groups: {},
    strokes: [],
    comments: [],
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}
