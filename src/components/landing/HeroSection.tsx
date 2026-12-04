import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Globe2,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigation } from '../../context/NavigationContext';
import {
  PROJECT_INFO,
  SANDBOX_PRESETS,
  simulateModerationPreview,
} from '../../data/researchData';
import { EASE_LUXE, SPRING_METER, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard, StatusBadge } from '../ui/GlassCard';

const TELEMETRY_ITEMS = [
  {
    label: '<42ms P95 Inference Latency',
    sub: 'Sub-50ms edge & transformer cascade',
    icon: Activity,
  },
  {
    label: '99.95% Uptime SLA',
    sub: 'Multi-region failover & browser fallback',
    icon: ShieldCheck,
  },
  {
    label: '3-Script Native Support (EN • Hinglish • HI)',
    sub: 'Phonetic, leetspeak & Devanagari ready',
    icon: Globe2,
  },
  {
    label: 'SOC2 & GDPR Ready Architecture',
    sub: 'Zero-data-retention & Row-Level Security',
    icon: Lock,
  },
];

export function HeroSection() {
  const { navigate } = useNavigation();
  const [commentText, setCommentText] = useState<string>(SANDBOX_PRESETS[2].text);

  const prediction = useMemo(
    () => simulateModerationPreview(commentText),
    [commentText]
  );

  const hasText = commentText.trim().length > 0;

  return (
    <section id="top" className="px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Staggered 80ms entrance */}
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0, ease: EASE_LUXE }}
              className="glass-pill mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5]"
            >
              <ShieldCheck className="h-4 w-4 text-[#D97706]" />
              <span>{PROJECT_INFO.releaseBadge}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.08, ease: EASE_LUXE }}
              className="text-3xl leading-[1.14] font-extrabold tracking-tight text-[#1E1B18] sm:text-4xl lg:text-[2.75rem]"
            >
              Protect Your Community at Scale Without{' '}
              <span className="text-[#4F46E5]">Silencing Real Voices.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.16, ease: EASE_LUXE }}
              className="mt-5 max-w-xl text-base leading-relaxed text-[#57534E] sm:text-lg"
            >
              Legacy keyword filters miss obfuscated Hinglish and English abuse
              while unfairly flagging healthy identity discussions. Combine
              sub-42ms multi-tier toxicity detection, automated human-in-the-loop
              escalation, and bias auditing in one Trust &amp; Safety console.
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.24, ease: EASE_LUXE }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] hover:shadow-lg hover:shadow-indigo-500/30"
              >
                <span>Launch Safety Console</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#model-architecture"
                className="glass-button-secondary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-[#1E1B18]"
              >
                <Layers className="h-4 w-4 text-[#4F46E5]" />
                <span>Explore Detection Engines</span>
              </a>
            </motion.div>

            {/* Platform Verticals */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.32, ease: EASE_LUXE }}
              className="mt-7 flex flex-wrap items-center gap-2"
            >
              {PROJECT_INFO.platformVerticals.map((vertical) => (
                <span
                  key={vertical}
                  className="glass-pill rounded-full px-3 py-1 text-[11px] font-semibold text-[#57534E]"
                >
                  {vertical}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Right Column: Interactive Quick Try Sandbox */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.14, ease: EASE_LUXE }}
            className="lg:col-span-6"
          >
            <GlassCard variant="elevated" className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5]/10 text-[#4F46E5]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#1E1B18]">
                      Live Multilingual Sandbox
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      ContextCore Transformer v3 + HITL Confidence Gate
                    </p>
                  </div>
                </div>

                <span className="badge-safe rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold">
                  &lt;42ms P95
                </span>
              </div>

              {/* 4 Preset Sample Chips */}
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold tracking-wide text-[#57534E] uppercase">
                  Try a live scenario (EN • Hinglish)
                </p>
                <div className="flex flex-wrap gap-2">
                  {SANDBOX_PRESETS.map((preset) => {
                    const isActive =
                      commentText.trim().toLowerCase() ===
                      preset.text.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setCommentText(preset.text)}
                        className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                          isActive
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

              {/* Comment Input */}
              <div className="mt-4">
                <label htmlFor="sandbox-comment-input" className="sr-only">
                  Enter a comment to preview moderation
                </label>
                <textarea
                  id="sandbox-comment-input"
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Type any English or Hinglish comment to preview toxicity classification..."
                  className="w-full resize-none rounded-xl border border-[#D6CCC2]/65 bg-white/75 p-3.5 text-sm leading-relaxed text-[#1E1B18] placeholder-[#57534E]/60 shadow-inner transition-colors focus:border-[#4F46E5] focus:bg-white/90 focus:outline-none"
                />
              </div>

              {/* Output Panel with AnimatePresence */}
              <motion.div
                layout
                className="mt-4 rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/80 p-4"
              >
                <AnimatePresence mode="wait">
                  {hasText ? (
                    <motion.div
                      key={`${prediction.category}-${prediction.predictedLabel}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_LUXE }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-[#57534E]">
                            Policy Verdict:
                          </span>
                          <StatusBadge variant={prediction.category}>
                            {prediction.category === 'safe' && (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {prediction.category === 'review' && (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            )}
                            {prediction.category === 'toxic' && (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            )}
                            {prediction.predictedLabel}
                          </StatusBadge>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#57534E]">
                            Confidence:
                          </span>
                          <span className="rounded-lg bg-white/85 px-2.5 py-1 font-mono text-xs font-semibold text-[#1E1B18] ring-1 ring-[#D6CCC2]/50">
                            {prediction.confidence.toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${prediction.confidence}%` }}
                          transition={SPRING_METER}
                          className={`h-full rounded-full ${
                            prediction.category === 'safe'
                              ? 'bg-emerald-600'
                              : prediction.category === 'review'
                                ? 'bg-[#D97706]'
                                : 'bg-red-600'
                          }`}
                        />
                      </div>

                      <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs leading-relaxed text-[#57534E]">
                          {prediction.rationale}
                        </p>

                        <div
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold ${
                            prediction.humanReviewFlag
                              ? 'bg-[#FEF3C7]/90 text-[#92400E] ring-1 ring-[#D97706]/30'
                              : 'bg-white/80 text-[#57534E] ring-1 ring-[#D6CCC2]/50'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>
                            Escalate to HITL:{' '}
                            {prediction.humanReviewFlag ? 'YES' : 'NO'}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 border-t border-[#D6CCC2]/40 pt-2 font-mono text-[11px] text-[#57534E]">
                        {prediction.tier3Note}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.p
                      key="empty-sandbox"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="py-3 text-center text-xs text-[#57534E]"
                    >
                      Select a scenario above or type a comment to preview
                      real-time policy routing.
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            </GlassCard>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Enterprise Telemetry Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REVEAL}
          transition={{ duration: 0.4, ease: EASE_LUXE }}
          className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {TELEMETRY_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.label} interactive className="p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5]/10 text-[#4F46E5]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#1E1B18]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#57534E]">
                      {item.sub}
                    </p>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
