export type WorkspaceTabId =
  | 'dashboard'
  | 'live_tester'
  | 'bulk_upload'
  | 'model_comparison'
  | 'bias_fairness'
  | 'api_keys'
  | 'settings'
  | 'project_info';

export interface WorkspaceTabMeta {
  id: WorkspaceTabId;
  path: string;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const TAB_TO_PATH: Record<WorkspaceTabId, string> = {
  dashboard: '/dashboard',
  live_tester: '/dashboard/tester',
  bulk_upload: '/dashboard/bulk',
  model_comparison: '/dashboard/models',
  bias_fairness: '/dashboard/fairness',
  api_keys: '/dashboard/api',
  settings: '/dashboard/settings',
  project_info: '/dashboard/architecture',
};

export function pathToTabId(pathname: string): WorkspaceTabId {
  if (pathname === '/dashboard/tester') return 'live_tester';
  if (pathname === '/dashboard/bulk') return 'bulk_upload';
  if (pathname === '/dashboard/models') return 'model_comparison';
  if (pathname === '/dashboard/fairness') return 'bias_fairness';
  if (pathname === '/dashboard/api') return 'api_keys';
  if (pathname === '/dashboard/settings') return 'settings';
  if (pathname === '/dashboard/architecture') return 'project_info';
  return 'dashboard';
}

export const WORKSPACE_TABS: WorkspaceTabMeta[] = [
  {
    id: 'dashboard',
    path: '/dashboard',
    label: 'Moderator Dashboard & Queue',
    shortLabel: 'Dashboard & Queue',
    subtitle: 'Human-in-the-Loop Analytics & Pending Review Queue',
  },
  {
    id: 'live_tester',
    path: '/dashboard/tester',
    label: 'Live Comment Tester',
    shortLabel: 'Live Tester',
    subtitle: 'Real-Time Inference Playground & Policy Inspector',
  },
  {
    id: 'bulk_upload',
    path: '/dashboard/bulk',
    label: 'Bulk Upload & Reports',
    shortLabel: 'Bulk Upload',
    subtitle: 'Batch Comment Analysis & Saved Report History',
  },
  {
    id: 'model_comparison',
    path: '/dashboard/models',
    label: 'Model Comparison Lab',
    shortLabel: 'Model Comparison',
    subtitle: 'Model Benchmark & Telemetry Report',
  },
  {
    id: 'bias_fairness',
    path: '/dashboard/fairness',
    label: 'Identity Bias & Fairness Lab',
    shortLabel: 'Bias & Fairness',
    subtitle: 'Fairness & False-Positive Guardrail Audit',
  },
  {
    id: 'api_keys',
    path: '/dashboard/api',
    label: 'API Keys & Manual',
    shortLabel: 'API Keys & Manual',
    subtitle: 'Personal Bearer Keys, Live Endpoint Tester & REST Reference',
  },
  {
    id: 'settings',
    path: '/dashboard/settings',
    label: 'Settings & Rules',
    shortLabel: 'Settings & Rules',
    subtitle: 'Account Security, Custom Blocklist/Allowlist & Webhook Alerts',
  },
  {
    id: 'project_info',
    path: '/dashboard/architecture',
    label: 'Architecture & Compliance',
    shortLabel: 'Architecture',
    subtitle: 'System Architecture, Data Privacy & Enterprise SLA',
  },
];
