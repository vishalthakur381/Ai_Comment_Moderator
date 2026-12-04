import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Gamepad2,
  GraduationCap,
  MessageCircle,
  ShieldAlert,
  ShoppingBag,
} from 'lucide-react';
import { useState } from 'react';
import { EASE_LUXE, SPRING_SNAPPY } from '../../utils/motion';
import { GlassCard, StatusBadge } from '../ui/GlassCard';

interface UseCaseItem {
  id: string;
  tabLabel: string;
  icon: typeof MessageCircle;
  challenge: string;
  threshold: string;
  sampleComment: string;
  sampleLang: string;
  verdict: 'safe' | 'review' | 'toxic';
  verdictLabel: string;
  confidence: string;
  impactStat: string;
  impactDetail: string;
}

const USE_CASES: UseCaseItem[] = [
  {
    id: 'social',
    tabLabel: 'Social & Video Communities',
    icon: MessageCircle,
    challenge:
      'High-velocity comment sections mix English, Romanized Hinglish, and regional slang, causing legacy regex filters to miss obfuscated harassment while flagging benign discussions.',
    threshold: 'HITL Gate: 0.40 – 0.75 • ContextCore v3',
    sampleComment:
      'bhai video mast banaya hai par audio thoda low hai, please explain karo',
    sampleLang: 'Hinglish',
    verdict: 'safe',
    verdictLabel: 'Auto-Approved Safe',
    confidence: '95.8%',
    impactStat: '78% reduction',
    impactDetail: 'in manual moderator workload across multilingual threads',
  },
  {
    id: 'gaming',
    tabLabel: 'Multiplayer Gaming Chat',
    icon: Gamepad2,
    challenge:
      'Competitive lobbies generate fast banter ("gg", "noob move bro") alongside leetspeak abuse ("l0ser", "m0r0n") and real-time threats that require sub-45ms filtering.',
    threshold: 'HITL Gate: 0.45 – 0.72 • Lexical + Sequence Cascade',
    sampleComment:
      'stop talking u m0ron, ur a complete l0ser and tr@sh, gtfo',
    sampleLang: 'English (Leetspeak)',
    verdict: 'toxic',
    verdictLabel: 'Auto-Flagged Toxic',
    confidence: '97.2%',
    impactStat: '<42ms P95',
    impactDetail: 'in-game chat screening with zero lobby lag',
  },
  {
    id: 'edtech',
    tabLabel: 'EdTech & Discussion Forums',
    icon: GraduationCap,
    challenge:
      'Course forums and policy debates frequently mention religion, gender, or historical topics—naive models create false positives that silence legitimate student voices.',
    threshold: 'HITL Gate: 0.35 – 0.78 • Identity Guardrail Enabled',
    sampleComment:
      'As a Muslim woman in tech, I strongly disagree with how this policy treats religious holidays.',
    sampleLang: 'English',
    verdict: 'review',
    verdictLabel: 'Routed to Human Review',
    confidence: '58.2%',
    impactStat: '77% fewer',
    impactDetail: 'false-positive flags on protected identity discussions',
  },
  {
    id: 'ecommerce',
    tabLabel: 'E-Commerce & Reviews',
    icon: ShoppingBag,
    challenge:
      'Product review streams need to separate harsh but valid product criticism from abusive seller harassment, spam, and targeted profanity.',
    threshold: 'HITL Gate: 0.40 – 0.75 • Multi-Label Scoring',
    sampleComment:
      'b@kwaaaas band kar, tu ek number ka ullu aur bewakoof hai, nikal yahan se',
    sampleLang: 'Hinglish (Obfuscated)',
    verdict: 'toxic',
    verdictLabel: 'Auto-Flagged Toxic',
    confidence: '98.4%',
    impactStat: '99.4% recall',
    impactDetail: 'on obfuscated profanity and seller harassment',
  },
];

export function UseCasesSection() {
  const [activeId, setActiveId] = useState<string>(USE_CASES[0].id);
  const current = USE_CASES.find((u) => u.id === activeId) ?? USE_CASES[0];

  return (
    <section
      id="use-cases"
      className="scroll-mt-28 px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <span className="glass-pill mb-3 inline-flex rounded-full px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
            Industry Use Cases
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
            Tailored Policy Calibration for Every Community
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#57534E] sm:text-base">
            Switch between industry verticals to inspect how ContextCore v3 and
            the HITL confidence gate adapt to real-world traffic.
          </p>
        </div>

        {/* 4-Tab Interactive Cream Glass Switcher */}
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {USE_CASES.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  isActive
                    ? 'text-white'
                    : 'glass-button-secondary text-[#57534E] hover:text-[#1E1B18]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="use-case-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 -z-10 rounded-full bg-[#4F46E5] shadow-sm shadow-indigo-500/25"
                  />
                )}
                <Icon className="h-4 w-4" />
                <span>{item.tabLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Split Preview Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: EASE_LUXE }}
          >
            <GlassCard variant="elevated" className="p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                {/* Left: Challenge & Impact Stat */}
                <div className="space-y-4 lg:col-span-6">
                  <span className="glass-pill inline-flex rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#D97706]">
                    {current.threshold}
                  </span>

                  <h3 className="text-xl font-bold text-[#1E1B18]">
                    {current.tabLabel}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    {current.challenge}
                  </p>

                  <div className="inline-flex items-baseline gap-2.5 rounded-2xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/85 px-4 py-3">
                    <span className="font-mono text-xl font-extrabold text-[#4F46E5]">
                      {current.impactStat}
                    </span>
                    <span className="text-xs font-medium text-[#57534E]">
                      {current.impactDetail}
                    </span>
                  </div>
                </div>

                {/* Right: Sample Comment & AI Verdict Card */}
                <div className="glass-card rounded-2xl p-5 lg:col-span-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-3">
                    <span className="font-mono text-[11px] font-bold text-[#57534E] uppercase">
                      Live Sample Evaluation
                    </span>
                    <span className="glass-pill rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4F46E5]">
                      {current.sampleLang}
                    </span>
                  </div>

                  <p className="mt-4 rounded-xl border border-[#D6CCC2]/50 bg-white/80 p-3.5 text-sm font-medium text-[#1E1B18]">
                    &ldquo;{current.sampleComment}&rdquo;
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <StatusBadge variant={current.verdict}>
                      {current.verdict === 'safe' && (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {current.verdict === 'review' && (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {current.verdict === 'toxic' && (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      )}
                      <span>{current.verdictLabel}</span>
                    </StatusBadge>

                    <span className="font-mono text-xs font-bold text-[#1E1B18]">
                      Confidence: {current.confidence}
                    </span>
                  </div>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

