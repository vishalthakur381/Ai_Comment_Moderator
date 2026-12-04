import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNavigation } from '../../context/NavigationContext';
import { PROJECT_INFO } from '../../data/researchData';
import { EASE_LUXE, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard } from '../ui/GlassCard';

export function TeamFooter() {
  const { navigate } = useNavigation();

  return (
    <motion.footer
      id="team"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_REVEAL}
      transition={{ duration: 0.4, ease: EASE_LUXE }}
      className="scroll-mt-28 px-4 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        {/* High-Impact Pre-Footer CTA Banner */}
        <GlassCard variant="elevated" className="p-6 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="glass-pill inline-flex rounded-full px-3 py-1 font-mono text-[11px] font-bold text-[#4F46E5]">
                Ready in Under 2 Minutes
              </span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1E1B18] sm:text-3xl">
                Deploy Context-Aware Moderation in Minutes
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E] sm:text-base">
                Protect your community across English, Hinglish, and Hindi with
                human-in-the-loop precision and zero false-positive censorship.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('auth-signup')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
              >
                <span>Create Free Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('auth-signin')}
                className="glass-button-secondary cursor-pointer rounded-xl px-5 py-3 text-sm font-semibold text-[#1E1B18]"
              >
                Explore Live Sandbox
              </button>
            </div>
          </div>
        </GlassCard>

        {/* 4-Column Commercial SaaS Footer */}
        <GlassCard variant="elevated" className="p-6 sm:p-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            {/* Column 1: Brand */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-base font-bold text-[#1E1B18]">
                    {PROJECT_INFO.name}
                  </p>
                  <p className="text-xs font-medium text-[#57534E]">
                    by {PROJECT_INFO.vendor}
                  </p>
                </div>
              </div>

              <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#57534E]">
                {PROJECT_INFO.tagline}. Engineered for modern Trust &amp; Safety
                teams.
              </p>
            </div>

            {/* Column 2: Product */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold tracking-wider text-[#1E1B18] uppercase">
                Product
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-[#57534E]">
                <li>
                  <a href="#model-architecture" className="hover:text-[#1E1B18]">
                    Detection Engines
                  </a>
                </li>
                <li>
                  <a href="#use-cases" className="hover:text-[#1E1B18]">
                    Use Cases
                  </a>
                </li>
                <li>
                  <a href="#fairness-bias" className="hover:text-[#1E1B18]">
                    Fairness &amp; Bias
                  </a>
                </li>
                <li>
                  <a href="#plans-faq" className="hover:text-[#1E1B18]">
                    Plans &amp; FAQ
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Developers */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold tracking-wider text-[#1E1B18] uppercase">
                Developers
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-[#57534E]">
                <li>
                  <a href="#developer-api" className="hover:text-[#1E1B18]">
                    REST Inference API
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#1E1B18]">
                    4-Stage Pipeline
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('workspace')}
                    className="cursor-pointer font-semibold text-[#4F46E5] hover:text-[#4338CA]"
                  >
                    Safety Console
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Security & Status */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold tracking-wider text-[#1E1B18] uppercase">
                Security &amp; Status
              </h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#1E1B18]">
                  <Lock className="h-3 w-3 text-[#4F46E5]" />
                  GDPR &amp; ISO 27001
                </span>
                <span className="glass-pill rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#1E1B18]">
                  SOC2 Type II Ready
                </span>
              </div>
              <Link
                to="/status"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-[#DCFCE7]/75 px-3 py-1 text-[11px] font-semibold text-[#166534] transition hover:bg-[#DCFCE7]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>All Systems Operational • 99.95% SLA</span>
              </Link>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-[#57534E]">
                <Link to="/status" className="hover:text-[#1E1B18]">
                  System Status
                </Link>
                <Link to="/privacy" className="hover:text-[#1E1B18]">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="hover:text-[#1E1B18]">
                  Terms of Service
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[#D6CCC2]/50 pt-5 text-xs text-[#57534E] sm:flex-row sm:items-center">
            <span>{PROJECT_INFO.copyright}</span>
            <span className="font-mono text-[11px]">
              v3.2 Production Release • ContextCore + HITL Governance
            </span>
          </div>
        </GlassCard>
      </div>
    </motion.footer>
  );
}
