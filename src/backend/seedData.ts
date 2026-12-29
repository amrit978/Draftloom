import { createEmptyLayout, type FolderEntry, type WorkspaceDocument } from '../core/model/types';
import { computeDocumentHashSync } from '../core/model/hash';

const NOW = '2026-12-30T02:00:00.000Z';

export const SEED_FOLDERS: FolderEntry[] = [
  { id: 'folder-arch', name: 'Architecture', parentId: null, color: '#0E6B5C', createdAt: NOW },
  { id: 'folder-data', name: 'Data Models', parentId: null, color: '#2B5B84', createdAt: NOW },
  { id: 'folder-runbooks', name: 'Workflows', parentId: 'folder-arch', color: '#8A4F1D', createdAt: NOW },
];

function makeDoc(
  id: string,
  slug: string,
  title: string,
  folderId: string | null,
  starred: boolean,
  isTemplate: boolean,
  tags: string[],
  docMd: string,
  diagrams: Array<{ id: string; name: string; dsl: string }>
): WorkspaceDocument {
  const base: Omit<WorkspaceDocument, 'contentHash'> = {
    meta: {
      schemaVersion: 1,
      id,
      slug,
      title,
      folderId,
      starred,
      isTemplate,
      trashed: false,
      trashedAt: null,
      tags,
      createdAt: NOW,
      updatedAt: NOW,
    },
    docMd,
    diagrams: diagrams.map((d) => ({
      id: d.id,
      name: d.name,
      dsl: d.dsl.trim() + '\n',
      layout: createEmptyLayout(),
    })),
    assets: [],
  };
  return { ...base, contentHash: computeDocumentHashSync(base) };
}

export const SEED_DOCUMENTS: WorkspaceDocument[] = [
  makeDoc(
    'doc-platform-arch',
    'Event-Driven-Order-Platform',
    'Event-Driven Order Platform',
    'folder-arch',
    true,
    false,
    ['architecture', 'aws', 'orders'],
    `# Event-Driven Order Platform

> [!NOTE]
> Design specification for the local-first order ingestion pipeline. Related notes: [[Checkout-Sequence-Flow]] and [[Orders-ER-Schema]].

## Goals

- Keep synchronous checkout latency predictable under traffic spikes.
- Decouple payment settlement from inventory reservation and email notifications.
- Persist an auditable event log in relational storage before fan-out.

## Architecture Diagram

[[diagram:arch-main]]

## Key Components

| Component | Responsibility | Failure Mode |
| --- | --- | --- |
| CloudFront | Edge TLS termination and static caching | Origin fallback |
| API Gateway | Rate limiting and request validation | Return 429 with retry header |
| Order Lambda | Validates payload and writes outbox | Idempotency key retry |
| SQS Queue | Buffers downstream worker tasks | Dead-letter queue alert |

## Operational Checklist

- [x] Define idempotency key header contract
- [x] Document outbox schema in [[Orders-ER-Schema]]
- [ ] Verify dead-letter replay procedure

\`\`\`sql
CREATE TABLE outbox_events (
  id uuid PRIMARY KEY,
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL
);
\`\`\`
`,
    [
      {
        id: 'arch-main',
        name: 'Cloud Architecture',
        dsl: `diagram architecture "Order Platform"
direction right

group edge "Edge Layer" {
  client "Web Client" [icon: generic/client]
  cdn "CloudFront" [icon: aws/cloudfront]
  gw "API Gateway" [icon: aws/api-gateway]
}

group compute "Compute & Messaging" {
  order_fn "Order Lambda" [icon: aws/lambda]
  queue "Order SQS" [icon: aws/sqs]
  topic "Order Events SNS" [icon: aws/sns]
  worker "Fulfillment EC2" [icon: aws/ec2]
}

group storage "Persistence" {
  orders_db "Orders RDS" [icon: aws/rds]
  cache "Session DynamoDB" [icon: aws/dynamodb]
}

client -> cdn : "HTTPS"
cdn -> gw : "API"
gw -> order_fn : "Invoke"
order_fn -> orders_db : "Write"
order_fn -> cache : "Idempotency"
order_fn -> topic : "Publish"
topic -> queue : "Fan out"
queue -> worker : "Consume"`,
      },
      {
        id: 'flow-ingest',
        name: 'Ingestion Flowchart',
        dsl: `diagram flowchart "Order Validation Flow"
direction right

start "Receive POST /orders" [shape: ellipse]
validate "Validate Schema" [shape: rounded]
check "Valid payload?" [shape: diamond]
reject "Return 400" [shape: rounded]
persist "Save Outbox Row" [shape: cylinder]
enqueue "Emit Event" [shape: queue]
done "Return 202 Accepted" [shape: ellipse]

start -> validate
validate -> check
check -> reject : "No"
check -> persist : "Yes"
persist -> enqueue
enqueue -> done`,
      },
    ]
  ),
  makeDoc(
    'doc-checkout-seq',
    'Checkout-Sequence-Flow',
    'Checkout Sequence Flow',
    'folder-arch',
    false,
    false,
    ['sequence', 'checkout'],
    `# Checkout Sequence Flow

Captures the synchronous and asynchronous message ordering referenced by [[Event-Driven-Order-Platform]].

[[diagram:seq-checkout]]

## Notes

- Responses marked dashed indicate asynchronous callbacks or acknowledgments.
- Inventory reservations expire automatically if payment capture fails.
`,
    [
      {
        id: 'seq-checkout',
        name: 'Checkout Sequence',
        dsl: `diagram sequence "Checkout Interaction"
direction right

user "Customer"
api "Checkout API"
pay "Payment Provider"
db "Orders DB"

user -> api : "POST /checkout"
api -> db : "Insert pending order"
api -> pay : "Authorize charge"
pay --> api : "Authorization token"
api -> db : "Mark confirmed"
api --> user : "202 Receipt"`,
      },
    ]
  ),
  makeDoc(
    'doc-orders-er',
    'Orders-ER-Schema',
    'Orders ER Schema',
    'folder-data',
    true,
    false,
    ['er', 'database', 'sql'],
    `# Orders ER Schema

Canonical relational tables backing [[Event-Driven-Order-Platform]].

[[diagram:er-orders]]

## Indexing Strategy

- \`orders(customer_id, created_at desc)\` supports account history queries.
- \`order_items(order_id)\` speeds invoice assembly.
`,
    [
      {
        id: 'er-orders',
        name: 'Relational Schema',
        dsl: `diagram er "Orders Database"
direction right

entity customers "customers" {
  id uuid pk
  email text unique
  created_at timestamp
}

entity orders "orders" {
  id uuid pk
  customer_id uuid fk
  status text
  total_cents int
}

entity order_items "order_items" {
  id uuid pk
  order_id uuid fk
  sku text
  quantity int
}

customers 1--* orders : "places"
orders 1--* order_items : "contains"`,
      },
    ]
  ),
  makeDoc(
    'doc-bpmn-review',
    'Incident-Response-Workflow',
    'Incident Response Workflow',
    'folder-runbooks',
    false,
    false,
    ['bpmn', 'operations'],
    `# Incident Response Workflow

Swimlane handoff between Oncall, Engineering, and Comms during a severity-1 incident.

[[diagram:bpmn-incident]]
`,
    [
      {
        id: 'bpmn-incident',
        name: 'Incident Swimlanes',
        dsl: `diagram bpmn "SEV-1 Triage Process"
direction right

lane oncall "Oncall" {
  alert "Page Triggered" [shape: ellipse]
  triage "Assess Impact" [shape: rounded]
  sev "SEV-1?" [shape: diamond]
}

lane eng "Engineering" {
  mitigate "Mitigate & Rollback" [shape: rounded]
  verify "Verify Metrics" [shape: rounded]
}

lane comms "Comms" {
  update "Post Status Update" [shape: document]
  close "Publish Postmortem" [shape: ellipse]
}

alert -> triage
triage -> sev
sev -> mitigate : "Yes"
sev -> update : "Notify"
mitigate -> verify
verify -> close`,
      },
    ]
  ),
  makeDoc(
    'tpl-rfc',
    'Template-Technical-RFC',
    'Technical RFC Template',
    null,
    false,
    true,
    ['template', 'rfc'],
    `# Technical RFC: [Title]

## Context

State the problem, constraints, and existing system boundaries.

## Proposed Design

[[diagram:tpl-arch]]

## Alternatives Considered

- Option A: Tradeoffs and risks
- Option B: Tradeoffs and risks

## Rollout Plan

- [ ] Behind feature flag
- [ ] Shadow traffic verification
- [ ] Documentation updated
`,
    [
      {
        id: 'tpl-arch',
        name: 'System Context',
        dsl: `diagram flowchart "System Context"
direction right

user "User" [shape: actor]
service "New Service" [shape: rounded]
store "Storage" [shape: cylinder]

user -> service : "Request"
service -> store : "Read / Write"`,
      },
    ]
  ),
  makeDoc(
    'tpl-adr',
    'Template-ADR',
    'Architecture Decision Record',
    null,
    false,
    true,
    ['template', 'adr'],
    `# ADR-0001: [Decision Title]

## Status

Proposed

## Context

Describe the technical force driving this decision.

## Decision

Record the chosen approach and rationale.

## Consequences

List positive outcomes, costs, and follow-up tasks.
`,
    [
      {
        id: 'tpl-adr-flow',
        name: 'Decision Flow',
        dsl: `diagram flowchart "Decision Path"
direction right

problem "Problem Statement" [shape: rounded]
decision "Chosen Option" [shape: diamond]
outcome "Resulting State" [shape: rounded]

problem -> decision
decision -> outcome`,
      },
    ]
  ),
];
