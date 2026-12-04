import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Container,
  HelpCircle,
  Server,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigation } from '../../context/NavigationContext';
import { EASE_LUXE, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard } from '../ui/GlassCard';

interface DeploymentTier {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  description: string;
  recommended?: boolean;
  icon: typeof Cloud;
  features: string[];
  ctaLabel: string;
}

const DEPLOYMENT_MODELS: DeploymentTier[] = [
  {
    id: 'cloud-api',
    name: 'Cloud REST API',
    badge: 'Instant Setup',
    subtitle: 'Stateless HTTPS Endpoint',
    description:
      'Connect any web, mobile, or community backend via POST /predict with automatic browser fallback.',
    icon: Cloud,
    features: [
      'Sub-42ms P95 inference over HTTPS',
      'English, Hinglish & Hindi native support',
      'Supabase Auth & RLS profile isolation',
      'Live Comment Tester & Bulk CSV uploader',
    ],
    ctaLabel: 'Launch Cloud Sandbox',
  },
  {
    id: 'docker-self-hosted',
    name: 'Self-Hosted Docker Container',
    badge: 'Most Popular',
    subtitle: 'Zero External Data Egress',
    description:
      'Run the FastAPI + Scikit-Learn + PyTorch Attention Bi-LSTM container inside your own infrastructure.',
    recommended: true,
    icon: Container,
    features: [
      '100% on-premise data residency & privacy',
      'Sliding-window rate limiting & security headers',
      'Custom threshold & policy guardrail tuning',
      'Hot-swappable 3-tier model registry',
    ],
    ctaLabel: 'Explore Self-Hosted Setup',
  },
  {
    id: 'enterprise-vpc',
    name: 'Dedicated Enterprise VPC',
    badge: 'Custom SLA',
    subtitle: '99.95% Uptime Guarantee',
    description:
      'Isolated multi-region deployment with custom transformer fine-tuning and dedicated HITL queues.',
    icon: Server,
    features: [
      'Dedicated GPU/CPU inference autoscaling',
      'SOC2 Type II & GDPR compliance package',
      'Domain-specific dataset fine-tuning',
      'Admin security gate & audit CSV exports',
    ],
    ctaLabel: 'Open Enterprise Console',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How does Human-in-the-Loop (HITL) confidence routing prevent false positives?',
    a: 'Instead of auto-blocking every borderline comment, predictions falling inside your configured confidence band (default 0.40–0.75) are routed to the Dashboard Review Queue so human moderators make the final call.',
  },
  {
    q: 'Does ContextCore v3 support Romanized Hinglish and Devanagari Hindi?',
    a: 'Yes. Our normalizer decodes leetspeak (e.g. b@kwas, l0ser), collapses stretched characters and dotted acronyms (m.c., b.s.d.k), and scores English, Romanized Hinglish, and Devanagari Hindi natively.',
  },
  {
    q: 'What happens if our Python FastAPI inference server is offline?',
    a: 'The workspace automatically pings GET /health and seamlessly falls back to the synchronized TypeScript browser engine so moderation workflows never experience downtime.',
  },
  {
    q: 'Can we upload .txt or .csv comment exports for batch auditing?',
    a: 'Yes. The Bulk Upload & Reports tab supports multi-line paste (1 line = 1 comment) as well as .txt and .csv file uploads (up to 250 lines per batch), saving timestamped reports you can rename, filter, and export.',
  },
  {
    q: 'How is user and moderation data secured?',
    a: 'Cloud authentication uses Supabase Auth with PostgreSQL Row-Level Security (RLS), /admin uses SHA-256 verification with a 5-minute idle lock, and FastAPI enforces sliding-window rate limiting and strict security headers.',
  },
];

export function PricingAndFaqSection() {
  const { navigate } = useNavigation();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <section
      id="plans-faq"
      className="scroll-mt-28 px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-16">
        {/* Flexible Deployment Models */}
        <div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REVEAL}
            transition={{ duration: 0.4, ease: EASE_LUXE }}
            className="mx-auto mb-10 max-w-2xl text-center"
          >
            <span className="glass-pill mb-3 inline-flex rounded-full px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
              Flexible Deployment Models
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
              Deploy Where Your Community Runs
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#57534E] sm:text-base">
              Choose between our stateless REST API, self-hosted FastAPI
              container, or isolated enterprise VPC deployment.
            </p>
          </motion.div>

          <div className="grid gap-6 lg:grid-cols-3">
            {DEPLOYMENT_MODELS.map((tier, idx) => {
              const Icon = tier.icon;
              return (
                <motion.div
                  key={tier.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT_REVEAL}
                  transition={{
                    duration: 0.38,
                    delay: idx * 0.08,
                    ease: EASE_LUXE,
                  }}
                >
                  <GlassCard
                    interactive
                    variant={tier.recommended ? 'elevated' : 'primary'}
                    className={`flex h-full flex-col justify-between p-6 ${
                      tier.recommended ? 'ring-2 ring-[#4F46E5]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4F46E5]/12 text-[#4F46E5]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                            tier.recommended
                              ? 'bg-[#4F46E5] text-white'
                              : 'glass-pill text-[#57534E]'
                          }`}
                        >
                          {tier.badge}
                        </span>
                      </div>

                      <h3 className="mt-4 text-lg font-bold text-[#1E1B18]">
                        {tier.name}
                      </h3>
                      <p className="font-mono text-xs font-semibold text-[#D97706]">
                        {tier.subtitle}
                      </p>

                      <p className="mt-2.5 text-xs leading-relaxed text-[#57534E]">
                        {tier.description}
                      </p>

                      <ul className="mt-5 space-y-2.5 border-t border-[#D6CCC2]/45 pt-4">
                        {tier.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2 text-xs text-[#1E1B18]"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('auth-signup')}
                      className={`mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                        tier.recommended
                          ? 'bg-[#4F46E5] text-white shadow-md shadow-indigo-500/25 hover:bg-[#4338CA]'
                          : 'glass-button-secondary text-[#1E1B18]'
                      }`}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* 5-Question Interactive FAQ Accordion */}
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex items-center justify-center gap-2 text-center">
            <HelpCircle className="h-5 w-5 text-[#D97706]" />
            <h3 className="text-xl font-bold tracking-tight text-[#1E1B18] sm:text-2xl">
              Frequently Asked Questions
            </h3>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <GlassCard key={item.q} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm font-bold text-[#1E1B18]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#4F46E5]' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: EASE_LUXE }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-[#D6CCC2]/40 px-5 pt-3 pb-4 text-xs leading-relaxed text-[#57534E] sm:text-sm">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </GlassCard>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
