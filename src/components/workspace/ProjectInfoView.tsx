import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Server,
  ShieldCheck,
} from 'lucide-react';
import {
  ENTERPRISE_SLA_METRICS,
  OPERATIONAL_BOUNDARIES,
  PIPELINE_SAFEGUARD_STEPS,
} from '../../data/evaluationBenchmarks';
import { PROJECT_INFO } from '../../data/researchData';
import { GlassCard } from '../ui/GlassCard';
import type { WorkspaceTabId } from './types';

interface ViewProps {
  onNavigateTab?: (tab: WorkspaceTabId) => void;
}

export function ProjectInfoView(_props: ViewProps) {
  return (
    <div className="space-y-6">
      {/* 1. System Architecture & Data Privacy Pipeline */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                System Architecture &amp; Data Privacy Pipeline
              </h2>
              <p className="text-xs text-[#57534E]">
                5-stage stateless processing pipeline with strict split
                isolation and zero-data-retention support
              </p>
            </div>
          </div>

          <span className="badge-safe inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold">
            <Lock className="h-3 w-3" />
            GDPR &amp; ISO 27001 Ready
          </span>
        </div>

        <div className="mt-5 grid gap-3.5 md:grid-cols-5">
          {PIPELINE_SAFEGUARD_STEPS.map((item) => (
            <GlassCard key={item.step} className="p-4">
              <span className="font-mono text-xs font-bold text-[#4F46E5]">
                STAGE {item.step}
              </span>
              <h3 className="mt-2 text-xs leading-snug font-bold text-[#1E1B18]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E]">
                {item.detail}
              </p>
            </GlassCard>
          ))}
        </div>
      </GlassCard>

      {/* 2. Enterprise SLA & Compliance Posture */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Enterprise SLA &amp; Security Posture
              </h3>
              <p className="text-xs text-[#57534E]">
                Production reliability commitments for {PROJECT_INFO.name} by{' '}
                {PROJECT_INFO.vendor}
              </p>
            </div>
          </div>

          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#166534]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            All Systems Operational
          </span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ENTERPRISE_SLA_METRICS.map((sla) => (
            <div
              key={sla.id}
              className="rounded-2xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-4"
            >
              <span className="text-xs font-semibold text-[#57534E]">
                {sla.label}
              </span>
              <p className="mt-1.5 font-mono text-xl font-bold text-[#4F46E5]">
                {sla.value}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E]">
                {sla.detail}
              </p>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 3. Model Operational Boundaries */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-[#D6CCC2]/45 pb-4">
          <AlertTriangle className="h-5 w-5 text-[#D97706]" />
          <div>
            <h3 className="text-base font-bold text-[#1E1B18]">
              Model Operational Boundaries &amp; Governance
            </h3>
            <p className="text-xs text-[#57534E]">
              Transparent system guardrails for Trust &amp; Safety compliance
              teams
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {OPERATIONAL_BOUNDARIES.map((lim) => (
            <div
              key={lim.title}
              className="rounded-2xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-4"
            >
              <h4 className="text-sm font-bold text-[#1E1B18]">{lim.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                {lim.detail}
              </p>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
