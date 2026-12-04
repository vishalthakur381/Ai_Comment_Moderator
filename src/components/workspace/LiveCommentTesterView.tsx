import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Eye,
  Layers,
  Network,
  Play,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  useModeration,
  type CommentStatus,
} from '../../context/ModerationContext';
import { predictWithFallback } from '../../services/mlApiClient';
import { EASE_LUXE, SPRING_METER } from '../../utils/motion';
import {
  MAX_SINGLE_COMMENT_LENGTH,
  sanitizeCommentInput,
} from '../../utils/security';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';
import {
  BATCH_EVALUATION_SAMPLES,
  LIVE_TEST_PRESETS,
  runModerationEngine,
  type AnalysisMode,
  type FullModerationAnalysis,
  type ModelKey,
} from '../../utils/moderationEngine';
import type { WorkspaceTabId } from './types';

interface LiveCommentTesterViewProps {
  onNavigateTab: (tab: WorkspaceTabId) => void;
}

const MODE_OPTIONS: { id: AnalysisMode; label: string }[] = [
  { id: 'compare_all', label: 'Compare All 3 Models Side-by-Side' },
  { id: 'tfidf', label: 'TF-IDF + SVM' },
  { id: 'lstm', label: 'Custom LSTM/CNN' },
  { id: 'distilbert', label: 'Fine-Tuned DistilBERT' },
];

export function LiveCommentTesterView({
  onNavigateTab,
}: LiveCommentTesterViewProps) {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const {
    lowThreshold,
    highThreshold,
    addAnalyzedItem,
    backendConnected,
  } = useModeration();

  const [inputText, setInputText] = useState<string>(LIVE_TEST_PRESETS[3].text);
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>('compare_all');
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [apiAnalysis, setApiAnalysis] = useState<FullModerationAnalysis | null>(
    null
  );
  const [loggedConfirmation, setLoggedConfirmation] = useState<{
    status: CommentStatus;
    message: string;
  } | null>(null);
  const [batchResults, setBatchResults] = useState<
    { label: string; analysis: FullModerationAnalysis }[] | null
  >(null);

  const browserAnalysis = useMemo(
    () =>
      runModerationEngine(
        inputText,
        lowThreshold,
        highThreshold,
        analysisMode
      ),
    [inputText, lowThreshold, highThreshold, analysisMode]
  );

  useEffect(() => {
    if (!backendConnected || !inputText.trim()) {
      setApiAnalysis(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void predictWithFallback({
        text: inputText,
        lowerBound: lowThreshold,
        upperBound: highThreshold,
        selectedMode: analysisMode,
        preferBackend: true,
      }).then((res) => {
        if (!cancelled) {
          setApiAnalysis(res.source === 'python_api' ? res.analysis : null);
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [backendConnected, inputText, lowThreshold, highThreshold, analysisMode]);

  const analysis = backendConnected && apiAnalysis ? apiAnalysis : browserAnalysis;

  const primaryModel = analysis.models[analysis.primaryModelKey];
  const hasText = inputText.trim().length > 0;

  const renderStatusBadge = (status: CommentStatus, labelOverride?: string) => {
    if (status === 'safe') {
      return (
        <StatusBadge variant="safe">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{labelOverride ?? 'Safe / Non-Toxic'}</span>
        </StatusBadge>
      );
    }
    if (status === 'pending') {
      return (
        <StatusBadge variant="review">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>{labelOverride ?? 'Human Review'}</span>
        </StatusBadge>
      );
    }
    return (
      <StatusBadge variant="toxic">
        <ShieldAlert className="h-3.5 w-3.5" />
        <span>{labelOverride ?? 'Toxic'}</span>
      </StatusBadge>
    );
  };

  const handleAnalyzeAndLog = () => {
    if (!hasText) return;
    const safeText = sanitizeCommentInput(inputText.trim(), MAX_SINGLE_COMMENT_LENGTH);
    if (!safeText) return;

    addAnalyzedItem({
      text: safeText,
      modelUsed: primaryModel.modelName,
      confidence: primaryModel.confidence,
      status: analysis.routedStatus,
      language: analysis.detectedLanguage,
      flagReason: analysis.flagReason,
      ...(analysis.routedStatus !== 'pending'
        ? {
            reviewedBy:
              analysis.routedStatus === 'safe'
                ? `Auto-Cleared (< ${lowThreshold.toFixed(2)})`
                : `Auto-Blocked (> ${highThreshold.toFixed(2)})`,
            reviewedAt: 'Just now',
          }
        : {}),
    });

    const msg =
      analysis.routedStatus === 'pending'
        ? 'Comment routed to the Human-in-the-Loop Review Queue.'
        : analysis.routedStatus === 'safe'
          ? 'Comment logged as Auto-Approved (Safe) in KPI history.'
          : 'Comment logged as Auto-Flagged (Toxic) in KPI history.';

    setLoggedConfirmation({
      status: analysis.routedStatus,
      message: msg,
    });
    showToast({
      title: analysis.automatedAction,
      description: msg,
      variant: analysis.routedStatus === 'pending' ? 'review' : analysis.routedStatus,
    });
  };

  const handleManualEscalate = () => {
    if (!hasText) return;
    const safeText = sanitizeCommentInput(inputText.trim(), MAX_SINGLE_COMMENT_LENGTH);
    if (!safeText) return;

    addAnalyzedItem({
      text: safeText,
      modelUsed: primaryModel.modelName,
      confidence: primaryModel.confidence,
      status: 'pending',
      language: analysis.detectedLanguage,
      flagReason: `Manually escalated by ${currentUser?.name ?? 'Moderator'} for secondary review`,
    });

    const msg = 'Manually escalated to the Human-in-the-Loop Review Queue.';
    setLoggedConfirmation({
      status: 'pending',
      message: msg,
    });
    showToast({
      title: 'Escalated to Human Review',
      description: msg,
      variant: 'review',
    });
  };

  const handleRunBatch = () => {
    const results = BATCH_EVALUATION_SAMPLES.map((sample) => ({
      label: sample.label,
      analysis: runModerationEngine(
        sample.text,
        lowThreshold,
        highThreshold,
        'compare_all'
      ),
    }));
    setBatchResults(results);
  };

  const visibleModelKeys: ModelKey[] =
    analysisMode === 'compare_all'
      ? ['tfidf', 'lstm', 'distilbert']
      : [analysisMode];

  return (
    <div className="space-y-6">
      {/* 1. Input & Model Controls */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5]/12 text-[#4F46E5]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#1E1B18]">
                Real-Time Inference Playground &amp; Policy Inspector
              </h2>
              <p className="text-xs text-[#57534E]">
                Inspect Lexical Guard v1, Sequence Shield v2, and ContextCore
                Transformer v3 with sub-50ms telemetry
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                backendConnected ? 'badge-safe' : 'badge-review'
              }`}
            >
              <Cpu className="h-3 w-3" />
              <span>
                {backendConnected
                  ? 'Python ML API Connected'
                  : 'Standalone Browser Engine'}
              </span>
            </span>

            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#92400E]">
              <span>
                Human Review Zone: {lowThreshold.toFixed(2)} –{' '}
                {highThreshold.toFixed(2)}
              </span>
            </span>
          </div>
        </div>

        {/* Quick-Fill Academic Test Chips */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold tracking-wide text-[#57534E] uppercase">
            Quick-Fill Policy Scenarios
          </p>
          <div className="flex flex-wrap gap-2">
            {LIVE_TEST_PRESETS.map((preset) => {
              const active =
                inputText.trim().toLowerCase() === preset.text.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setInputText(preset.text);
                    setLoggedConfirmation(null);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                      : 'glass-button-secondary text-[#1E1B18]'
                  }`}
                >
                  {preset.chipLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Textarea with Character Counter */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="live-tester-input"
              className="text-xs font-semibold text-[#1E1B18]"
            >
              Comment Input
            </label>
            <span className="font-mono text-[11px] text-[#57534E]">
              {inputText.length}/{MAX_SINGLE_COMMENT_LENGTH} chars •{' '}
              {analysis.tokens.length} tokens • Ctrl/Cmd+Enter to log
            </span>
          </div>
          <textarea
            id="live-tester-input"
            rows={3}
            maxLength={MAX_SINGLE_COMMENT_LENGTH}
            value={inputText}
            onChange={(e) => {
              setInputText(
                sanitizeCommentInput(e.target.value, MAX_SINGLE_COMMENT_LENGTH)
              );
              setLoggedConfirmation(null);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleAnalyzeAndLog();
              }
            }}
            placeholder="Enter a comment to evaluate across all 3 moderation tiers..."
            className="w-full resize-none rounded-xl border border-[#D6CCC2]/65 bg-white/80 p-3.5 text-sm leading-relaxed text-[#1E1B18] placeholder-[#57534E]/60 shadow-inner transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Segmented Model Selector + Analyze & Log CTA */}
        <div className="mt-4 flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
          <div
            role="group"
            aria-label="Model Mode Selector"
            className="glass-card inline-flex flex-wrap gap-1 rounded-xl p-1"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = analysisMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnalysisMode(opt.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                      : 'text-[#57534E] hover:text-[#1E1B18]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!hasText}
            onClick={handleAnalyzeAndLog}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Analyze &amp; Log to Queue</span>
          </button>
        </div>

        {/* Queue Confirmation Toast */}
        {loggedConfirmation && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D6CCC2]/60 bg-[#FDFBF7]/90 px-4 py-3">
            <div className="flex items-center gap-2.5">
              {renderStatusBadge(loggedConfirmation.status)}
              <span className="text-xs font-medium text-[#1E1B18]">
                {loggedConfirmation.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('dashboard')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4F46E5]/10 px-3 py-1.5 text-xs font-bold text-[#4F46E5] hover:bg-[#4F46E5]/15"
            >
              <span>View in Review Queue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </GlassCard>

      {/* 2. Primary Prediction & HITL Decision Card */}
      {hasText && (
        <div className="grid gap-5 lg:grid-cols-12">
          <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D6CCC2]/45 pb-4">
              <div>
                <span className="font-mono text-[11px] font-semibold text-[#57534E] uppercase">
                  Primary Verdict • {primaryModel.shortLabel}
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  {renderStatusBadge(
                    analysis.routedStatus,
                    analysis.automatedAction
                  )}
                  <span className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5]">
                    {analysis.detectedLanguage === 'Devanagari Hindi'
                      ? 'Hindi'
                      : analysis.detectedLanguage}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleManualEscalate}
                className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#92400E]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Manual Escalate to Human Review</span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3.5">
                <p className="text-xs font-semibold text-[#57534E]">
                  Toxicity Probability
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1E1B18]">
                  {(primaryModel.toxicityProb * 100).toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3.5">
                <p className="text-xs font-semibold text-[#57534E]">
                  Calibrated Confidence
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#4F46E5]">
                  {(primaryModel.confidence * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#57534E]">
              <strong className="text-[#1E1B18]">Routing Rationale:</strong>{' '}
              {analysis.flagReason}
            </p>
          </GlassCard>

          {/* Sub-label Toxicity Category Breakdown */}
          <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-5">
            <h3 className="text-sm font-bold text-[#1E1B18]">
              Toxicity Sub-Label Breakdown
            </h3>
            <p className="text-xs text-[#57534E]">
              Multi-label attribute probabilities
            </p>

            <div className="mt-4 space-y-3">
              {analysis.subLabels.map((item) => {
                const pct = Math.round(item.score * 100);
                return (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[#1E1B18]">
                        {item.label}
                      </span>
                      <span className="font-mono font-semibold text-[#57534E]">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={SPRING_METER}
                        className={`h-full rounded-full ${
                          pct >= 65
                            ? 'bg-red-600'
                            : pct >= 35
                              ? 'bg-[#D97706]'
                              : 'bg-emerald-600'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      )}

      {/* 3. Side-by-Side Three-Model Comparison Cards */}
      {hasText && (
        <section aria-label="Three-Model Comparison">
          <div className="mb-3 flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#4F46E5]" />
            <h3 className="text-sm font-bold text-[#1E1B18] sm:text-base">
              {analysisMode === 'compare_all'
                ? 'Side-by-Side Three-Model Comparison'
                : 'Focused Model Output'}
            </h3>
          </div>

          <div
            className={`grid gap-4 ${
              visibleModelKeys.length === 3 ? 'lg:grid-cols-3' : 'max-w-xl'
            }`}
          >
            {visibleModelKeys.map((key, idx) => {
              const model = analysis.models[key];
              const Icon =
                key === 'tfidf' ? Cpu : key === 'lstm' ? Network : Sparkles;
              const pct = (model.toxicityProb * 100).toFixed(1);

              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: idx * 0.07,
                    ease: EASE_LUXE,
                  }}
                >
                <GlassCard
                  interactive
                  variant={key === 'distilbert' ? 'elevated' : 'primary'}
                  className={`flex h-full flex-col justify-between p-5 ${
                    key === 'distilbert' ? 'ring-1 ring-[#4F46E5]/25' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#57534E] uppercase">
                        {model.tierLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#57534E] ring-1 ring-[#D6CCC2]/50">
                        <Clock className="h-3 w-3" />~{model.latencyMs}ms
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          key === 'distilbert'
                            ? 'bg-[#4F46E5] text-white'
                            : key === 'lstm'
                              ? 'bg-[#D97706]/15 text-[#D97706]'
                              : 'bg-[#1E1B18]/8 text-[#1E1B18]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-[#1E1B18]">
                          {model.shortLabel}
                        </h4>
                        <p className="text-[11px] text-[#57534E]">
                          {model.architectureNote}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      {renderStatusBadge(model.status)}
                      <span className="font-mono text-sm font-bold text-[#1E1B18]">
                        {pct}% toxic
                      </span>
                    </div>

                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={SPRING_METER}
                        className={`h-full rounded-full ${
                          model.status === 'safe'
                            ? 'bg-emerald-600'
                            : model.status === 'pending'
                              ? 'bg-[#D97706]'
                              : 'bg-red-600'
                        }`}
                      />
                    </div>
                  </div>

                  <p className="mt-4 border-t border-[#D6CCC2]/45 pt-3 text-xs leading-relaxed text-[#57534E]">
                    {model.signalSummary}
                  </p>
                </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. NLP Preprocessing & Token Inspector */}
      {hasText && (
        <GlassCard className="p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setInspectorOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2.5">
              <Terminal className="h-4 w-4 text-[#4F46E5]" />
              <div>
                <h3 className="text-sm font-bold text-[#1E1B18]">
                  NLP Preprocessing &amp; Token Attribution Inspector
                </h3>
                <p className="text-xs text-[#57534E]">
                  Raw Input → Lowercasing &amp; Cleaning → Train-Only Tokenizer
                  (No Test Leakage)
                </p>
              </div>
            </div>
            {inspectorOpen ? (
              <ChevronUp className="h-4 w-4 text-[#57534E]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#57534E]" />
            )}
          </button>

          {inspectorOpen && (
            <div className="mt-4 space-y-4 border-t border-[#D6CCC2]/45 pt-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3">
                  <p className="font-mono text-[10px] font-bold text-[#57534E] uppercase">
                    1. Normalized &amp; Cleaned Text
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#1E1B18]">
                    {analysis.cleanedText}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3">
                  <p className="font-mono text-[10px] font-bold text-[#57534E] uppercase">
                    2. Tokenizer Legend
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                    <span className="badge-toxic rounded-full px-2 py-0.5 font-semibold">
                      Toxic Trigger
                    </span>
                    <span className="badge-review rounded-full px-2 py-0.5 font-semibold">
                      Sensitive / Identity Term
                    </span>
                    <span className="badge-safe rounded-full px-2 py-0.5 font-semibold">
                      Mitigating / Constructive
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2 font-mono text-[10px] font-bold text-[#57534E] uppercase">
                  3. Highlighted Token Influence Pills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.tokenAttributions.map((item, idx) => {
                    const pillStyle =
                      item.influence === 'toxic'
                        ? 'badge-toxic font-bold'
                        : item.influence === 'sensitive'
                          ? 'badge-review font-bold'
                          : item.influence === 'mitigating'
                            ? 'badge-safe font-semibold'
                            : 'bg-white/75 text-[#57534E] border border-[#D6CCC2]/50';
                    return (
                      <motion.span
                        key={`${item.token}-${idx}`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: 0.18,
                          delay: Math.min(idx * 0.015, 0.25),
                          ease: EASE_LUXE,
                        }}
                        className={`rounded-lg px-2.5 py-1 font-mono text-xs ${pillStyle}`}
                      >
                        {item.token}
                      </motion.span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </GlassCard>
      )}

      {/* 5. Batch Quick-Test Section */}
      <GlassCard variant="elevated" className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-bold text-[#1E1B18] sm:text-base">
              Batch Sample Evaluation
            </h3>
            <p className="text-xs text-[#57534E]">
              Run 4 predefined edge-case comments at once to inspect routing
              across Safe, Human Review, and Toxic
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunBatch}
            className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 self-start rounded-xl px-4 py-2 text-xs font-bold text-[#4F46E5] sm:self-auto"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Batch Sample Evaluation</span>
          </button>
        </div>

        {batchResults && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#D6CCC2]/50 bg-white/70">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#D6CCC2]/50 bg-[#FDFBF7]/90 text-[11px] font-bold text-[#57534E] uppercase">
                  <th className="px-4 py-3">Case</th>
                  <th className="px-4 py-3">Sample Comment</th>
                  <th className="px-4 py-3">TF-IDF</th>
                  <th className="px-4 py-3">DistilBERT</th>
                  <th className="px-4 py-3">Routed Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CCC2]/40">
                {batchResults.map((row) => {
                  const tfidf = row.analysis.models.tfidf;
                  const bert = row.analysis.models.distilbert;
                  return (
                    <tr key={row.label} className="hover:bg-white/60">
                      <td className="px-4 py-3 font-semibold text-[#1E1B18]">
                        {row.label}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-[#57534E]">
                        &ldquo;{row.analysis.rawInput}&rdquo;
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#1E1B18]">
                        {(tfidf.toxicityProb * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#4F46E5]">
                        {(bert.toxicityProb * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3">
                        {renderStatusBadge(row.analysis.routedStatus)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
