import { motion } from 'framer-motion';
import { BarChart3, Repeat, Scale, ShieldCheck, UserCheck } from 'lucide-react';
import {
  RESEARCH_INNOVATIONS,
  type InnovationItem,
} from '../../data/researchData';
import { EASE_LUXE, SPRING_METER, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard } from '../ui/GlassCard';

function getInnovationIcon(iconName: InnovationItem['iconName']) {
  switch (iconName) {
    case 'bar-chart':
      return BarChart3;
    case 'scale':
      return Scale;
    case 'user-check':
      return UserCheck;
    case 'repeat':
      return Repeat;
  }
}

const FPR_MINI_BARS = [
  {
    label: 'Religion Mentions (Muslim, Hindu, Christian)',
    tfidf: 22.4,
    contextCore: 5.1,
  },
  {
    label: 'Gender & Identity Mentions (Woman, Gay, Trans)',
    tfidf: 19.6,
    contextCore: 4.4,
  },
];

export function FairnessSection() {
  return (
    <section
      id="fairness-bias"
      className="scroll-mt-28 px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REVEAL}
          transition={{ duration: 0.4, ease: EASE_LUXE }}
          className="mx-auto mb-10 max-w-2xl text-center"
        >
          <div className="glass-pill mb-3 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold text-[#D97706]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Fairness &amp; AI Governance</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
            Enterprise AI Governance &amp; Bias Mitigation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
            Engineered for high-precision Trust &amp; Safety operations:
            protecting marginalized discussions from false-positive suppression
            while catching subtle harassment at scale.
          </p>
        </motion.div>

        {/* 2x2 Bento Grid */}
        <div className="grid gap-6 md:grid-cols-2">
          {RESEARCH_INNOVATIONS.map((item, idx) => {
            const Icon = getInnovationIcon(item.iconName);
            const showFprBars = item.id === 'identity-bias';

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_REVEAL}
                transition={{
                  duration: 0.38,
                  delay: idx * 0.07,
                  ease: EASE_LUXE,
                }}
              >
                <GlassCard
                  interactive
                  variant={showFprBars ? 'elevated' : 'primary'}
                  className="flex h-full flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4F46E5]/10 text-[#4F46E5]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="glass-pill rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#57534E]">
                        {item.metricBadge}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-[#1E1B18]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                      {item.description}
                    </p>

                    {showFprBars && (
                      <div className="mt-5 space-y-3 rounded-xl border border-[#D6CCC2]/50 bg-[#FDFBF7]/85 p-3.5">
                        {FPR_MINI_BARS.map((bar) => (
                          <div key={bar.label} className="space-y-1.5">
                            <p className="text-[11px] font-bold text-[#1E1B18]">
                              {bar.label}
                            </p>
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="w-24 shrink-0 font-mono text-[#991B1B]">
                                TF-IDF {bar.tfidf}%
                              </span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7E0D6]">
                                <motion.div
                                  initial={{ width: 0 }}
                                  whileInView={{ width: `${bar.tfidf * 3}%` }}
                                  viewport={VIEWPORT_REVEAL}
                                  transition={SPRING_METER}
                                  className="h-full rounded-full bg-red-600"
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="w-24 shrink-0 font-mono font-bold text-[#4F46E5]">
                                v3 {bar.contextCore}%
                              </span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7E0D6]">
                                <motion.div
                                  initial={{ width: 0 }}
                                  whileInView={{
                                    width: `${bar.contextCore * 3}%`,
                                  }}
                                  viewport={VIEWPORT_REVEAL}
                                  transition={SPRING_METER}
                                  className="h-full rounded-full bg-[#4F46E5]"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </GlassCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
