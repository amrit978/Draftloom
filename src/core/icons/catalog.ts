export type IconCategory =
  | 'generic'
  | 'database'
  | 'networking'
  | 'kubernetes'
  | 'aws'
  | 'azure'
  | 'gcp';

export interface IconDefinition {
  id: string;
  label: string;
  category: IconCategory;
  keywords: string[];
  accent: string;
  /** Original geometric SVG inner markup (viewBox 0 0 32 32). MIT licensed. */
  svgBody: string;
}

/**
 * Original geometric drafting glyphs inspired by infrastructure concepts.
 * No vendor trademarked logos or copyrighted icon packs are redistributed.
 */
export const ICON_CATALOG: IconDefinition[] = [
  // Generic
  {
    id: 'generic/client',
    label: 'Client App',
    category: 'generic',
    keywords: ['browser', 'web', 'desktop', 'ui', 'frontend'],
    accent: '#0E6B5C',
    svgBody:
      '<rect x="4" y="6" width="24" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="4" y1="11" x2="28" y2="11" stroke="currentColor" stroke-width="1.6"/><circle cx="7.5" cy="8.5" r="0.9" fill="currentColor"/><circle cx="10.5" cy="8.5" r="0.9" fill="currentColor"/><line x1="12" y1="27" x2="20" y2="27" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16" y1="24" x2="16" y2="27" stroke="currentColor" stroke-width="2"/>',
  },
  {
    id: 'generic/mobile',
    label: 'Mobile App',
    category: 'generic',
    keywords: ['ios', 'android', 'phone', 'client'],
    accent: '#0E6B5C',
    svgBody:
      '<rect x="9" y="4" width="14" height="24" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="13" y1="7" x2="19" y2="7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="24" r="1.2" fill="currentColor"/>',
  },
  {
    id: 'generic/service',
    label: 'Service',
    category: 'generic',
    keywords: ['microservice', 'backend', 'api', 'server'],
    accent: '#2F6690',
    svgBody:
      '<rect x="5" y="7" width="22" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 9.5v2M16 20.5v2M9.5 16h2M20.5 16h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'generic/worker',
    label: 'Background Worker',
    category: 'generic',
    keywords: ['job', 'cron', 'async', 'processor'],
    accent: '#5B6270',
    svgBody:
      '<rect x="5" y="5" width="22" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><polyline points="9,17 13,13 17,19 23,11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'generic/user',
    label: 'User',
    category: 'generic',
    keywords: ['person', 'actor', 'customer', 'human'],
    accent: '#0E6B5C',
    svgBody:
      '<circle cx="16" cy="10" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 26c0-4.9 4-8.5 9-8.5s9 3.6 9 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'generic/auth',
    label: 'Auth / Identity',
    category: 'generic',
    keywords: ['security', 'oauth', 'jwt', 'iam', 'lock'],
    accent: '#9A4D2E',
    svgBody:
      '<path d="M16 4l10 4v7c0 6.2-4.2 10.6-10 13-5.8-2.4-10-6.8-10-13V8l10-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="14" r="2.2" fill="none" stroke="currentColor" stroke-width="2"/><line x1="16" y1="16.2" x2="16" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },

  // Database
  {
    id: 'database/postgres',
    label: 'Relational DB',
    category: 'database',
    keywords: ['sql', 'postgres', 'mysql', 'rds', 'database', 'db'],
    accent: '#2B5B84',
    svgBody:
      '<ellipse cx="16" cy="8.5" rx="10" ry="3.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 8.5v15c0 2.1 4.5 3.8 10 3.8s10-1.7 10-3.8v-15" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 16c0 2.1 4.5 3.8 10 3.8s10-1.7 10-3.8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'database/cache',
    label: 'Cache Store',
    category: 'database',
    keywords: ['redis', 'memcached', 'memory', 'kv'],
    accent: '#A63A3A',
    svgBody:
      '<polygon points="16,4 27,10 27,22 16,28 5,22 5,10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><polyline points="17,9 12,17 16,17 15,23 20,15 16,15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
  {
    id: 'database/document',
    label: 'Document DB',
    category: 'database',
    keywords: ['nosql', 'mongo', 'json', 'dynamodb'],
    accent: '#3B7A57',
    svgBody:
      '<path d="M8 5h12l5 5v17H8V5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><polyline points="20,5 20,10 25,10" fill="none" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="15" x2="21" y2="15" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="20" x2="18" y2="20" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'database/object-storage',
    label: 'Object Storage',
    category: 'database',
    keywords: ['bucket', 'blob', 's3', 'files', 'gcs'],
    accent: '#4E6B3C',
    svgBody:
      '<path d="M6 10l2 16h16l2-16H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><ellipse cx="16" cy="10" rx="10" ry="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 17c2 1.2 6 1.2 8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  },
  {
    id: 'database/warehouse',
    label: 'Data Warehouse',
    category: 'database',
    keywords: ['analytics', 'olap', 'bigquery', 'redshift', 'snowflake'],
    accent: '#3E5F8A',
    svgBody:
      '<path d="M4 13L16 5l12 8v14H4V13z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="9" y="16" width="4" height="11" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="14" y="14" width="4" height="13" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="19" y="18" width="4" height="9" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  },

  // Networking
  {
    id: 'networking/cdn',
    label: 'Edge CDN',
    category: 'networking',
    keywords: ['edge', 'distribution', 'cache', 'cloudfront'],
    accent: '#1E6F78',
    svgBody:
      '<circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="16" cy="16" rx="4.5" ry="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="6" y1="13" x2="26" y2="13" stroke="currentColor" stroke-width="1.6"/><line x1="6" y1="19" x2="26" y2="19" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: 'networking/gateway',
    label: 'API Gateway',
    category: 'networking',
    keywords: ['ingress', 'proxy', 'rest', 'graphql', 'edge'],
    accent: '#2D6A7B',
    svgBody:
      '<rect x="12" y="4" width="8" height="24" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 11h8M4 21h8M20 16h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="11" r="1.4" fill="currentColor"/><circle cx="16" cy="16" r="1.4" fill="currentColor"/><circle cx="16" cy="21" r="1.4" fill="currentColor"/>',
  },
  {
    id: 'networking/load-balancer',
    label: 'Load Balancer',
    category: 'networking',
    keywords: ['lb', 'alb', 'nlb', 'nginx', 'haproxy', 'traffic'],
    accent: '#2A628F',
    svgBody:
      '<circle cx="7" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="25" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="25" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="25" cy="24" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 16h12M10 16c4 0 5-8 12-8M10 16c4 0 5 8 12 8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'networking/dns',
    label: 'DNS Resolver',
    category: 'networking',
    keywords: ['domain', 'route53', 'nameserver'],
    accent: '#26696D',
    svgBody:
      '<rect x="4" y="6" width="24" height="20" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 12h14M9 16.5h9M9 21h11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'networking/firewall',
    label: 'Firewall / WAF',
    category: 'networking',
    keywords: ['waf', 'security', 'acl', 'vpc', 'shield'],
    accent: '#9E3E2F',
    svgBody:
      '<rect x="4" y="7" width="24" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="4" y1="13" x2="28" y2="13" stroke="currentColor" stroke-width="1.8"/><line x1="4" y1="19" x2="28" y2="19" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="7" x2="12" y2="13" stroke="currentColor" stroke-width="1.8"/><line x1="20" y1="13" x2="20" y2="19" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="19" x2="12" y2="25" stroke="currentColor" stroke-width="1.8"/>',
  },

  // Kubernetes
  {
    id: 'k8s/cluster',
    label: 'K8s Cluster',
    category: 'kubernetes',
    keywords: ['kubernetes', 'helm', 'control plane', 'eks', 'gke', 'aks'],
    accent: '#326CE5',
    svgBody:
      '<polygon points="16,4 26,9 28,20 21,28 11,28 4,20 6,9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="16" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 7v5M16 20v5M8 12l4.5 2.5M19.5 17.5L24 20M24 12l-4.5 2.5M12.5 17.5L8 20" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: 'k8s/pod',
    label: 'K8s Pod',
    category: 'kubernetes',
    keywords: ['container', 'pod', 'kubernetes', 'docker'],
    accent: '#326CE5',
    svgBody:
      '<polygon points="16,5 26,10.5 26,21.5 16,27 6,21.5 6,10.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="12" y="12" width="8" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'k8s/service',
    label: 'K8s Service',
    category: 'kubernetes',
    keywords: ['svc', 'clusterip', 'nodeport', 'ingress'],
    accent: '#326CE5',
    svgBody:
      '<circle cx="16" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="23" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="24" cy="23" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.5 10.6L9.5 20.4M17.5 10.6L22.5 20.4M11 23h10" stroke="currentColor" stroke-width="1.8"/>',
  },

  // AWS-named concept glyphs (original geometric SVGs)
  {
    id: 'aws/cloudfront',
    label: 'CloudFront',
    category: 'aws',
    keywords: ['cdn', 'edge', 'aws', 'distribution'],
    accent: '#8A4F1D',
    svgBody:
      '<circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="currentColor"/><circle cx="16" cy="8" r="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="9" cy="20" r="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="23" cy="20" r="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 10v3M10.5 19l3-1.6M21.5 19l-3-1.6" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: 'aws/api-gateway',
    label: 'API Gateway',
    category: 'aws',
    keywords: ['api', 'rest', 'http', 'aws'],
    accent: '#8A4F1D',
    svgBody:
      '<polygon points="10,6 22,6 27,16 22,26 10,26 5,16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 12l-3 4 3 4M20 12l3 4-3 4M17 11l-2 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  {
    id: 'aws/load-balancer',
    label: 'Load Balancer',
    category: 'aws',
    keywords: ['elb', 'alb', 'nlb', 'aws'],
    accent: '#8A4F1D',
    svgBody:
      '<rect x="5" y="12" width="7" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="20" y="5" width="7" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="20" y="13" width="7" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="20" y="21" width="7" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 16h8M12 16l8-8M12 16l8 8" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'aws/ec2',
    label: 'EC2 Compute',
    category: 'aws',
    keywords: ['vm', 'instance', 'server', 'compute', 'aws'],
    accent: '#A15A1C',
    svgBody:
      '<rect x="8" y="8" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="12" y="12" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4v4M16 4v4M20 4v4M12 24v4M16 24v4M20 24v4M4 12h4M4 16h4M4 20h4M24 12h4M24 16h4M24 20h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  },
  {
    id: 'aws/lambda',
    label: 'Lambda Function',
    category: 'aws',
    keywords: ['serverless', 'function', 'faas', 'aws'],
    accent: '#A15A1C',
    svgBody:
      '<rect x="5" y="5" width="22" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 23l5-10-2.5-4H11M16 13l5 10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'aws/rds',
    label: 'RDS Database',
    category: 'aws',
    keywords: ['sql', 'postgres', 'mysql', 'aurora', 'aws'],
    accent: '#2B5B84',
    svgBody:
      '<ellipse cx="16" cy="9" rx="9" ry="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 9v14c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2V9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 16c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: 'aws/dynamodb',
    label: 'DynamoDB',
    category: 'aws',
    keywords: ['nosql', 'key-value', 'table', 'aws'],
    accent: '#2B5B84',
    svgBody:
      '<rect x="6" y="5" width="20" height="22" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><line x1="6" y1="11" x2="26" y2="11" stroke="currentColor" stroke-width="1.8"/><polyline points="17,13 13,19 16,19 15,24 19,18 16,18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  },
  {
    id: 'aws/sns',
    label: 'SNS Topic',
    category: 'aws',
    keywords: ['pubsub', 'notify', 'fanout', 'topic', 'aws'],
    accent: '#8D3D63',
    svgBody:
      '<circle cx="9" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 16h12M12 16c4 0 5-7 11-7M12 16c4 0 5 7 11 7" fill="none" stroke="currentColor" stroke-width="1.9"/><polyline points="21,6 24,9 21,12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polyline points="21,20 24,23 21,26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
  {
    id: 'aws/sqs',
    label: 'SQS Queue',
    category: 'aws',
    keywords: ['queue', 'message', 'async', 'buffer', 'aws'],
    accent: '#8D3D63',
    svgBody:
      '<rect x="4" y="10" width="24" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="13" width="4" height="6" fill="currentColor"/><rect x="14" y="13" width="4" height="6" fill="currentColor" opacity="0.7"/><rect x="20" y="13" width="4" height="6" fill="currentColor" opacity="0.45"/>',
  },
  {
    id: 'aws/kinesis',
    label: 'Kinesis Stream',
    category: 'aws',
    keywords: ['stream', 'kafka', 'events', 'realtime', 'aws'],
    accent: '#5B4E8A',
    svgBody:
      '<path d="M4 11c4-4 8 4 12 0s8 4 12 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 16.5c4-4 8 4 12 0s8 4 12 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 22c4-4 8 4 12 0s8 4 12 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'aws/s3',
    label: 'S3 Storage',
    category: 'aws',
    keywords: ['bucket', 'object', 'files', 'aws'],
    accent: '#4E6B3C',
    svgBody:
      '<path d="M7 9l2 17h14l2-17H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><ellipse cx="16" cy="9" rx="9" ry="3" fill="none" stroke="currentColor" stroke-width="2"/>',
  },

  // Azure
  {
    id: 'azure/app-service',
    label: 'App Service',
    category: 'azure',
    keywords: ['azure', 'web', 'paas', 'cloud'],
    accent: '#0067B8',
    svgBody:
      '<circle cx="16" cy="16" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 20h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.5-1.5A3 3 0 0 0 10 20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
  {
    id: 'azure/functions',
    label: 'Functions',
    category: 'azure',
    keywords: ['azure', 'serverless', 'faas'],
    accent: '#0067B8',
    svgBody:
      '<polygon points="18,4 9,18 15,18 14,28 23,14 17,14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  },
  {
    id: 'azure/sql',
    label: 'Azure SQL',
    category: 'azure',
    keywords: ['azure', 'database', 'sql'],
    accent: '#0067B8',
    svgBody:
      '<ellipse cx="16" cy="8" rx="9" ry="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 8v16c0 1.7 4 3 9 3s9-1.3 9-3V8" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="16" x2="20" y2="16" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'azure/service-bus',
    label: 'Service Bus',
    category: 'azure',
    keywords: ['azure', 'queue', 'messaging'],
    accent: '#0067B8',
    svgBody:
      '<path d="M5 9h22M5 23h22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="8" y="13" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="18" y="13" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  },

  // GCP
  {
    id: 'gcp/cloud-run',
    label: 'Cloud Run',
    category: 'gcp',
    keywords: ['gcp', 'google', 'container', 'serverless'],
    accent: '#1A73E8',
    svgBody:
      '<polygon points="6,16 14,6 26,6 18,16 26,26 14,26" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  },
  {
    id: 'gcp/pubsub',
    label: 'Pub/Sub',
    category: 'gcp',
    keywords: ['gcp', 'events', 'messaging', 'stream'],
    accent: '#1A73E8',
    svgBody:
      '<circle cx="16" cy="16" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="6" r="2.2" fill="currentColor"/><circle cx="7" cy="22" r="2.2" fill="currentColor"/><circle cx="25" cy="22" r="2.2" fill="currentColor"/><path d="M16 8.2V12M9 20.8l3.5-2.5M23 20.8l-3.5-2.5" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'gcp/bigquery',
    label: 'BigQuery',
    category: 'gcp',
    keywords: ['gcp', 'warehouse', 'analytics', 'sql'],
    accent: '#1A73E8',
    svgBody:
      '<circle cx="14.5" cy="14.5" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="21" y1="21" x2="27" y2="27" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><line x1="11" y1="17" x2="11" y2="14" stroke="currentColor" stroke-width="1.8"/><line x1="14.5" y1="17" x2="14.5" y2="11" stroke="currentColor" stroke-width="1.8"/><line x1="18" y1="17" x2="18" y2="13" stroke="currentColor" stroke-width="1.8"/>',
  },
  {
    id: 'gcp/spanner',
    label: 'Cloud Spanner',
    category: 'gcp',
    keywords: ['gcp', 'sql', 'distributed', 'database'],
    accent: '#1A73E8',
    svgBody:
      '<polygon points="16,4 27,10.5 27,21.5 16,28 5,21.5 5,10.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><ellipse cx="16" cy="16" rx="5.5" ry="3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  },
];

const ICON_MAP = new Map<string, IconDefinition>(ICON_CATALOG.map((icon) => [icon.id, icon]));

export function getIconById(id?: string): IconDefinition | undefined {
  if (!id) return undefined;
  return ICON_MAP.get(id);
}

export function searchIcons(query: string, category?: IconCategory | 'all'): IconDefinition[] {
  const q = query.trim().toLowerCase();
  return ICON_CATALOG.filter((icon) => {
    if (category && category !== 'all' && icon.category !== category) return false;
    if (!q) return true;
    return (
      icon.label.toLowerCase().includes(q) ||
      icon.id.toLowerCase().includes(q) ||
      icon.category.toLowerCase().includes(q) ||
      icon.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });
}

export const ICON_CATEGORIES: Array<{ id: IconCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All sets' },
  { id: 'generic', label: 'Generic' },
  { id: 'database', label: 'Database' },
  { id: 'networking', label: 'Networking' },
  { id: 'kubernetes', label: 'Kubernetes' },
  { id: 'aws', label: 'AWS' },
  { id: 'azure', label: 'Azure' },
  { id: 'gcp', label: 'GCP' },
];
