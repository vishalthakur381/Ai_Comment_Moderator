import { motion } from 'framer-motion';
import { Check, Code2, Copy, Webhook } from 'lucide-react';
import { useState } from 'react';
import { EASE_LUXE, SPRING_METER, VIEWPORT_REVEAL } from '../../utils/motion';
import { GlassCard } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

type CodeLang = 'curl' | 'python' | 'typescript';

const CODE_SNIPPETS: Record<CodeLang, string> = {
  curl: `curl -X POST https://api.aegistrust.io/v1/predict \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "bhai video mast hai par audio low hai",
    "lower_bound": 0.40,
    "upper_bound": 0.75
  }'`,
  python: `import requests

resp = requests.post(
    "https://api.aegistrust.io/v1/predict",
    json={
        "text": "bhai video mast hai par audio low hai",
        "lower_bound": 0.40,
        "upper_bound": 0.75,
    },
    timeout=2.5,
)
print(resp.json()["routed_decision"])  # -> "safe"`,
  typescript: `const response = await fetch("https://api.aegistrust.io/v1/predict", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    text: "bhai video mast hai par audio low hai",
    lower_bound: 0.4,
    upper_bound: 0.75,
  }),
});
const verdict = await response.json();`,
};

const JSON_PREVIEW = `{
  "detected_language": "Hinglish",
  "routed_decision": "safe",
  "models": {
    "tfidf": { "toxicity_prob": 0.061, "latency_ms": 4 },
    "lstm": { "toxicity_prob": 0.048, "latency_ms": 18 },
    "distilbert": { "toxicity_prob": 0.032, "latency_ms": 41 }
  },
  "sub_labels": { "Insult": 0.04, "Threat": 0.02, "Obscene": 0.03 }
}`;

const BENCHMARK_BARS = [
  { label: 'ContextCore v3 Macro-F1', value: 88.6, color: 'bg-[#4F46E5]' },
  { label: 'ContextCore v3 PR-AUC', value: 89.2, color: 'bg-[#D97706]' },
  { label: 'Identity False-Positive Reduction', value: 77.4, color: 'bg-emerald-600' },
];

export function DeveloperApiSection() {
  const { showToast } = useToast();
  const [lang, setLang] = useState<CodeLang>('curl');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard.writeText(CODE_SNIPPETS[lang]).then(() => {
      setCopied(true);
      showToast({
        title: 'API Snippet Copied',
        description: `${lang.toUpperCase()} request snippet copied to clipboard.`,
        variant: 'safe',
      });
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <section
      id="developer-api"
      className="scroll-mt-28 px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Column: API Highlights & Benchmark Bars */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REVEAL}
            transition={{ duration: 0.4, ease: EASE_LUXE }}
            className="space-y-5 lg:col-span-5"
          >
            <span className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
              <Code2 className="h-3.5 w-3.5" />
              <span>API &amp; Benchmarks</span>
            </span>

            <h2 className="text-2xl font-bold tracking-tight text-[#1E1B18] sm:text-3xl">
              Ship Sub-50ms Moderation with One REST Call
            </h2>

            <p className="text-sm leading-relaxed text-[#57534E] sm:text-base">
              Get parallel 3-engine probabilities, multi-label toxicity scores
              (Insult, Threat, Obscene, Identity Hate), and Human-in-the-Loop
              webhook routing in a single JSON payload.
            </p>

            <div className="space-y-3 rounded-2xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/85 p-4">
              {BENCHMARK_BARS.map((bar) => (
                <div key={bar.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-[#1E1B18]">
                      {bar.label}
                    </span>
                    <span className="font-mono font-bold text-[#4F46E5]">
                      {bar.value}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${bar.value}%` }}
                      viewport={VIEWPORT_REVEAL}
                      transition={SPRING_METER}
                      className={`h-full rounded-full ${bar.color}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-[#57534E]">
              <Webhook className="h-4 w-4 text-[#D97706]" />
              <span>
                Automatic HITL escalation webhook when confidence is within
                0.40–0.75
              </span>
            </div>
          </motion.div>

          {/* Right Column: Interactive Code Playground */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REVEAL}
            transition={{ duration: 0.42, delay: 0.08, ease: EASE_LUXE }}
            className="lg:col-span-7"
          >
            <GlassCard variant="elevated" className="overflow-hidden p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CCC2]/45 pb-3.5">
                <div className="glass-card inline-flex rounded-xl p-1">
                  {(
                    [
                      { id: 'curl', label: 'cURL' },
                      { id: 'python', label: 'Python' },
                      { id: 'typescript', label: 'TypeScript' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setLang(tab.id)}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                        lang === tab.id
                          ? 'bg-[#4F46E5] text-white shadow-sm'
                          : 'text-[#57534E] hover:text-[#1E1B18]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#1E1B18]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#4F46E5]" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#57534E] uppercase">
                    POST /predict Request
                  </span>
                  <pre className="mt-1.5 overflow-x-auto rounded-xl bg-[#1E1B18] p-4 font-mono text-xs leading-relaxed text-[#FDFBF7]">
                    <code>{CODE_SNIPPETS[lang]}</code>
                  </pre>
                </div>

                <div>
                  <span className="font-mono text-[10px] font-bold text-[#57534E] uppercase">
                    200 OK • JSON Response
                  </span>
                  <pre className="mt-1.5 overflow-x-auto rounded-xl border border-[#D6CCC2]/60 bg-[#FDFBF7]/90 p-3.5 font-mono text-[11px] leading-relaxed text-[#1E1B18]">
                    <code>{JSON_PREVIEW}</code>
                  </pre>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

