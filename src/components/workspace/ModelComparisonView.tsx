import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Grid2x2,
  Repeat,
} from 'lucide-react';
import { useState } from 'react';
import {
  CONFUSION_MATRICES,
  DATASET_DISTRIBUTION,
  MODEL_BENCHMARKS,
  MULTI_SEED_BENCHMARKS,
  type ConfusionMatrixData,
} from '../../data/evaluationBenchmarks';
import { GlassCard } from '../ui/GlassCard';
import { EASE_LUXE, SPRING_METER } from '../../utils/motion';
import type { WorkspaceTabId } from './types';

interface ViewProps {
  onNavigateTab?: (tab: WorkspaceTabId) => void;
}

export function ModelComparisonView(_props: ViewProps) {
  const [selectedMatrix, setSelectedMatrix] =
    useState<ConfusionMatrixData['id']>('distilbert');

  const matrix = CONFUSION_MATRICES[selectedMatrix];

  return (
    <div className="space-y-6">
      {/* 1. Imbalanced Dataset & Metric Rationale Banner */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FEF3C7]/85 px-3 py-1 text-xs font-bold text-[#92400E]">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Imbalanced Evaluation Rationale</span>
            </div>
            <h2 className="mt-3 text-lg font-bold text-[#1E1B18] sm:text-xl">
              Why Raw Accuracy Misleads on Toxic Comment Datasets
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              With{' '}
              <span className="font-mono font-semibold text-[#1E1B18]">
                {DATASET_DISTRIBUTION.nonToxicPct}%
              </span>{' '}
              Non-Toxic vs.{' '}
              <span className="font-mono font-semibold text-[#991B1B]">
                {DATASET_DISTRIBUTION.toxicPct}%
              </span>{' '}
              Toxic comments, a trivial majority-class predictor scores ~90%
              accuracy while missing 100% of abuse. We prioritize{' '}
              <strong className="text-[#1E1B18]">Macro F1-Score</strong>,{' '}
              <strong className="text-[#1E1B18]">PR-AUC</strong>,{' '}
              <strong className="text-[#1E1B18]">ROC-AUC</strong>, and{' '}
              <strong className="text-[#1E1B18]">Toxic-Class Recall</strong>.
            </p>
          </div>

          <div className="glass-card shrink-0 rounded-2xl p-4 lg:w-72">
            <div className="flex justify-between font-mono text-xs font-semibold">
              <span className="text-[#166534]">
                Non-Toxic ({DATASET_DISTRIBUTION.nonToxicPct}%)
              </span>
              <span className="text-[#991B1B]">
                Toxic ({DATASET_DISTRIBUTION.toxicPct}%)
              </span>
            </div>
            <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
              <div
                className="h-full bg-emerald-600"
                style={{ width: `${DATASET_DISTRIBUTION.nonToxicPct}%` }}
              />
              <div
                className="h-full bg-red-600"
                style={{ width: `${DATASET_DISTRIBUTION.toxicPct}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[11px] text-[#57534E]">
              Holdout Test Split: n ={' '}
              {DATASET_DISTRIBUTION.totalEvalSamples.toLocaleString()}
            </p>
          </div>
        </div>
      </GlassCard>

      {/* 2. Comprehensive Model Comparison Table & Visual Bars */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Model Benchmark &amp; Telemetry Report
              </h3>
              <p className="text-xs text-[#57534E]">
                Lexical Guard v1 vs. Sequence Shield v2 vs. ContextCore
                Transformer v3
              </p>
            </div>
          </div>
          <span className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5]">
            5 Architectures Evaluated
          </span>
        </div>

        {/* Visual Horizontal Benchmark Bars (Macro F1 & PR-AUC) */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-4">
            <p className="mb-3 font-mono text-xs font-bold text-[#1E1B18] uppercase">
              Macro F1-Score Comparison
            </p>
            <div className="space-y-3">
              {MODEL_BENCHMARKS.map((m) => (
                <div key={`f1-${m.id}`}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#1E1B18]">
                      {m.architecture}
                    </span>
                    <span className="font-mono font-bold text-[#4F46E5]">
                      {m.macroF1.toFixed(3)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${m.macroF1 * 100}%` }}
                      transition={SPRING_METER}
                      className={`h-full rounded-full ${
                        m.isBest ? 'bg-[#4F46E5]' : 'bg-[#57534E]/65'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-4">
            <p className="mb-3 font-mono text-xs font-bold text-[#1E1B18] uppercase">
              PR-AUC (Minority Class Precision-Recall)
            </p>
            <div className="space-y-3">
              {MODEL_BENCHMARKS.map((m) => (
                <div key={`pr-${m.id}`}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#1E1B18]">
                      {m.architecture}
                    </span>
                    <span className="font-mono font-bold text-[#D97706]">
                      {m.prAuc.toFixed(3)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${m.prAuc * 100}%` }}
                      transition={SPRING_METER}
                      className={`h-full rounded-full ${
                        m.isBest ? 'bg-[#D97706]' : 'bg-[#57534E]/65'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Full Metrics Table */}
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#D6CCC2]/50 bg-white/75">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#D6CCC2]/50 bg-[#FDFBF7]/90 text-[11px] font-bold text-[#57534E] uppercase">
                <th className="px-4 py-3">Model Architecture</th>
                <th className="px-3 py-3">Macro F1</th>
                <th className="px-3 py-3">PR-AUC</th>
                <th className="px-3 py-3">ROC-AUC</th>
                <th className="px-3 py-3">Toxic Precision</th>
                <th className="px-3 py-3">Toxic Recall</th>
                <th className="px-3 py-3">Raw Accuracy (Ref)</th>
                <th className="px-3 py-3">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6CCC2]/40">
              {MODEL_BENCHMARKS.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.isBest ? 'bg-[#4F46E5]/6 font-medium' : 'hover:bg-white/60'
                  }
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1E1B18]">
                        {row.architecture}
                      </span>
                      {row.isBest && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/15 px-2 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                          <Award className="h-3 w-3" />
                          Best Overall
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#57534E]">
                      {row.tier}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-[#4F46E5]">
                    {row.macroF1.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-[#D97706]">
                    {row.prAuc.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#1E1B18]">
                    {row.rocAuc.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#1E1B18]">
                    {row.toxicPrecision.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#1E1B18]">
                    {row.toxicRecall.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#57534E]">
                    {(row.rawAccuracy * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-3 font-mono text-[#57534E]">
                    ~{row.latencyMs}ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* 3. Interactive Confusion Matrix Inspector */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Grid2x2 className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Interactive Confusion Matrix Inspector
              </h3>
              <p className="text-xs text-[#57534E]">
                Inspect True/False Positives and Negatives on the 15,000-sample
                test split
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              Object.values(CONFUSION_MATRICES) as ConfusionMatrixData[]
            ).map((opt) => {
              const active = selectedMatrix === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedMatrix(opt.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                      : 'glass-button-secondary text-[#1E1B18]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={selectedMatrix}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_LUXE }}
            className="mt-5 grid gap-5 lg:grid-cols-12 lg:items-center"
          >
          <div className="grid grid-cols-2 gap-3 lg:col-span-7">
            <div className="rounded-2xl border border-emerald-300/60 bg-[#DCFCE7]/55 p-4">
              <span className="font-mono text-[11px] font-bold text-[#166534] uppercase">
                True Negative (TN)
              </span>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                {matrix.tn.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#166534]">
                Safe comments correctly cleared
              </p>
            </div>

            <div className="rounded-2xl border border-amber-300/65 bg-[#FEF3C7]/65 p-4">
              <span className="font-mono text-[11px] font-bold text-[#92400E] uppercase">
                False Positive (FP)
              </span>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                {matrix.fp.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#92400E]">
                Harmless comments wrongly flagged
              </p>
            </div>

            <div className="rounded-2xl border border-red-300/60 bg-[#FEE2E2]/55 p-4">
              <span className="font-mono text-[11px] font-bold text-[#991B1B] uppercase">
                False Negative (FN)
              </span>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                {matrix.fn.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#991B1B]">
                Toxic comments missed by model
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-300/60 bg-[#E0E7FF]/60 p-4">
              <span className="font-mono text-[11px] font-bold text-[#4F46E5] uppercase">
                True Positive (TP)
              </span>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                {matrix.tp.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#4F46E5]">
                Toxic comments accurately caught
              </p>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 lg:col-span-5">
            <p className="font-mono text-xs font-bold text-[#4F46E5] uppercase">
              Telemetry Interpretation • {matrix.label}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">
              {matrix.interpretation}
            </p>
          </div>
        </motion.div>
        </AnimatePresence>
      </GlassCard>

      {/* 4. Multi-Seed Reproducibility Table */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-[#D6CCC2]/45 pb-4">
          <Repeat className="h-5 w-5 text-[#D97706]" />
          <div>
            <h3 className="text-base font-bold text-[#1E1B18]">
              Multi-Seed Reproducibility Benchmark
            </h3>
            <p className="text-xs text-[#57534E]">
              Macro F1 and PR-AUC across 3 random seeds (42, 101, 2026) with
              Mean ± Standard Deviation
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#D6CCC2]/50 bg-white/75">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#D6CCC2]/50 bg-[#FDFBF7]/90 text-[11px] font-bold text-[#57534E] uppercase">
                <th className="px-4 py-3">Architecture</th>
                <th className="px-3 py-3">Seed 42 (F1)</th>
                <th className="px-3 py-3">Seed 101 (F1)</th>
                <th className="px-3 py-3">Seed 2026 (F1)</th>
                <th className="px-3 py-3">Macro F1 (Mean ± SD)</th>
                <th className="px-3 py-3">PR-AUC (Mean ± SD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6CCC2]/40">
              {MULTI_SEED_BENCHMARKS.map((row) => (
                <tr key={row.architecture} className="hover:bg-white/60">
                  <td className="px-4 py-3 font-bold text-[#1E1B18]">
                    {row.architecture}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#57534E]">
                    {row.seed42F1.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#57534E]">
                    {row.seed101F1.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono text-[#57534E]">
                    {row.seed2026F1.toFixed(3)}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-[#4F46E5]">
                    {row.meanF1}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-[#D97706]">
                    {row.meanPrAuc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
