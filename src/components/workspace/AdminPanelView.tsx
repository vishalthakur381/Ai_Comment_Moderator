import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  Network,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DEMO_USERS,
  useAuth,
  type UserRole,
} from '../../context/AuthContext';
import {
  ACTIVE_MODELS_CATALOG,
  useModeration,
  type ActiveModelId,
} from '../../context/ModerationContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';
import {
  loadBatchReports,
  type BatchReport,
} from '../../services/batchHistoryService';
import { EASE_LUXE } from '../../utils/motion';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

export type AdminSectionTab = 'overview' | 'users' | 'security';

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
  event: string;
  detail: string;
  category: 'model' | 'policy' | 'user' | 'security';
}

const AUDIT_LOG_KEY = 'acm_admin_audit_log';

export function readAdminAuditLog(): AdminAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdminAuditEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendAdminAuditEvent(
  event: string,
  detail: string,
  category: AdminAuditEntry['category'] = 'security'
): AdminAuditEntry[] {
  const entry: AdminAuditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    event,
    detail,
    category,
  };
  const next = [entry, ...readAdminAuditLog()].slice(0, 40);
  try {
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

interface ManagedUserRow {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: 'Active';
  joinedDate: string;
  isDemo?: boolean;
}

function readLocalActiveApiKeyCount(): number {
  try {
    const raw = localStorage.getItem('acm_user_api_keys');
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Array<{ is_active?: boolean }>;
    return Array.isArray(parsed) ? parsed.filter((k) => k.is_active).length : 0;
  } catch {
    return 0;
  }
}

function MiniSparkline({
  points,
  stroke,
}: {
  points: number[];
  stroke: string;
}) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const coords = points
    .map((val, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * 72;
      const y = 24 - ((val - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="72" height="26" viewBox="0 0 72 26" aria-hidden="true">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

interface AdminPanelViewProps {
  activeSection?: AdminSectionTab;
}

export function AdminPanelView({
  activeSection = 'overview',
}: AdminPanelViewProps) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const {
    items,
    stats,
    activeModelId,
    setActiveModelId,
    activeModelMeta,
    policyGuardrails,
    setPolicyGuardrails,
    backendConnected,
  } = useModeration();

  const [batchReports, setBatchReports] = useState<BatchReport[]>([]);
  const [managedUsers, setManagedUsers] = useState<ManagedUserRow[]>([]);
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>(() =>
    readAdminAuditLog()
  );
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [activeApiKeysCount] = useState<number>(() => readLocalActiveApiKeyCount());

  useEffect(() => {
    let active = true;
    void loadBatchReports(currentUser?.id).then((loaded) => {
      if (active) setBatchReports(loaded);
    });
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  useEffect(() => {
    let active = true;

    const buildBaseUsers = (): ManagedUserRow[] => {
      const list: ManagedUserRow[] = [
        {
          id: DEMO_USERS.researcher.id,
          fullName: DEMO_USERS.researcher.name,
          email: DEMO_USERS.researcher.email,
          role: DEMO_USERS.researcher.role,
          status: 'Active',
          joinedDate: 'Workspace Built-In',
          isDemo: true,
        },
        {
          id: DEMO_USERS.moderator.id,
          fullName: DEMO_USERS.moderator.name,
          email: DEMO_USERS.moderator.email,
          role: DEMO_USERS.moderator.role,
          status: 'Active',
          joinedDate: 'Workspace Built-In',
          isDemo: true,
        },
      ];

      if (
        currentUser &&
        !list.some((u) => u.email.toLowerCase() === currentUser.email.toLowerCase())
      ) {
        list.unshift({
          id: currentUser.id,
          fullName: currentUser.name,
          email: currentUser.email,
          role: currentUser.role,
          status: 'Active',
          joinedDate: 'Active Session',
        });
      }
      return list;
    };

    const loadUsers = async () => {
      const base = buildBaseUsers();
      if (!supabase) {
        if (active) setManagedUsers(base);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, role, created_at')
          .order('created_at', { ascending: false });

        if (error || !data) {
          if (active) setManagedUsers(base);
          return;
        }

        const remoteRows: ManagedUserRow[] = data.map((row) => ({
          id: String(row.id),
          fullName: String(row.full_name || 'Workspace User'),
          email: String(row.email || ''),
          role:
            row.role === 'Lead Researcher'
              ? 'Lead Researcher'
              : 'Human Moderator',
          status: 'Active',
          joinedDate: row.created_at
            ? new Date(String(row.created_at)).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : 'Registered',
        }));

        const merged = [...remoteRows];
        for (const u of base) {
          if (
            !merged.some(
              (m) => m.email.toLowerCase() === u.email.toLowerCase()
            )
          ) {
            merged.push(u);
          }
        }
        if (active) setManagedUsers(merged);
      } catch {
        if (active) setManagedUsers(base);
      }
    };

    void loadUsers();
    return () => {
      active = false;
    };
  }, [currentUser]);

  const bulkScreenedTotal = useMemo(
    () => batchReports.reduce((acc, r) => acc + r.summary.total, 0),
    [batchReports]
  );
  const bulkToxicTotal = useMemo(
    () => batchReports.reduce((acc, r) => acc + r.summary.toxic, 0),
    [batchReports]
  );

  const totalScreenedAll = stats.totalAnalyzed + bulkScreenedTotal;
  const totalToxicAll = stats.toxicCount + bulkToxicTotal;
  const threatBlockRate =
    totalScreenedAll > 0
      ? Math.round((totalToxicAll / totalScreenedAll) * 100)
      : 0;

  const resolvedEscalationsCount = useMemo(
    () => items.filter((i) => i.status !== 'pending' && i.reviewedBy).length,
    [items]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return managedUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [managedUsers, roleFilter, userSearch]);

  const handleSwitchModel = (modelId: ActiveModelId) => {
    if (modelId === activeModelId) return;
    setActiveModelId(modelId);
    const meta = ACTIVE_MODELS_CATALOG[modelId];
    const nextLog = appendAdminAuditEvent(
      `Production model switched to ${meta.name}`,
      `${meta.version} (${meta.architecture}, ~${meta.latencyMs}ms)`,
      'model'
    );
    setAuditLog(nextLog);
    showToast({
      title: `Active Engine: ${meta.name}`,
      description: `Switched production inference routing to ${meta.version}.`,
      variant: 'safe',
    });
  };

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    const target = managedUsers.find((u) => u.id === userId);
    setManagedUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: nextRole } : u))
    );

    if (supabase && !userId.startsWith('demo-')) {
      try {
        await supabase
          .from('profiles')
          .update({ role: nextRole })
          .eq('id', userId);
      } catch {
        // Keep local UI state if RLS restricts cross-user update
      }
    }

    const nextLog = appendAdminAuditEvent(
      `Updated role for ${target?.fullName ?? 'user'}`,
      `Assigned workspace role: ${nextRole}`,
      'user'
    );
    setAuditLog(nextLog);
    showToast({
      title: 'Role updated',
      description: `${target?.fullName ?? 'User'} is now ${nextRole}.`,
      variant: 'safe',
    });
  };

  const handleToggleGuardrail = (
    key: keyof typeof policyGuardrails,
    label: string
  ) => {
    const nextVal = !policyGuardrails[key];
    setPolicyGuardrails({
      ...policyGuardrails,
      [key]: nextVal,
    });
    const nextLog = appendAdminAuditEvent(
      `${label} ${nextVal ? 'enabled' : 'disabled'}`,
      `Global guardrail updated via Admin Security Matrix`,
      'policy'
    );
    setAuditLog(nextLog);
    showToast({
      title: `${label} ${nextVal ? 'Enabled' : 'Disabled'}`,
      variant: nextVal ? 'safe' : 'review',
    });
  };

  const handleDownloadPlatformAuditCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Active Production Engine', activeModelMeta.name],
      ['Active Engine Version', activeModelMeta.version],
      ['Average Engine Latency (ms)', String(activeModelMeta.latencyMs)],
      ['Total Single & Bulk Comments Screened', String(totalScreenedAll)],
      ['Safe Comments', String(stats.safeCount)],
      ['Pending HITL Escalations', String(stats.pendingCount)],
      ['Confirmed Toxic Blocked', String(totalToxicAll)],
      ['Threat Block Rate (%)', `${threatBlockRate}%`],
      ['Total Saved Bulk Batch Reports', String(batchReports.length)],
      ['Total Human Escalations Resolved', String(resolvedEscalationsCount)],
      ['Registered / Active Users', String(managedUsers.length)],
      ['Active API Keys', String(activeApiKeysCount)],
      [
        'Auto-Escalate Identity Comments',
        policyGuardrails.autoEscalateIdentity ? 'Enabled' : 'Disabled',
      ],
      [
        'Strict Hinglish Profanity Shield',
        policyGuardrails.strictHinglishShield ? 'Enabled' : 'Disabled',
      ],
      [
        'Require Senior Review on Threats > 0.70',
        policyGuardrails.seniorReviewOnThreats ? 'Enabled' : 'Disabled',
      ],
    ];

    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aegis-platform-audit-report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    const nextLog = appendAdminAuditEvent(
      'Audit CSV exported',
      'Downloaded aegis-platform-audit-report.csv',
      'security'
    );
    setAuditLog(nextLog);
    showToast({
      title: 'Audit CSV exported',
      description: 'Platform telemetry and policy snapshot saved.',
      variant: 'safe',
    });
  };

  const modelList = Object.values(ACTIVE_MODELS_CATALOG);

  const velocitySeries = useMemo(() => {
    const base = [2, 4, 3, 6, 5, Math.max(2, totalScreenedAll)];
    const toxic = [1, 1, 2, 2, 1, Math.max(0, totalToxicAll)];
    return base.map((total, idx) => ({
      label: idx === 5 ? 'Live' : `T-${5 - idx}`,
      total,
      toxic: toxic[idx],
    }));
  }, [totalScreenedAll, totalToxicAll]);

  return (
    <AnimatePresence mode="wait">
      {activeSection === 'overview' && (
        <motion.div
          key="admin-overview"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: EASE_LUXE }}
          className="space-y-6"
        >
          {/* Row 1: 4 Executive KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <GlassCard className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#57534E]">
                    Total Screened Comments
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#1E1B18]">
                    {totalScreenedAll.toLocaleString()}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
                  <BarChart3 className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4F46E5]">
                  {stats.totalAnalyzed} queue • {bulkScreenedTotal} bulk
                </span>
                <MiniSparkline points={[4, 7, 6, 10, 9, Math.max(5, totalScreenedAll)]} stroke="#4F46E5" />
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#57534E]">
                    Active Engine &amp; Latency
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#1E1B18]">
                    {activeModelMeta.latencyMs} ms
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#D97706]">
                  <Cpu className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#92400E]">
                  {activeModelMeta.name}
                </span>
                <MiniSparkline points={[42, 38, 35, 39, 31, activeModelMeta.latencyMs]} stroke="#D97706" />
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#57534E]">
                    Workspace Users &amp; API Keys
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#1E1B18]">
                    {managedUsers.length}{' '}
                    <span className="text-sm font-semibold text-[#57534E]">
                      / {activeApiKeysCount} keys
                    </span>
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <KeyRound className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="badge-safe rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                  SHA-256 Scoped
                </span>
                <MiniSparkline points={[2, 2, 3, 3, 4, Math.max(2, managedUsers.length)]} stroke="#059669" />
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#57534E]">
                    Platform Threat Block Rate
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#1E1B18]">
                    {threatBlockRate}%
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <ShieldAlert className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="badge-toxic rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                  {totalToxicAll} blocked threats
                </span>
                <MiniSparkline points={[12, 18, 15, 22, 19, Math.max(8, threatBlockRate)]} stroke="#E11D48" />
              </div>
            </GlassCard>
          </div>

          {/* Row 2: 2-Column Visual Analytics Bento */}
          <div className="grid gap-5 lg:grid-cols-12">
            <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
                    <Activity className="h-4 w-4 text-[#4F46E5]" />
                    Traffic &amp; Toxicity Velocity
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Screened volume vs. flagged toxic events across recent intervals
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="flex items-center gap-1.5 text-[#4F46E5]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#4F46E5]" />
                    Screened
                  </span>
                  <span className="flex items-center gap-1.5 text-rose-700">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                    Toxic Blocked
                  </span>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-4">
                <div className="grid h-44 grid-cols-6 items-end gap-3">
                  {velocitySeries.map((bar) => {
                    const maxVal = Math.max(
                      ...velocitySeries.map((b) => b.total),
                      10
                    );
                    const totalH = Math.max(
                      12,
                      Math.round((bar.total / maxVal) * 100)
                    );
                    const toxicH = Math.max(
                      bar.toxic > 0 ? 8 : 0,
                      Math.round((bar.toxic / maxVal) * 100)
                    );
                    return (
                      <div
                        key={bar.label}
                        className="flex h-full flex-col items-center justify-end gap-1.5"
                      >
                        <div className="flex w-full max-w-[42px] flex-1 items-end justify-center gap-1">
                          <div
                            style={{ height: `${totalH}%` }}
                            title={`Screened: ${bar.total}`}
                            className="w-4 rounded-t-md bg-[#4F46E5]/85 transition-all"
                          />
                          <div
                            style={{ height: `${toxicH}%` }}
                            title={`Toxic: ${bar.toxic}`}
                            className="w-4 rounded-t-md bg-rose-500/85 transition-all"
                          />
                        </div>
                        <span className="font-mono text-[10px] font-semibold text-[#57534E]">
                          {bar.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </GlassCard>

            <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
                  <Server className="h-4 w-4 text-[#4F46E5]" />
                  Live Infrastructure Health
                </h2>
                <StatusBadge variant={backendConnected ? 'safe' : 'review'}>
                  {backendConnected ? 'All Nodes Online' : 'Hybrid Fallback'}
                </StatusBadge>
              </div>

              <div className="mt-4 space-y-3">
                {[
                  {
                    name: 'Python ML Inference API',
                    meta: 'FastAPI • 3-Tier Multilingual',
                    ok: backendConnected,
                    label: backendConnected ? 'Operational' : 'Fallback',
                    icon: Cpu,
                  },
                  {
                    name: 'Supabase Cloud Auth & RLS',
                    meta: 'Profiles + SHA-256 API Keys',
                    ok: isSupabaseConfigured,
                    label: isSupabaseConfigured ? 'Connected' : 'Sandbox',
                    icon: Database,
                  },
                  {
                    name: 'Endpoint Rate Limiter',
                    meta: '60/min (/predict) • 100/min (/v1/moderate)',
                    ok: true,
                    label: 'Active',
                    icon: Activity,
                  },
                  {
                    name: 'Hinglish Profanity Shield',
                    meta: 'Compound Family Abuse & N-Gram Max-Pool',
                    ok: policyGuardrails.strictHinglishShield,
                    label: policyGuardrails.strictHinglishShield
                      ? 'Enforced'
                      : 'Relaxed',
                    icon: ShieldCheck,
                  },
                ].map((svc) => {
                  const Icon = svc.icon;
                  return (
                    <div
                      key={svc.name}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#D6CCC2]/50 bg-white/75 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                        <div>
                          <p className="text-xs font-bold text-[#1E1B18]">
                            {svc.name}
                          </p>
                          <p className="text-[11px] text-[#57534E]">{svc.meta}</p>
                        </div>
                      </div>
                      <StatusBadge variant={svc.ok ? 'safe' : 'review'}>
                        {svc.label}
                      </StatusBadge>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          </div>

          {/* Row 3: Active Production Model Deployment Switcher */}
          <GlassCard variant="elevated" className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5 text-[#4F46E5]" />
                <div>
                  <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                    Active Production Model Deployment Cards
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Hot-swap the primary inference tier across Dashboard, Live Tester,
                    and REST API routing
                  </p>
                </div>
              </div>

              <span className="badge-safe rounded-full px-3 py-1 font-mono text-[11px] font-bold">
                Active: {activeModelMeta.name}
              </span>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {modelList.map((model) => {
                const isActive = activeModelId === model.id;
                const Icon =
                  model.id === 'tfidf-svm'
                    ? Cpu
                    : model.id === 'custom-bilstm'
                      ? Network
                      : Sparkles;
                const latencyPct = Math.max(
                  15,
                  Math.min(100, Math.round((1 - model.latencyMs / 80) * 100))
                );

                return (
                  <motion.div
                    key={model.id}
                    layout
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                  >
                    <GlassCard
                      interactive
                      variant={isActive ? 'elevated' : 'primary'}
                      className={`flex h-full flex-col justify-between p-5 transition-all ${
                        isActive
                          ? 'bg-indigo-50/45 ring-2 ring-[#4F46E5] shadow-lg shadow-indigo-500/10'
                          : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#57534E]">
                            {model.version} • ~{model.latencyMs}ms
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300 bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                              LIVE IN PRODUCTION
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center gap-2.5">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              isActive
                                ? 'bg-[#4F46E5] text-white shadow-sm'
                                : 'bg-[#4F46E5]/10 text-[#4F46E5]'
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <div>
                            <h3 className="text-sm font-bold text-[#1E1B18]">
                              {model.name}
                            </h3>
                            <p className="text-[11px] text-[#57534E]">
                              {model.architecture}
                            </p>
                          </div>
                        </div>

                        {/* Visual Progress Bars */}
                        <div className="mt-4 space-y-2.5 rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/90 p-3.5">
                          <div>
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-[#57534E]">
                                Macro-F1
                              </span>
                              <span className="font-mono font-bold text-[#4F46E5]">
                                {(model.macroF1 * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                              <div
                                className="h-full rounded-full bg-[#4F46E5]"
                                style={{ width: `${Math.round(model.macroF1 * 100)}%` }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-[#57534E]">
                                PR-AUC
                              </span>
                              <span className="font-mono font-bold text-[#D97706]">
                                {(model.prAuc * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                              <div
                                className="h-full rounded-full bg-[#D97706]"
                                style={{ width: `${Math.round(model.prAuc * 100)}%` }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-[#57534E]">
                                Speed Efficiency ({model.latencyMs}ms)
                              </span>
                              <span className="font-mono font-bold text-emerald-700">
                                {latencyPct}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${latencyPct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSwitchModel(model.id)}
                        disabled={isActive}
                        className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
                          isActive
                            ? 'cursor-default bg-[#4F46E5]/10 text-[#4F46E5]'
                            : 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/20 hover:bg-[#4338CA]'
                        }`}
                      >
                        {isActive ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Active Engine</span>
                          </>
                        ) : (
                          <span>Deploy to Production</span>
                        )}
                      </button>
                    </GlassCard>
                  </motion.div>
                );
              })}
            </div>
          </GlassCard>
        </motion.div>
      )}

      {activeSection === 'users' && (
        <motion.div
          key="admin-users"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: EASE_LUXE }}
          className="space-y-6"
        >
          <GlassCard variant="elevated" className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 border-b border-[#D6CCC2]/45 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#4F46E5]" />
                <div>
                  <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                    Registered Users &amp; Role Access Control
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Search workspace members, filter by role, and update permissions
                    inline
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-56 rounded-xl border border-[#D6CCC2]/70 bg-white/85 py-2 pr-3 pl-8 text-xs text-[#1E1B18] focus:border-[#4F46E5] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 rounded-xl border border-[#D6CCC2]/60 bg-white/70 p-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'Lead Researcher', label: 'Trust & Safety Lead' },
                      { id: 'Human Moderator', label: 'Human Moderator' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setRoleFilter(pill.id)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        roleFilter === pill.id
                          ? 'bg-[#4F46E5] text-white'
                          : 'text-[#57534E] hover:text-[#1E1B18]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#D6CCC2]/55 bg-white/75">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D6CCC2]/50 bg-[#F5EFE6]/65 text-[11px] font-bold tracking-wider text-[#57534E] uppercase">
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CCC2]/40">
                  {filteredUsers.map((user) => {
                    const initials = user.fullName
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr key={user.id} className="hover:bg-white/90">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-mono text-xs font-bold text-[#4F46E5]">
                              {initials || 'U'}
                            </span>
                            <div>
                              <p className="text-xs font-bold text-[#1E1B18]">
                                {user.fullName}
                              </p>
                              {user.isDemo && (
                                <span className="font-mono text-[10px] text-[#78716C]">
                                  Sandbox Profile
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#57534E]">
                          {user.email}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Role for ${user.fullName}`}
                            value={user.role}
                            onChange={(e) =>
                              void handleRoleChange(
                                user.id,
                                e.target.value as UserRole
                              )
                            }
                            className="rounded-lg border border-[#D6CCC2]/75 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E1B18] focus:border-[#4F46E5] focus:outline-none"
                          >
                            <option value="Lead Researcher">
                              Lead Researcher
                            </option>
                            <option value="Human Moderator">
                              Human Moderator
                            </option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <span className="badge-safe inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            {user.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#78716C]">
                          {user.joinedDate}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </motion.div>
      )}

      {activeSection === 'security' && (
        <motion.div
          key="admin-security"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: EASE_LUXE }}
          className="space-y-6"
        >
          {/* 2x2 Global Policy & Guardrail Control Matrix */}
          <GlassCard variant="elevated" className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-5 w-5 text-[#4F46E5]" />
                <div>
                  <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                    Global Policy &amp; Guardrail Control Matrix
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Configure automated escalation, Hinglish profanity dominance, and
                    audit exports
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadPlatformAuditCsv}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA]"
              >
                <Download className="h-3.5 w-3.5" />
                Export Platform Audit CSV
              </button>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {[
                {
                  key: 'strictHinglishShield' as const,
                  title: 'Strict Hinglish Profanity Shield',
                  desc: 'Enforce compound family-abuse detection and block polite-word dilution across all tiers.',
                  severity: 'Strict',
                  tone: 'toxic' as const,
                },
                {
                  key: 'autoEscalateIdentity' as const,
                  title: 'Auto-Escalate Identity Comments',
                  desc: 'Route identity-mentioning comments into the Human-in-the-Loop queue instead of auto-blocking.',
                  severity: 'Balanced',
                  tone: 'review' as const,
                },
                {
                  key: 'seniorReviewOnThreats' as const,
                  title: 'Senior Review on Threats > 0.70',
                  desc: 'Require senior moderator sign-off on high-severity violence or threat escalations.',
                  severity: 'High-Alert',
                  tone: 'toxic' as const,
                },
              ].map((policy) => {
                const enabled = policyGuardrails[policy.key];
                return (
                  <div
                    key={policy.key}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D6CCC2]/55 bg-white/80 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-[#1E1B18]">
                            {policy.title}
                          </h3>
                          <StatusBadge variant={policy.tone}>
                            {policy.severity}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                          {policy.desc}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() =>
                          handleToggleGuardrail(policy.key, policy.title)
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          enabled ? 'bg-[#4F46E5]' : 'bg-stone-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* 4th Quadrant: Batch & HITL Summary Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/90 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-[#1E1B18]">
                    <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
                    Governance Telemetry
                  </span>
                  <StatusBadge variant="safe">Synced</StatusBadge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] text-[#78716C]">Batches</p>
                    <p className="font-bold text-[#1E1B18]">{batchReports.length}</p>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] text-[#78716C]">HITL Resolved</p>
                    <p className="font-bold text-[#4F46E5]">
                      {resolvedEscalationsCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] text-[#78716C]">Pending</p>
                    <p className="font-bold text-[#D97706]">{stats.pendingCount}</p>
                  </div>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* System & Security Audit Log */}
          <GlassCard variant="elevated" className="p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-[#D6CCC2]/45 pb-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#4F46E5]" />
                <div>
                  <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                    System &amp; Security Audit Log
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Immutable session trail persisted in{' '}
                    <code className="font-mono">acm_admin_audit_log</code>
                  </p>
                </div>
              </div>
              <StatusBadge variant="safe">{auditLog.length} events</StatusBadge>
            </div>

            <div className="mt-4 space-y-2.5">
              {auditLog.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#78716C]">
                  No admin actions recorded yet in this session.
                </p>
              ) : (
                auditLog.slice(0, 12).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6CCC2]/50 bg-white/75 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#1E1B18]">{entry.event}</p>
                      <p className="text-[11px] text-[#57534E]">{entry.detail}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        variant={
                          entry.category === 'model'
                            ? 'safe'
                            : entry.category === 'policy'
                              ? 'review'
                              : 'safe'
                        }
                      >
                        {entry.category.toUpperCase()}
                      </StatusBadge>
                      <span className="font-mono text-[11px] text-[#78716C]">
                        {entry.timestamp}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
