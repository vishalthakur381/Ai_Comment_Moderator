import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EASE_LUXE, SPRING_SNAPPY } from '../../utils/motion';
import type { WorkspaceTabId } from './types';

export const NEW_SIGNUP_TOUR_FLAG_KEY = 'acm_is_new_signup_pending_tour';
export const NEW_SIGNUP_USER_KEY = 'acm_new_signup_user_key';

export function getTourSeenKey(userKey: string): string {
  return `acm_tour_seen_${userKey}`;
}

interface TourStep {
  step: number;
  title: string;
  description: string;
  highlightTab?: WorkspaceTabId;
  ctaButton?: string;
  icon: typeof Sparkles;
}

const TOUR_STEPS: TourStep[] = [
  {
    step: 1,
    title: 'Welcome to AI Comment Moderator',
    description:
      'Your unified Trust & Safety workspace for real-time toxicity detection, human-in-the-loop escalation, and AI fairness auditing across English and Hinglish.',
    highlightTab: 'dashboard',
    icon: Sparkles,
  },
  {
    step: 2,
    title: '1. Test Comments in Real Time',
    description:
      'Head to the Live Comment Tester to analyze any English or Hinglish comment across three detection engines simultaneously — Lexical Guard, Sequence Shield, and ContextCore Transformer.',
    highlightTab: 'live_tester',
    icon: ShieldCheck,
  },
  {
    step: 3,
    title: '2. Human-in-the-Loop Confidence Routing',
    description:
      'Comments falling inside your configured confidence zone (default 0.40–0.75) are automatically routed to the Dashboard Review Queue so human moderators make the final call.',
    highlightTab: 'dashboard',
    icon: LayoutDashboard,
  },
  {
    step: 4,
    title: '3. Compare Models & Audit Identity Bias',
    description:
      "Inspect Precision, Recall, Macro-F1, and Confusion Matrices in Model Telemetry, or test counterfactual identity swaps in the Fairness Lab to ensure harmless discussions aren't over-flagged.",
    highlightTab: 'bias_fairness',
    icon: Scale,
  },
  {
    step: 5,
    title: "You're All Set!",
    description:
      'Your dashboard starts clean with zero dummy data. Analyze your first comment now to see live metrics populate automatically.',
    highlightTab: 'live_tester',
    ctaButton: 'Start Testing Comments',
    icon: CheckCircle2,
  },
];

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  onHighlightTab: (tab: WorkspaceTabId) => void;
}

export function OnboardingTour({
  isOpen,
  onClose,
  onHighlightTab,
}: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0);

  const currentStep = TOUR_STEPS[stepIndex];
  const Icon = currentStep.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Reset to step 1 whenever reopened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Escape key to skip immediately
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const goToStep = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx));
    setStepIndex(clamped);
    const targetTab = TOUR_STEPS[clamped].highlightTab;
    if (targetTab) {
      onHighlightTab(targetTab);
    }
  };

  const handleFinish = () => {
    onHighlightTab('live_tester');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={SPRING_SNAPPY}
          className="glass-elevated pointer-events-auto fixed bottom-5 right-5 z-40 w-[380px] max-w-[calc(100vw-2rem)] rounded-3xl border border-stone-200/80 p-5 shadow-2xl"
          role="region"
          aria-labelledby="onboarding-tour-title"
        >
          {/* Top Bar: Step Pill + Prominent Skip Tour */}
          <div className="flex items-center justify-between gap-3">
            <span className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-bold text-[#4F46E5]">
              Step {currentStep.step} of {TOUR_STEPS.length}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1E1B18]"
            >
              <span>Skip Tour</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Step Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep.step}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18, ease: EASE_LUXE }}
              className="mt-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="onboarding-tour-title"
                    className="text-base font-bold tracking-tight text-[#1E1B18]"
                  >
                    {currentStep.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                    {currentStep.description}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Progress Dots + Navigation Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D6CCC2]/50 pt-4">
            {/* Indigo Progress Dots */}
            <div className="flex items-center gap-1.5" aria-label="Tour progress">
              {TOUR_STEPS.map((s, idx) => {
                const active = idx === stepIndex;
                return (
                  <button
                    key={s.step}
                    type="button"
                    aria-label={`Go to step ${s.step}`}
                    onClick={() => goToStep(idx)}
                    className={`h-2 cursor-pointer rounded-full transition-all ${
                      active
                        ? 'w-6 bg-[#4F46E5]'
                        : 'w-2 bg-[#D6CCC2] hover:bg-[#57534E]/60'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  className="glass-button-secondary inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#1E1B18]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
                >
                  <span>{currentStep.ctaButton ?? 'Start Testing Comments'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex + 1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

