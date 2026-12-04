import { motion } from 'framer-motion';
import { ArrowRight, Brain, Cpu, Network, Sparkles } from 'lucide-react';
import { MODEL_TIERS, type ModelTier } from '../../data/researchData';
import { EASE_LUXE, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard } from '../ui/GlassCard';

function getTierIcon(accent: ModelTier['accentColor']) {
  if (accent === 'stone') return Cpu;
  if (accent === 'amber') return Network;
  return Sparkles;
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Phonetic & Leetspeak Normalization',
    detail:
      'Collapses stretched chars, dotted acronyms, and leetspeak while preserving Devanagari script.',
  },
  {
    step: '02',
    title: '3-Engine Parallel Scoring',
    detail:
      'Lexical Guard v1, Sequence Shield v2, and ContextCore v3 score context simultaneously.',
  },
  {
    step: '03',
    title: 'Confidence Zone Calibration (0.40–0.75)',
    detail:
      'High-certainty predictions resolve cleanly; ambiguous cases enter the calibrated HITL gate.',
  },
  {
    step: '04',
    title: 'Instant Auto-Action or Human Queue',
    detail:
      'Auto-clear safe comments, auto-block abuse, or escalate edge cases to human moderators.',
  },
];

export function ModelPipelineSection() {
  return (
    <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-14">
        {/* Connected 4-Node Visual Architecture Diagram */}
        <div id="how-it-works" className="scroll-mt-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REVEAL}
            transition={{ duration: 0.4, ease: EASE_LUXE }}
            className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"
          >
            <div>
              <span className="font-mono text-xs font-semibold tracking-wider text-[#D97706] uppercase">
                Connected Pipeline
              </span>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
                4-Stage Moderation &amp; Escalation Flow
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#57534E]">
              Every comment traverses a deterministic, sub-42ms governance
              pipeline designed to eliminate blind auto-censorship.
            </p>
          </motion.div>

          <div className="grid gap-4 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_REVEAL}
                transition={{
                  duration: 0.38,
                  delay: idx * 0.07,
                  ease: EASE_LUXE,
                }}
                className="relative"
              >
                <GlassCard interactive className="relative h-full p-5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-[#4F46E5]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#4F46E5]">
                      NODE {item.step}
                    </span>
                    {idx < WORKFLOW_STEPS.length - 1 && (
                      <motion.span
                        animate={{ x: [0, 4, 0] }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        className="hidden text-[#4F46E5] lg:inline-flex"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </motion.span>
                    )}
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#1E1B18] sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                    {item.detail}
                  </p>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Multi-Layered Defense Architecture */}
        <div id="model-architecture" className="scroll-mt-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REVEAL}
            transition={{ duration: 0.4, ease: EASE_LUXE }}
            className="mx-auto mb-10 max-w-2xl text-center"
          >
            <div className="glass-pill mb-3 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
              <Brain className="h-3.5 w-3.5" />
              <span>Detection Engines</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
              Multi-Layered Defense Architecture
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
              Fast lexical filtering, deep sequence analysis, and contextual
              transformer inference work together in a sub-42ms production
              pipeline.
            </p>
          </motion.div>

          <div className="grid gap-6 lg:grid-cols-3">
            {MODEL_TIERS.map((model, idx) => {
              const Icon = getTierIcon(model.accentColor);
              const isIndigo = model.accentColor === 'indigo';
              const isAmber = model.accentColor === 'amber';

              return (
                <motion.div
                  key={model.tier}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT_REVEAL}
                  transition={{
                    duration: 0.4,
                    delay: idx * 0.08,
                    ease: EASE_LUXE,
                  }}
                >
                  <GlassCard
                    interactive
                    variant={isIndigo ? 'elevated' : 'primary'}
                    className={`flex h-full flex-col justify-between p-6 ${
                      isIndigo ? 'ring-1 ring-[#4F46E5]/25' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold tracking-wider text-[#57534E] uppercase">
                          {model.tier}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="glass-pill rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#4F46E5]">
                            {model.macroF1}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              isIndigo
                                ? 'bg-[#4F46E5]/12 text-[#4F46E5]'
                                : isAmber
                                  ? 'bg-[#FEF3C7]/90 text-[#92400E]'
                                  : 'bg-[#E7E0D6]/70 text-[#57534E]'
                            }`}
                          >
                            {model.badgeText}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-start gap-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isIndigo
                              ? 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25'
                              : isAmber
                                ? 'bg-[#D97706]/15 text-[#D97706]'
                                : 'bg-[#1E1B18]/8 text-[#1E1B18]'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="text-lg font-bold text-[#1E1B18]">
                            {model.title}
                          </h3>
                          <p className="mt-0.5 font-mono text-xs font-medium text-[#4F46E5]">
                            {model.subtitle}
                          </p>
                        </div>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-[#57534E]">
                        {model.details}
                      </p>
                    </div>

                    <ul className="mt-5 space-y-2 border-t border-[#D6CCC2]/45 pt-4">
                      {model.highlights.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-[#57534E]"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F46E5]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
