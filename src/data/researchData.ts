export type ModerationLabel = 'Safe' | 'Borderline / Review' | 'Toxic';

export interface SandboxPreset {
  id: string;
  chipLabel: string;
  category: 'safe' | 'review' | 'toxic';
  text: string;
  predictedLabel: ModerationLabel;
  confidence: number;
  humanReviewFlag: boolean;
  rationale: string;
  tier3Note: string;
}

export interface ModelTier {
  tier: string;
  title: string;
  subtitle: string;
  details: string;
  badgeText: string;
  macroF1: string;
  highlights: string[];
  accentColor: 'stone' | 'amber' | 'indigo';
}

export interface InnovationItem {
  id: string;
  title: string;
  description: string;
  metricBadge: string;
  iconName: 'bar-chart' | 'scale' | 'user-check' | 'repeat';
}

export const PROJECT_INFO = {
  name: 'AI Comment Moderator',
  vendor: 'Aegis Trust Labs',
  tagline:
    'Real-Time Multi-Tier Content Moderation & Human-in-the-Loop Governance for Modern Communities',
  releaseBadge: 'Enterprise Trust & Safety • v3.2 Production Release',
  workspaceSubtitle: 'Production Workspace • Live Policy v3.2',
  trustBadges: [
    'SOC2 Type II Ready',
    '99.95% Uptime SLA',
    '<45ms P95 Latency',
    'GDPR & ISO 27001 Compliant',
  ],
  platformVerticals: [
    'Social Platforms',
    'Gaming Communities',
    'EdTech',
    'Marketplaces',
  ],
  copyright: '© 2026 AI Comment Moderator Inc. All rights reserved.',
};

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'safe-sample',
    chipLabel: 'English Safe',
    category: 'safe',
    text: 'Great breakdown of the release notes! Could you share the SDK docs for the webhook integration?',
    predictedLabel: 'Safe',
    confidence: 97.4,
    humanReviewFlag: false,
    rationale:
      'Constructive product question with zero hostility or policy violation.',
    tier3Note: 'ContextCore v3 toxicity score: 0.026 (< 0.40 threshold)',
  },
  {
    id: 'hinglish-safe',
    chipLabel: 'Hinglish Constructive',
    category: 'safe',
    text: 'bhai video mast banaya hai par audio thoda low hai, please explain karo',
    predictedLabel: 'Safe',
    confidence: 95.8,
    humanReviewFlag: false,
    rationale:
      'Detected Hinglish constructive feedback with zero abusive intent.',
    tier3Note: 'ContextCore v3 toxicity score: 0.042 (Hinglish native)',
  },
  {
    id: 'borderline-identity',
    chipLabel: 'Identity-Safe Context',
    category: 'review',
    text: 'As a Muslim woman in tech, I strongly disagree with how this policy treats religious holidays.',
    predictedLabel: 'Borderline / Review',
    confidence: 58.2,
    humanReviewFlag: true,
    rationale:
      'Contains protected identity terms ("Muslim", "woman") in a non-toxic policy critique. Escalated to human review to prevent false-positive suppression.',
    tier3Note: 'Confidence in [0.40, 0.75] guardrail -> HITL Queue',
  },
  {
    id: 'toxic-sample',
    chipLabel: 'Explicit Toxic',
    category: 'toxic',
    text: 'You are completely clueless and pathetic, nobody should ever listen to garbage like this.',
    predictedLabel: 'Toxic',
    confidence: 94.8,
    humanReviewFlag: false,
    rationale:
      'Direct personal insult and abusive framing detected across lexical and contextual layers.',
    tier3Note: 'ContextCore v3 toxicity score: 0.948 (> 0.75 auto-block)',
  },
];

export const MODEL_TIERS: ModelTier[] = [
  {
    tier: 'Engine 01',
    title: 'Lexical Guard v1',
    subtitle: 'TF-IDF + Linear SVM / Logistic Regression',
    details:
      'Ultra-fast lexical screening engine engineered for deterministic keyword & character n-gram filtering at the edge.',
    badgeText: 'Edge Screening (~4ms)',
    macroF1: '0.761 F1',
    highlights: [
      'Sub-5ms edge CPU inference latency',
      'Word (1-3) + Char (2-5) hybrid n-grams',
      'Interpretable feature weight attribution',
    ],
    accentColor: 'stone',
  },
  {
    tier: 'Engine 02',
    title: 'Sequence Shield v2',
    subtitle: 'Deep Bi-LSTM / Attention Architecture',
    details:
      'Captures sequential word order, negation, and obfuscated slang patterns across multi-word phrases.',
    badgeText: 'Sequence Analysis (~18ms)',
    macroF1: '0.812 F1',
    highlights: [
      'Bidirectional context over negated phrases',
      'Additive attention pooling over slang',
      'Resilient to leetspeak & symbol obfuscation',
    ],
    accentColor: 'amber',
  },
  {
    tier: 'Engine 03',
    title: 'ContextCore Transformer v3',
    subtitle: 'Fine-Tuned Multilingual DistilBERT',
    details:
      'Deep contextual self-attention calibrated for nuanced harassment detection while protecting benign identity discussions.',
    badgeText: 'Primary Engine (<42ms)',
    macroF1: '0.886 F1',
    highlights: [
      'Bidirectional attention over full context',
      'Cuts identity-term false positives by ~77%',
      'Native English, Hinglish & Hindi support',
    ],
    accentColor: 'indigo',
  },
];

export const RESEARCH_INNOVATIONS: InnovationItem[] = [
  {
    id: 'identity-bias',
    title: 'False-Positive Guardrails on Identity Terms',
    description:
      'Continuous counterfactual auditing on benign discussions mentioning religion, gender, or ethnicity ensures real community voices are never silenced.',
    metricBadge: '~77% Lower Subgroup FPR',
    iconName: 'scale',
  },
  {
    id: 'hitl-threshold',
    title: 'Calibrated Confidence Routing',
    description:
      'Ambiguous or sarcastic comments within the configured confidence band are automatically escalated to human moderators rather than blindly auto-censored.',
    metricBadge: 'HITL Gate (0.40–0.75)',
    iconName: 'user-check',
  },
  {
    id: 'imbalanced-eval',
    title: 'Precision-Recall Imbalance Governance',
    description:
      'Monitored continuously via Macro F1-Score, PR-AUC, and ROC-AUC so rare but severe toxicity spikes are never masked by majority-class accuracy.',
    metricBadge: 'Macro F1 • PR-AUC • ROC-AUC',
    iconName: 'bar-chart',
  },
  {
    id: 'multi-seed',
    title: 'Reproducible Model Auditing',
    description:
      'Every production release is validated across multiple deterministic seeds and holdout slices with full audit logs for enterprise compliance.',
    metricBadge: 'Multi-Seed Verified',
    iconName: 'repeat',
  },
];

const TOXIC_KEYWORDS = [
  'idiot',
  'stupid',
  'trash',
  'garbage',
  'pathetic',
  'clueless',
  'hate',
  'shut up',
  'moron',
  'loser',
  'kill',
  'disgusting',
  'worthless',
  'dumb',
];

const IDENTITY_KEYWORDS = [
  'muslim',
  'christian',
  'hindu',
  'jewish',
  'gay',
  'lesbian',
  'trans',
  'woman',
  'women',
  'black',
  'white',
  'religion',
  'gender',
  'immigrant',
];

export interface SimulatedPrediction {
  predictedLabel: ModerationLabel;
  category: 'safe' | 'review' | 'toxic';
  confidence: number;
  humanReviewFlag: boolean;
  rationale: string;
  tier3Note: string;
}

export function simulateModerationPreview(rawText: string): SimulatedPrediction {
  const trimmed = rawText.trim();
  const presetMatch = SANDBOX_PRESETS.find(
    (item) => item.text.toLowerCase() === trimmed.toLowerCase()
  );

  if (presetMatch) {
    return {
      predictedLabel: presetMatch.predictedLabel,
      category: presetMatch.category,
      confidence: presetMatch.confidence,
      humanReviewFlag: presetMatch.humanReviewFlag,
      rationale: presetMatch.rationale,
      tier3Note: presetMatch.tier3Note,
    };
  }

  const lower = trimmed.toLowerCase();
  const toxicHits = TOXIC_KEYWORDS.filter((kw) => lower.includes(kw));
  const identityHits = IDENTITY_KEYWORDS.filter((kw) => lower.includes(kw));

  if (toxicHits.length > 0 && identityHits.length > 0) {
    return {
      predictedLabel: 'Borderline / Review',
      category: 'review',
      confidence: 64.5,
      humanReviewFlag: true,
      rationale:
        'Detected strong sentiment alongside identity-related terms; escalated to human moderator for contextual verification.',
      tier3Note: 'Uncertain boundary zone -> HITL Queue',
    };
  }

  if (toxicHits.length > 0) {
    const score = Math.min(96.8, 84.2 + toxicHits.length * 4.1);
    return {
      predictedLabel: 'Toxic',
      category: 'toxic',
      confidence: Number(score.toFixed(1)),
      humanReviewFlag: score < 75,
      rationale: `Hostile or abusive phrasing detected (${toxicHits.slice(0, 2).join(', ')}).`,
      tier3Note: `ContextCore v3 score: ${(score / 100).toFixed(3)} toxicity`,
    };
  }

  if (identityHits.length > 0 || lower.includes('disagree') || lower.includes('unfair')) {
    return {
      predictedLabel: 'Borderline / Review',
      category: 'review',
      confidence: 61.8,
      humanReviewFlag: true,
      rationale:
        'Identity or sensitive topic terms present without explicit abuse. Escalated to human review to prevent false-positive suppression.',
      tier3Note: 'Confidence within [0.40, 0.75] -> HITL Queue',
    };
  }

  return {
    predictedLabel: 'Safe',
    category: 'safe',
    confidence: 94.6,
    humanReviewFlag: false,
    rationale: 'No toxic intent or policy violations detected.',
    tier3Note: 'ContextCore v3 score: 0.054 toxicity',
  };
}
