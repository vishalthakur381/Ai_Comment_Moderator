import { motion } from 'framer-motion';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GlassCard } from '../components/ui/GlassCard';
import { PROJECT_INFO } from '../data/researchData';
import { EASE_LUXE } from '../utils/motion';

interface LegalPageProps {
  type: 'privacy' | 'terms';
}

export function LegalPage({ type }: LegalPageProps) {
  const isPrivacy = type === 'privacy';

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="glass-button-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#1E1B18]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <Link
              to="/privacy"
              className={`rounded-lg px-3 py-1.5 ${
                isPrivacy
                  ? 'bg-indigo-600 text-white'
                  : 'text-[#57534E] hover:text-[#1E1B18]'
              }`}
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className={`rounded-lg px-3 py-1.5 ${
                !isPrivacy
                  ? 'bg-indigo-600 text-white'
                  : 'text-[#57534E] hover:text-[#1E1B18]'
              }`}
            >
              Terms of Service
            </Link>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_LUXE }}
        >
          <GlassCard variant="elevated" className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                {isPrivacy ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <FileText className="h-5 w-5" />
                )}
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#1E1B18] sm:text-2xl">
                  {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
                </h1>
                <p className="text-xs text-[#57534E]">
                  {PROJECT_INFO.name} • Effective December 2026
                </p>
              </div>
            </div>

            {isPrivacy ? (
              <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#57534E]">
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    1. Data Handling &amp; Zero-Data-Retention API
                  </h2>
                  <p className="mt-1.5">
                    Comments submitted to <code className="font-mono">POST /v1/moderate</code>{' '}
                    are scored in memory by our multilingual inference engines and discarded
                    immediately after returning the classification payload. We do not sell or
                    re-train public models on private customer API payloads.
                  </p>
                </section>
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    2. Workspace Accounts &amp; Local Storage
                  </h2>
                  <p className="mt-1.5">
                    Account credentials and profiles are managed via Supabase Auth with
                    Row-Level Security. Personal API keys are stored exclusively as SHA-256
                    digests. Custom blocklist/allowlist rules and batch reports remain scoped
                    to your browser or authenticated workspace.
                  </p>
                </section>
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    3. Webhook Dispatches
                  </h2>
                  <p className="mt-1.5">
                    High-severity alerts are only dispatched when explicitly enabled in
                    Workspace Settings and only to the endpoint URL you configure.
                  </p>
                </section>
              </div>
            ) : (
              <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#57534E]">
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    1. Acceptable Use
                  </h2>
                  <p className="mt-1.5">
                    {PROJECT_INFO.name} provides automated toxicity scoring and
                    Human-in-the-Loop (HITL) moderation tooling. You agree not to abuse the
                    service, bypass rate limits, or submit automated denial-of-service traffic.
                  </p>
                </section>
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    2. API Rate Limits &amp; Authentication
                  </h2>
                  <p className="mt-1.5">
                    External REST requests to <code className="font-mono">/v1/moderate</code>{' '}
                    require a valid Bearer API key (<code className="font-mono">acm_live_...</code>)
                    and are rate-limited to <strong className="text-[#1E1B18]">100 requests per minute</strong>{' '}
                    per key. Compromised keys should be revoked immediately from{' '}
                    <code className="font-mono">/dashboard/api</code>.
                  </p>
                </section>
                <section>
                  <h2 className="text-base font-bold text-[#1E1B18]">
                    3. Human-in-the-Loop Governance
                  </h2>
                  <p className="mt-1.5">
                    Automated ML scores are advisory decision aids. Organizations remain
                    responsible for final moderation policies and human review escalations.
                  </p>
                </section>
              </div>
            )}
          </GlassCard>
        </motion.div>
      </div>
    </div>
  );
}

