import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  FileSpreadsheet,
  Globe2,
  MessageSquareText,
  Plus,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  useModeration,
  type CommentStatus,
} from '../../context/ModerationContext';
import { detectLanguage, type DetectedLanguage } from '../../utils/moderationEngine';
import { EASE_LUXE, SPRING_METER, SPRING_SNAPPY } from '../../utils/motion';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';
import type { WorkspaceTabId } from './types';

function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 420;
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return (
    <span>
      {display}
      {suffix}
    </span>
  );
}

function MiniSparkline({
  color,
  points,
}: {
  color: string;
  points: number[];
}) {
  const max = Math.max(1, ...points);
  const coords = points
    .map((val, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * 72;
      const y = 22 - (val / max) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="74" height="24" viewBox="0 0 74 24" className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

type QueueFilter = 'pending' | 'safe' | 'toxic' | 'all';

const FILTER_OPTIONS: { id: QueueFilter; label: string }[] = [
  { id: 'pending', label: 'Pending Review' },
  { id: 'safe', label: 'Approved (Safe)' },
  { id: 'toxic', label: 'Confirmed Toxic' },
  { id: 'all', label: 'All Items' },
];

interface ModeratorDashboardViewProps {
  onNavigateTab?: (tab: WorkspaceTabId) => void;
}

export function ModeratorDashboardView({
  onNavigateTab,
}: ModeratorDashboardViewProps) {
  const routerNavigate = useNavigate();
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const {
    items,
    stats,
    lowThreshold,
    highThreshold,
    setConfidenceBounds,
    resolveItem,
    clearHistory,
    activeModelMeta,
  } = useModeration();

  const [activeFilter, setActiveFilter] = useState<QueueFilter>('pending');

  const reviewerName = currentUser?.name ?? 'Moderator';

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return items;
    return items.filter((item) => item.status === activeFilter);
  }, [items, activeFilter]);

  const resolvedAuditItems = useMemo(
    () => items.filter((i) => i.status !== 'pending' && i.reviewedBy).slice(0, 6),
    [items]
  );

  const languageBreakdown = useMemo(() => {
    const counts: Record<DetectedLanguage, number> = {
      English: 0,
      Hinglish: 0,
      'Devanagari Hindi': 0,
    };
    for (const item of items) {
      const lang =
        item.language ??
        detectLanguage(
          item.text,
          item.text.toLowerCase().split(/[\s,.!?;:'"()]+/)
        );
      counts[lang] += 1;
    }
    return counts;
  }, [items]);

  const hasItems = stats.totalAnalyzed > 0;
  const safePct = hasItems
    ? Math.round((stats.safeCount / stats.totalAnalyzed) * 100)
    : 0;
  const pendingPct = hasItems
    ? Math.round((stats.pendingCount / stats.totalAnalyzed) * 100)
    : 0;
  const toxicPct = hasItems ? Math.max(0, 100 - safePct - pendingPct) : 0;

  const countForFilter = (filter: QueueFilter) => {
    if (filter === 'all') return stats.totalAnalyzed;
    if (filter === 'pending') return stats.pendingCount;
    if (filter === 'safe') return stats.safeCount;
    return stats.toxicCount;
  };

  // Dynamic sparkline series derived from actual analyzed items
  const sparkTotal = hasItems
    ? [1, Math.max(1, Math.round(stats.totalAnalyzed * 0.35)), Math.max(1, Math.round(stats.totalAnalyzed * 0.65)), stats.totalAnalyzed]
    : [0, 0, 0, 0];
  const sparkSafe = hasItems
    ? [0, Math.round(stats.safeCount * 0.4), Math.round(stats.safeCount * 0.75), stats.safeCount]
    : [0, 0, 0, 0];
  const sparkPending = hasItems
    ? [0, Math.round(stats.pendingCount * 0.5), Math.round(stats.pendingCount * 0.8), stats.pendingCount]
    : [0, 0, 0, 0];
  const sparkToxic = hasItems
    ? [0, Math.round(stats.toxicCount * 0.4), Math.round(stats.toxicCount * 0.7), stats.toxicCount]
    : [0, 0, 0, 0];

  const renderStatusBadge = (status: CommentStatus) => {
    if (status === 'safe') {
      return (
        <StatusBadge variant="safe">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Approved (Safe)</span>
        </StatusBadge>
      );
    }
    if (status === 'toxic') {
      return (
        <StatusBadge variant="toxic">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Confirmed Toxic</span>
        </StatusBadge>
      );
    }
    return (
      <StatusBadge variant="review">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Pending Review</span>
      </StatusBadge>
    );
  };

  return (
    <div className="space-y-6">
      {/* ROW 1: Command Center Header Strip */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#57534E]">
                Trust &amp; Safety Command Center •
              </span>
              <span className="glass-pill rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#4F46E5]">
                {currentUser?.role ?? 'Human Moderator'}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#1E1B18] sm:text-2xl">
              Welcome back, {currentUser?.name ?? 'Moderator'}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
              <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono font-semibold text-[#1E1B18]">
                <Cpu className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>{activeModelMeta.name}</span>
              </span>
              <button
                type="button"
                onClick={() => routerNavigate('/admin')}
                className="cursor-pointer font-semibold text-[#4F46E5] underline-offset-2 hover:underline"
              >
                Switch Model
              </button>
              <span className="text-[#D6CCC2]">|</span>
              <span className="badge-review rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                Routing Gate: {lowThreshold.toFixed(2)} – {highThreshold.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab?.('live_tester')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
            >
              <Plus className="h-4 w-4" />
              <span>Analyze Comment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('bulk_upload')}
              className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-[#1E1B18]"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
              <span>Bulk Upload</span>
            </button>
          </div>
        </div>
      </GlassCard>

      {/* ROW 2: 4 Rich KPI Telemetry Cards with Sparklines */}
      <section aria-label="Moderation KPIs" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard interactive className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#57534E]">
              Total Comments Screened
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5]/10 text-[#4F46E5]">
              <MessageSquareText className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-2xl font-bold text-[#1E1B18]">
              <AnimatedCounter value={stats.totalAnalyzed} />
            </p>
            <MiniSparkline color="#4F46E5" points={sparkTotal} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#57534E]">
            Active Engine: {activeModelMeta.shortName}
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#57534E]">
              Safe Pass Rate
            </span>
            <span className="badge-safe rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
              {stats.safeCount} Safe
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-2xl font-bold text-[#1E1B18]">
              <AnimatedCounter value={stats.safeRate} suffix="%" />
            </p>
            <MiniSparkline color="#16A34A" points={sparkSafe} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#57534E]">
            Cleared with zero false-positive suppression
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#57534E]">
              Pending HITL Escalations
            </span>
            <span className="badge-review rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
              {stats.pendingCount > 0 ? 'SLA Active' : 'Clear'}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-2xl font-bold text-[#1E1B18]">
              <AnimatedCounter value={stats.pendingCount} />
            </p>
            <MiniSparkline color="#D97706" points={sparkPending} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#57534E]">
            {stats.pendingCount > 0
              ? 'Borderline items awaiting moderator decision'
              : 'No pending human reviews'}
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#57534E]">
              Confirmed Toxic Blocked
            </span>
            <span className="badge-toxic rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
              Macro F1 {activeModelMeta.macroF1.toFixed(2)}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-2xl font-bold text-[#1E1B18]">
              <AnimatedCounter value={stats.toxicCount} />
            </p>
            <MiniSparkline color="#DC2626" points={sparkToxic} />
          </div>
          <p className="mt-1.5 text-[11px] text-[#57534E]">
            High-confidence abuse &amp; policy blocks
          </p>
        </GlassCard>
      </section>

      {/* ROW 3: 3-Column Visual Analytics Bento Grid */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* (a) Custom SVG Telemetry Chart & Stacked Distribution */}
        <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1E1B18]">
                Moderation Distribution Telemetry
              </h3>
              <p className="text-xs text-[#57534E]">
                Safe vs. Human Review vs. Toxic ratio
              </p>
            </div>
            <Activity className="h-4 w-4 text-[#4F46E5]" />
          </div>

          {/* Custom SVG Area/Bar Telemetry */}
          <div className="mt-4 rounded-xl border border-[#D6CCC2]/45 bg-[#FDFBF7]/85 p-3">
            <svg viewBox="0 0 280 86" className="h-24 w-full">
              <line x1="0" y1="20" x2="280" y2="20" stroke="#E7E0D6" strokeDasharray="3 3" />
              <line x1="0" y1="45" x2="280" y2="45" stroke="#E7E0D6" strokeDasharray="3 3" />
              <line x1="0" y1="70" x2="280" y2="70" stroke="#D6CCC2" />
              {hasItems ? (
                <>
                  <rect x="28" y={70 - safePct * 0.55} width="48" height={Math.max(4, safePct * 0.55)} rx="6" fill="#16A34A" opacity="0.85" />
                  <rect x="116" y={70 - pendingPct * 0.55} width="48" height={Math.max(4, pendingPct * 0.55)} rx="6" fill="#D97706" opacity="0.85" />
                  <rect x="204" y={70 - toxicPct * 0.55} width="48" height={Math.max(4, toxicPct * 0.55)} rx="6" fill="#DC2626" opacity="0.85" />
                </>
              ) : (
                <text x="140" y="48" textAnchor="middle" fill="#57534E" fontSize="10" fontFamily="JetBrains Mono">
                  Awaiting live scan telemetry
                </text>
              )}
              <text x="52" y="82" textAnchor="middle" fill="#166534" fontSize="9" fontWeight="700">Safe ({safePct}%)</text>
              <text x="140" y="82" textAnchor="middle" fill="#92400E" fontSize="9" fontWeight="700">Review ({pendingPct}%)</text>
              <text x="228" y="82" textAnchor="middle" fill="#991B1B" fontSize="9" fontWeight="700">Toxic ({toxicPct}%)</text>
            </svg>
          </div>

          {/* Horizontal Stacked Bar */}
          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#E7E0D6]/80 p-0.5">
            {safePct > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${safePct}%` }}
                transition={SPRING_METER}
                className="h-full rounded-l-full bg-emerald-600"
              />
            )}
            {pendingPct > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pendingPct}%` }}
                transition={SPRING_METER}
                className="h-full bg-[#D97706]"
              />
            )}
            {toxicPct > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${toxicPct}%` }}
                transition={SPRING_METER}
                className="h-full rounded-r-full bg-red-600"
              />
            )}
          </div>
        </GlassCard>

        {/* (b) Category & Language Breakdown Card */}
        <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1E1B18]">
                Language Telemetry
              </h3>
              <p className="text-xs text-[#57534E]">
                Multilingual traffic split
              </p>
            </div>
            <Globe2 className="h-4 w-4 text-[#D97706]" />
          </div>

          <div className="mt-4 space-y-3">
            {(
              [
                { label: 'English', key: 'English' as DetectedLanguage, color: 'bg-[#4F46E5]' },
                { label: 'Hinglish', key: 'Hinglish' as DetectedLanguage, color: 'bg-[#D97706]' },
                { label: 'Hindi', key: 'Devanagari Hindi' as DetectedLanguage, color: 'bg-emerald-600' },
              ] as const
            ).map((lang) => {
              const count = languageBreakdown[lang.key];
              const pct = hasItems
                ? Math.round((count / stats.totalAnalyzed) * 100)
                : 0;
              return (
                <div key={lang.key}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#1E1B18]">
                      {lang.label}
                    </span>
                    <span className="font-mono text-[#57534E]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={SPRING_METER}
                      className={`h-full rounded-full ${lang.color}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3 font-mono text-[11px] text-[#57534E]">
            Avg Latency: ~{activeModelMeta.latencyMs}ms • PR-AUC:{' '}
            {activeModelMeta.prAuc.toFixed(3)}
          </div>
        </GlassCard>

        {/* (c) Interactive Confidence Routing Tuner */}
        <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1E1B18]">
                Confidence Routing Tuner
              </h3>
              <p className="text-xs text-[#57534E]">
                Adjust HITL escalation zone live
              </p>
            </div>
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#4F46E5]" />
          </div>

          <div className="mt-4">
            <div className="relative h-5 w-full overflow-hidden rounded-full border border-[#D6CCC2]/60 bg-white/80">
              <div
                className="absolute inset-y-0 left-0 bg-emerald-500/25"
                style={{ width: `${lowThreshold * 100}%` }}
              />
              <div
                className="absolute inset-y-0 bg-[#D97706]/35"
                style={{
                  left: `${lowThreshold * 100}%`,
                  width: `${(highThreshold - lowThreshold) * 100}%`,
                }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-red-500/25"
                style={{ width: `${(1 - highThreshold) * 100}%` }}
              />
            </div>

            <div className="mt-2 flex justify-between font-mono text-[10px] font-semibold text-[#57534E]">
              <span>0.00 Safe</span>
              <span className="text-[#92400E]">
                HITL ({lowThreshold.toFixed(2)} – {highThreshold.toFixed(2)})
              </span>
              <span>1.00 Toxic</span>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#1E1B18]">Lower Bound</span>
                <span className="font-mono font-bold text-[#4F46E5]">
                  {lowThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.6}
                step={0.05}
                value={lowThreshold}
                onChange={(e) =>
                  setConfidenceBounds(Number(e.target.value), highThreshold)
                }
                aria-label="Lower confidence threshold for human review"
                className="mt-1 w-full cursor-pointer accent-[#4F46E5]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[#1E1B18]">Upper Bound</span>
                <span className="font-mono font-bold text-[#D97706]">
                  {highThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.55}
                max={0.9}
                step={0.05}
                value={highThreshold}
                onChange={(e) =>
                  setConfidenceBounds(lowThreshold, Number(e.target.value))
                }
                aria-label="Upper confidence threshold for auto-blocking"
                className="mt-1 w-full cursor-pointer accent-[#D97706]"
              />
            </div>
          </div>
        </GlassCard>
      </section>

      {/* ROW 4: HITL Review Queue + Recent Decision Audit Trail */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* HITL Review Queue */}
        <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#D6CCC2]/50 pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                Trust &amp; Safety Escalation Queue
              </h2>
              <p className="text-xs text-[#57534E]">
                Review borderline, sarcastic, or identity-sensitive comments
                escalated by the confidence gate
              </p>
            </div>

            <button
              type="button"
              disabled={!hasItems}
              onClick={clearHistory}
              className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-3.5 py-2 text-xs font-semibold text-[#991B1B] disabled:cursor-not-allowed disabled:opacity-45 sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActiveFilter(opt.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                      : 'glass-button-secondary text-[#57534E]'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#E7E0D6]/70 text-[#1E1B18]'
                    }`}
                  >
                    {countForFilter(opt.id)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 space-y-3.5">
            <AnimatePresence mode="popLayout">
              {!hasItems ? (
                <motion.div
                  key="clean-empty-state"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_LUXE }}
                  className="glass-card rounded-2xl border border-dashed border-[#D6CCC2] px-6 py-10 text-center"
                >
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5]/12 text-[#4F46E5]">
                    <ShieldCheck className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-[#1E1B18]">
                    No Comments Analyzed Yet
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#57534E]">
                    Run your first comment through the Live Comment Tester to
                    see real-time toxicity telemetry and human-in-the-loop
                    escalations here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.('live_tester')}
                    className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
                  >
                    <span>Open Live Comment Tester</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ) : filteredItems.length === 0 ? (
                <motion.div
                  key="empty-queue"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl border border-dashed border-[#D6CCC2] bg-[#FDFBF7]/70 p-8 text-center"
                >
                  <p className="text-sm font-semibold text-[#1E1B18]">
                    No items in this filter view
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">
                    Switch filter tabs or analyze another comment in the Live
                    Comment Tester.
                  </p>
                </motion.div>
              ) : (
                filteredItems.map((item) => {
                  const lang =
                    item.language ??
                    detectLanguage(
                      item.text,
                      item.text.toLowerCase().split(/[\s,.!?;:'"()]+/)
                    );
                  return (
                    <motion.div
                      layout
                      key={item.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -6 }}
                      transition={{
                        layout: SPRING_SNAPPY,
                        duration: 0.22,
                        ease: EASE_LUXE,
                      }}
                      className="glass-card rounded-2xl p-4 transition-colors sm:p-5"
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div className="flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderStatusBadge(item.status)}

                            <span className="glass-pill rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4F46E5]">
                              {lang === 'Devanagari Hindi' ? 'Hindi' : lang}
                            </span>

                            <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1E1B18] ring-1 ring-[#D6CCC2]/60">
                              {(item.confidence * 100).toFixed(1)}% conf
                            </span>

                            <span className="inline-flex items-center gap-1 text-[11px] text-[#57534E]">
                              <Clock className="h-3 w-3" />
                              {item.createdAt}
                            </span>
                          </div>

                          <p className="text-sm leading-relaxed font-medium text-[#1E1B18]">
                            &ldquo;{item.text}&rdquo;
                          </p>

                          <p className="text-xs text-[#57534E]">
                            <span className="font-semibold text-[#1E1B18]">
                              Signal:
                            </span>{' '}
                            {item.flagReason}
                          </p>
                        </div>

                        {item.status === 'pending' && (
                          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                            <button
                              type="button"
                              onClick={() => {
                                resolveItem(item.id, 'safe', reviewerName);
                                showToast({
                                  title: 'Comment Approved as Safe',
                                  description: `Logged decision by ${reviewerName}.`,
                                  variant: 'safe',
                                });
                              }}
                              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-400/60 bg-[#DCFCE7]/85 px-3.5 py-2 text-xs font-bold text-[#166534] transition-all hover:-translate-y-0.5 hover:bg-[#DCFCE7]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Approve Safe</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                resolveItem(item.id, 'toxic', reviewerName);
                                showToast({
                                  title: 'Comment Confirmed Toxic',
                                  description: `Blocked and logged by ${reviewerName}.`,
                                  variant: 'toxic',
                                });
                              }}
                              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-red-400/60 bg-[#FEE2E2]/85 px-3.5 py-2 text-xs font-bold text-[#991B1B] transition-all hover:-translate-y-0.5 hover:bg-[#FEE2E2]"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>Confirm Toxic</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </GlassCard>

        {/* Moderator Decision Audit Log */}
        <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#4F46E5]" />
              <h3 className="text-sm font-bold text-[#1E1B18]">
                Moderator Decision Audit Log
              </h3>
            </div>
            <span className="glass-pill rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-[#57534E]">
              {resolvedAuditItems.length}
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {resolvedAuditItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6CCC2] bg-[#FDFBF7]/70 p-5 text-center">
                <p className="text-xs font-semibold text-[#1E1B18]">
                  No decisions logged yet
                </p>
                <p className="mt-1 text-[11px] text-[#57534E]">
                  Resolved items will appear here with reviewer attribution and
                  timestamps.
                </p>
              </div>
            ) : (
              resolvedAuditItems.map((log) => (
                <div
                  key={`audit-${log.id}`}
                  className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        log.status === 'safe' ? 'badge-safe' : 'badge-toxic'
                      }`}
                    >
                      {log.status === 'safe' ? 'Approved Safe' : 'Confirmed Toxic'}
                    </span>
                    <span className="font-mono text-[10px] text-[#57534E]">
                      {log.reviewedAt}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs font-medium text-[#1E1B18]">
                    &ldquo;{log.text}&rdquo;
                  </p>
                  <p className="mt-1 text-[11px] text-[#57534E]">
                    By <strong className="text-[#1E1B18]">{log.reviewedBy}</strong>
                  </p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </section>
    </div>
  );
}
