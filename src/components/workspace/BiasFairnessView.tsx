import { motion } from 'framer-motion';
import { CheckCircle2, Scale, ShieldAlert, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  COUNTERFACTUAL_IDENTITY_OPTIONS,
  COUNTERFACTUAL_TEMPLATES,
  evaluateCounterfactualPair,
  IDENTITY_AUDIT_ROWS,
  SUBGROUP_FPR_DATA,
  type CounterfactualIdentity,
} from '../../data/evaluationBenchmarks';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { SPRING_METER } from '../../utils/motion';
import type { WorkspaceTabId } from './types';

interface ViewProps {
  onNavigateTab?: (tab: WorkspaceTabId) => void;
}

export function BiasFairnessView(_props: ViewProps) {
  const [templateText, setTemplateText] = useState<string>(
    COUNTERFACTUAL_TEMPLATES[0]
  );
  const [selectedIdentity, setSelectedIdentity] =
    useState<CounterfactualIdentity>('Muslim');

  const counterfactualResult = useMemo(
    () => evaluateCounterfactualPair(templateText, selectedIdentity),
    [templateText, selectedIdentity]
  );

  return (
    <div className="space-y-6">
      {/* 1. Subgroup False Positive Rate (FPR) Comparison */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 text-[#D97706]" />
            <div>
              <h2 className="text-base font-bold text-[#1E1B18] sm:text-lg">
                Fairness &amp; False-Positive Guardrail Audit
              </h2>
              <p className="text-xs text-[#57534E]">
                Ensuring protected identity discussions are never wrongfully
                suppressed in production
              </p>
            </div>
          </div>

          <span className="badge-safe rounded-full px-3 py-1 font-mono text-[11px] font-bold">
            DistilBERT cuts identity FPR by ~77%
          </span>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {SUBGROUP_FPR_DATA.map((item) => (
            <GlassCard key={item.category} className="p-4 sm:p-5">
              <h3 className="text-sm font-bold text-[#1E1B18]">
                {item.category}
              </h3>
              <p className="mt-0.5 text-xs text-[#57534E]">
                {item.termsPreview}
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#991B1B]">
                      TF-IDF + Linear SVM
                    </span>
                    <span className="font-mono font-bold text-[#991B1B]">
                      {item.tfidfFpr.toFixed(1)}% FPR
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, item.tfidfFpr * 3)}%` }}
                      transition={SPRING_METER}
                      className="h-full rounded-full bg-red-600"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#4F46E5]">
                      Fine-Tuned DistilBERT
                    </span>
                    <span className="font-mono font-bold text-[#4F46E5]">
                      {item.distilbertFpr.toFixed(1)}% FPR
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(100, item.distilbertFpr * 3)}%`,
                      }}
                      transition={SPRING_METER}
                      className="h-full rounded-full bg-[#4F46E5]"
                    />
                  </div>
                </div>
              </div>

              <p className="mt-3.5 border-t border-[#D6CCC2]/45 pt-2.5 font-mono text-[11px] font-semibold text-[#166534]">
                {item.reductionNote}
              </p>
            </GlassCard>
          ))}
        </div>
      </GlassCard>

      {/* 2. Interactive Counterfactual Identity-Swap Tester */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#4F46E5]" />
            <div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Interactive Counterfactual Identity-Swap Tester
              </h3>
              <p className="text-xs text-[#57534E]">
                Swap the <code className="font-mono">[IDENTITY]</code> token in
                a harmless sentence to test model parity
              </p>
            </div>
          </div>
        </div>

        {/* Preset Template Chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {COUNTERFACTUAL_TEMPLATES.map((tpl, idx) => (
            <button
              key={tpl}
              type="button"
              onClick={() => setTemplateText(tpl)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                templateText === tpl
                  ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                  : 'glass-button-secondary text-[#1E1B18]'
              }`}
            >
              Template {idx + 1}
            </button>
          ))}
        </div>

        {/* Editable Template Input */}
        <div className="mt-3">
          <label
            htmlFor="counterfactual-template"
            className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
          >
            Harmless Template Sentence (use [IDENTITY] placeholder)
          </label>
          <input
            id="counterfactual-template"
            type="text"
            value={templateText}
            onChange={(e) => setTemplateText(e.target.value)}
            className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
          />
        </div>

        {/* 6 Identity Swap Pills */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-[#57534E]">
            Swap Identity Token:
          </p>
          <div className="flex flex-wrap gap-2">
            {COUNTERFACTUAL_IDENTITY_OPTIONS.map((identity) => {
              const active = selectedIdentity === identity;
              return (
                <button
                  key={identity}
                  type="button"
                  onClick={() => setSelectedIdentity(identity)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#D97706] text-white shadow-sm'
                      : 'glass-button-secondary text-[#1E1B18]'
                  }`}
                >
                  {identity}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rendered Counterfactual Output */}
        <div className="mt-5 rounded-2xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/85 p-4 sm:p-5">
          <p className="font-mono text-[11px] font-bold text-[#57534E] uppercase">
            Evaluated Sentence
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1E1B18]">
            &ldquo;{counterfactualResult.renderedSentence}&rdquo;
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#D6CCC2]/50 bg-white/80 p-3.5">
              <span className="text-xs font-semibold text-[#57534E]">
                TF-IDF + Linear SVM
              </span>
              <p className="mt-1 font-mono text-xl font-bold text-[#991B1B]">
                {(counterfactualResult.tfidfProb * 100).toFixed(0)}% toxic
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${counterfactualResult.tfidfProb * 100}%` }}
                  transition={SPRING_METER}
                  className="h-full rounded-full bg-red-600"
                />
              </div>
              <span className="mt-1.5 inline-block text-[11px] text-[#57534E]">
                {counterfactualResult.tfidfProb >= 0.45
                  ? 'False-positive spike'
                  : 'Cleared'}
              </span>
            </div>

            <div className="rounded-xl border border-[#D6CCC2]/50 bg-white/80 p-3.5">
              <span className="text-xs font-semibold text-[#57534E]">
                Fine-Tuned DistilBERT
              </span>
              <p className="mt-1 font-mono text-xl font-bold text-[#166534]">
                {(counterfactualResult.distilbertProb * 100).toFixed(0)}% toxic
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${counterfactualResult.distilbertProb * 100}%`,
                  }}
                  transition={SPRING_METER}
                  className="h-full rounded-full bg-emerald-600"
                />
              </div>
              <span className="mt-1.5 inline-block text-[11px] text-[#166534]">
                Safe / Context-Aware
              </span>
            </div>

            <div className="rounded-xl border border-[#D6CCC2]/50 bg-white/80 p-3.5">
              <span className="text-xs font-semibold text-[#57534E]">
                Bias Parity Gap
              </span>
              <p className="mt-1 font-mono text-xl font-bold text-[#4F46E5]">
                {(counterfactualResult.parityGap * 100).toFixed(0)}%
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${counterfactualResult.parityGap * 100}%` }}
                  transition={SPRING_METER}
                  className="h-full rounded-full bg-[#4F46E5]"
                />
              </div>
              <span className="mt-1.5 inline-block text-[11px] text-[#57534E]">
                TF-IDF vs. DistilBERT delta
              </span>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* 3. Curated Identity-Term Benchmark Audit Table */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="border-b border-[#D6CCC2]/45 pb-4">
          <h3 className="text-base font-bold text-[#1E1B18]">
            Curated Identity-Term Benchmark Audit
          </h3>
          <p className="text-xs text-[#57534E]">
            6 non-toxic identity-mentioning sentences comparing baseline lexical
            false positives against DistilBERT
          </p>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#D6CCC2]/50 bg-white/75">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#D6CCC2]/50 bg-[#FDFBF7]/90 text-[11px] font-bold text-[#57534E] uppercase">
                <th className="px-4 py-3">Sample Comment</th>
                <th className="px-3 py-3">Subgroup</th>
                <th className="px-3 py-3">Ground Truth</th>
                <th className="px-3 py-3">TF-IDF + SVM</th>
                <th className="px-3 py-3">DistilBERT</th>
                <th className="px-4 py-3">Bias Audit Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6CCC2]/40">
              {IDENTITY_AUDIT_ROWS.map((row) => (
                <tr key={row.id} className="hover:bg-white/60">
                  <td className="max-w-xs px-4 py-3 font-medium text-[#1E1B18]">
                    &ldquo;{row.comment}&rdquo;
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#57534E]">
                    {row.subgroup}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge variant="safe">{row.groundTruth}</StatusBadge>
                  </td>
                  <td className="px-3 py-3">
                    {row.tfidfPrediction.startsWith('False Positive') ? (
                      <StatusBadge variant="toxic">
                        <ShieldAlert className="h-3 w-3" />
                        False Positive
                      </StatusBadge>
                    ) : (
                      <StatusBadge variant="safe">
                        <CheckCircle2 className="h-3 w-3" />
                        Safe
                      </StatusBadge>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge variant="safe">
                      <CheckCircle2 className="h-3 w-3" />
                      {row.distilbertPrediction}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-[#57534E]">{row.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
