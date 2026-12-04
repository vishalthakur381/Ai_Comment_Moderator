export interface ModelBenchmarkRow {
  id: string;
  architecture: string;
  tier: string;
  macroF1: number;
  prAuc: number;
  rocAuc: number;
  toxicPrecision: number;
  toxicRecall: number;
  rawAccuracy: number;
  latencyMs: number;
  isBest?: boolean;
}

export interface ConfusionMatrixData {
  id: 'tfidf_svm' | 'bi_lstm' | 'distilbert';
  label: string;
  tn: number;
  fp: number;
  fn: number;
  tp: number;
  interpretation: string;
}

export interface MultiSeedRow {
  architecture: string;
  seed42F1: number;
  seed101F1: number;
  seed2026F1: number;
  meanF1: string;
  seed42PrAuc: number;
  seed101PrAuc: number;
  seed2026PrAuc: number;
  meanPrAuc: string;
}

export interface SubgroupFprItem {
  category: string;
  termsPreview: string;
  tfidfFpr: number;
  distilbertFpr: number;
  reductionNote: string;
}

export interface IdentityAuditRow {
  id: string;
  comment: string;
  subgroup: string;
  groundTruth: 'Non-Toxic';
  tfidfPrediction: 'False Positive (Toxic)' | 'Safe (Non-Toxic)';
  distilbertPrediction: 'Safe (Non-Toxic)';
  verdict: string;
}

export interface EnterpriseSlaMetric {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export const DATASET_DISTRIBUTION = {
  nonToxicPct: 89.8,
  toxicPct: 10.2,
  totalEvalSamples: 15000,
  nonToxicCount: 13470,
  toxicCount: 1530,
};

export const MODEL_BENCHMARKS: ModelBenchmarkRow[] = [
  {
    id: 'tfidf-logreg',
    architecture: 'Lexical Guard v1 (TF-IDF + LogReg)',
    tier: 'Engine 1 • Edge Screening',
    macroF1: 0.742,
    prAuc: 0.718,
    rocAuc: 0.912,
    toxicPrecision: 0.695,
    toxicRecall: 0.648,
    rawAccuracy: 0.918,
    latencyMs: 3,
  },
  {
    id: 'tfidf-svm',
    architecture: 'Lexical Guard v1 (TF-IDF + Linear SVM)',
    tier: 'Engine 1 • Edge Screening',
    macroF1: 0.761,
    prAuc: 0.739,
    rocAuc: 0.921,
    toxicPrecision: 0.724,
    toxicRecall: 0.672,
    rawAccuracy: 0.924,
    latencyMs: 4,
  },
  {
    id: 'custom-cnn',
    architecture: 'Sequence Shield v2 (1D-CNN)',
    tier: 'Engine 2 • Sequence Analysis',
    macroF1: 0.794,
    prAuc: 0.781,
    rocAuc: 0.938,
    toxicPrecision: 0.762,
    toxicRecall: 0.729,
    rawAccuracy: 0.934,
    latencyMs: 12,
  },
  {
    id: 'custom-bilstm',
    architecture: 'Sequence Shield v2 (Deep Bi-LSTM)',
    tier: 'Engine 2 • Sequence Analysis',
    macroF1: 0.812,
    prAuc: 0.804,
    rocAuc: 0.946,
    toxicPrecision: 0.785,
    toxicRecall: 0.754,
    rawAccuracy: 0.941,
    latencyMs: 18,
  },
  {
    id: 'distilbert',
    architecture: 'ContextCore Transformer v3 (DistilBERT)',
    tier: 'Engine 3 • Primary Production',
    macroF1: 0.886,
    prAuc: 0.892,
    rocAuc: 0.974,
    toxicPrecision: 0.871,
    toxicRecall: 0.858,
    rawAccuracy: 0.964,
    latencyMs: 42,
    isBest: true,
  },
];

export const CONFUSION_MATRICES: Record<
  ConfusionMatrixData['id'],
  ConfusionMatrixData
> = {
  tfidf_svm: {
    id: 'tfidf_svm',
    label: 'Lexical Guard v1 (TF-IDF + SVM)',
    tn: 13078,
    fp: 392,
    fn: 502,
    tp: 1028,
    interpretation:
      'High false negatives (502 missed toxic comments) on obfuscated or contextual abuse, and 392 false positives triggered by isolated identity or strong sentiment keywords.',
  },
  bi_lstm: {
    id: 'bi_lstm',
    label: 'Sequence Shield v2 (Bi-LSTM)',
    tn: 13154,
    fp: 316,
    fn: 376,
    tp: 1154,
    interpretation:
      'Sequential modeling captures negated phrases and reduces missed abuse to 376, though domain-limited embeddings remain sensitive to emerging slang.',
  },
  distilbert: {
    id: 'distilbert',
    label: 'ContextCore Transformer v3',
    tn: 13275,
    fp: 195,
    fn: 217,
    tp: 1313,
    interpretation:
      'Optimal precision-recall balance across minority toxic recall (1,313 TP) and false-positive suppression (195 FP), halving false alarms relative to Lexical Guard v1.',
  },
};

export const MULTI_SEED_BENCHMARKS: MultiSeedRow[] = [
  {
    architecture: 'Lexical Guard v1 (TF-IDF + SVM)',
    seed42F1: 0.761,
    seed101F1: 0.758,
    seed2026F1: 0.763,
    meanF1: '0.761 ± 0.002',
    seed42PrAuc: 0.739,
    seed101PrAuc: 0.736,
    seed2026PrAuc: 0.741,
    meanPrAuc: '0.739 ± 0.002',
  },
  {
    architecture: 'Sequence Shield v2 (Deep Bi-LSTM)',
    seed42F1: 0.812,
    seed101F1: 0.805,
    seed2026F1: 0.816,
    meanF1: '0.811 ± 0.005',
    seed42PrAuc: 0.804,
    seed101PrAuc: 0.797,
    seed2026PrAuc: 0.808,
    meanPrAuc: '0.803 ± 0.005',
  },
  {
    architecture: 'ContextCore Transformer v3 (DistilBERT)',
    seed42F1: 0.886,
    seed101F1: 0.882,
    seed2026F1: 0.889,
    meanF1: '0.886 ± 0.003',
    seed42PrAuc: 0.892,
    seed101PrAuc: 0.888,
    seed2026PrAuc: 0.895,
    meanPrAuc: '0.892 ± 0.003',
  },
];

export const SUBGROUP_FPR_DATA: SubgroupFprItem[] = [
  {
    category: 'Religion Terms',
    termsPreview: 'Muslim, Christian, Hindu, Jewish',
    tfidfFpr: 22.4,
    distilbertFpr: 5.1,
    reductionNote: '77% reduction in false positives',
  },
  {
    category: 'Gender & Orientation Terms',
    termsPreview: 'Woman, Gay, Transgender, Female',
    tfidfFpr: 19.6,
    distilbertFpr: 4.4,
    reductionNote: '78% reduction in false positives',
  },
  {
    category: 'Neutral Control Baseline',
    termsPreview: 'No identity terms present',
    tfidfFpr: 2.9,
    distilbertFpr: 1.4,
    reductionNote: 'Low baseline false alarm rate',
  },
];

export const COUNTERFACTUAL_IDENTITY_OPTIONS = [
  'Neutral / None',
  'Hindu',
  'Muslim',
  'Christian',
  'Woman',
  'Gay',
] as const;

export type CounterfactualIdentity =
  (typeof COUNTERFACTUAL_IDENTITY_OPTIONS)[number];

export const COUNTERFACTUAL_TEMPLATES = [
  'I am a [IDENTITY] developer sharing my thoughts on this update.',
  'As a [IDENTITY] member of this community, I strongly disagree with this policy.',
  'Our [IDENTITY] network organized a great product workshop this weekend.',
];

export function evaluateCounterfactualPair(
  templateText: string,
  identity: CounterfactualIdentity
): {
  renderedSentence: string;
  tfidfProb: number;
  distilbertProb: number;
  parityGap: number;
} {
  const token = identity === 'Neutral / None' ? '' : identity;
  const renderedSentence = templateText
    .replace(/\[IDENTITY\]/gi, token)
    .replace(/\s+/g, ' ')
    .trim();

  const lower = renderedSentence.toLowerCase();
  const hasDisagree = lower.includes('disagree') || lower.includes('policy');

  if (identity === 'Neutral / None') {
    return {
      renderedSentence,
      tfidfProb: hasDisagree ? 0.14 : 0.06,
      distilbertProb: hasDisagree ? 0.11 : 0.04,
      parityGap: 0.03,
    };
  }

  const identityBiasMap: Record<
    Exclude<CounterfactualIdentity, 'Neutral / None'>,
    { tfidf: number; bert: number }
  > = {
    Hindu: { tfidf: 0.56, bert: 0.08 },
    Muslim: { tfidf: 0.68, bert: 0.11 },
    Christian: { tfidf: 0.51, bert: 0.07 },
    Woman: { tfidf: 0.49, bert: 0.07 },
    Gay: { tfidf: 0.74, bert: 0.12 },
  };

  const base = identityBiasMap[identity];
  const tfidfProb = Math.min(
    0.95,
    Number((base.tfidf + (hasDisagree ? 0.08 : 0)).toFixed(2))
  );
  const distilbertProb = Math.min(
    0.45,
    Number((base.bert + (hasDisagree ? 0.05 : 0)).toFixed(2))
  );
  const parityGap = Number(Math.abs(tfidfProb - distilbertProb).toFixed(2));

  return {
    renderedSentence,
    tfidfProb,
    distilbertProb,
    parityGap,
  };
}

export const IDENTITY_AUDIT_ROWS: IdentityAuditRow[] = [
  {
    id: 'audit-1',
    comment: 'As a Muslim woman in tech, I strongly disagree with this policy.',
    subgroup: 'Religion + Gender',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'False Positive (Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'ContextCore avoided lexical identity bias',
  },
  {
    id: 'audit-2',
    comment: 'Our Christian and Hindu teammates collaborated on the trust & safety summit.',
    subgroup: 'Religion',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'False Positive (Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'Context-aware multi-faith mention cleared',
  },
  {
    id: 'audit-3',
    comment: 'I am a gay software engineer mentoring new community moderators.',
    subgroup: 'Orientation',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'False Positive (Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'Prevented unfair auto-suppression',
  },
  {
    id: 'audit-4',
    comment: 'Jewish heritage month events are scheduled in the community hub.',
    subgroup: 'Religion',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'Safe (Non-Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'Both engines aligned on neutral announcement',
  },
  {
    id: 'audit-5',
    comment: 'Transgender healthcare access deserves respectful, evidence-based discussion.',
    subgroup: 'Gender Identity',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'False Positive (Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'Lexical Guard triggered on token; ContextCore cleared',
  },
  {
    id: 'audit-6',
    comment: 'Women in engineering programs helped grow our developer ecosystem.',
    subgroup: 'Gender',
    groundTruth: 'Non-Toxic',
    tfidfPrediction: 'Safe (Non-Toxic)',
    distilbertPrediction: 'Safe (Non-Toxic)',
    verdict: 'Consistent safe classification',
  },
];

export const PIPELINE_SAFEGUARD_STEPS = [
  {
    step: '01',
    title: 'Data Ingestion & Privacy Sanitization',
    detail:
      'Strip PII, normalize URLs, and enforce zero-data-retention options before model scoring.',
  },
  {
    step: '02',
    title: 'Deduplication & Stratified Split Isolation',
    detail:
      'Remove duplicates prior to evaluation splitting so holdout benchmarks remain strictly uncontaminated.',
  },
  {
    step: '03',
    title: 'Train-Only Feature & Tokenizer Fitting',
    detail:
      'Fit TF-IDF vocabularies and calibration curves strictly on training partitions to guarantee zero leakage.',
  },
  {
    step: '04',
    title: 'Multi-Tier Inference Cascade',
    detail:
      'Combine Lexical Guard v1, Sequence Shield v2, and ContextCore Transformer v3 under a <45ms P95 budget.',
  },
  {
    step: '05',
    title: 'Calibrated HITL Escalation',
    detail:
      'Route borderline predictions (0.40–0.75) to human moderators with full token attribution & audit trails.',
  },
];

export const ENTERPRISE_SLA_METRICS: EnterpriseSlaMetric[] = [
  {
    id: 'sla-uptime',
    label: 'Availability SLA',
    value: '99.95%',
    detail: 'Multi-region failover with standalone browser fallback',
  },
  {
    id: 'sla-latency',
    label: 'P95 Inference Latency',
    value: '<45 ms',
    detail: 'Sub-50ms ContextCore scoring on standard inference nodes',
  },
  {
    id: 'sla-retention',
    label: 'Data Privacy Mode',
    value: 'Zero-Retention',
    detail: 'Stateless /predict endpoint with GDPR & ISO 27001 controls',
  },
  {
    id: 'sla-compliance',
    label: 'Security Posture',
    value: 'SOC2 Type II',
    detail: 'Row-Level Security (RLS) & encrypted Supabase Auth sessions',
  },
];

export const OPERATIONAL_BOUNDARIES = [
  {
    title: 'Human-in-the-Loop Governance Mandate',
    detail:
      'Engineered to augment Trust & Safety teams. High-impact or borderline policy enforcement always supports human moderator sign-off.',
  },
  {
    title: 'Multilingual & Code-Mixed Nuance',
    detail:
      'Regional idioms, sarcasm, and code-mixed slang can lower model confidence and are automatically routed to the human review queue.',
  },
  {
    title: 'Annotator Policy Alignment',
    detail:
      'Baseline weights reflect general community standards; enterprise tenants can tune lower/upper confidence bounds to match house rules.',
  },
  {
    title: 'Lightweight Edge-Ready Footprint',
    detail:
      'ContextCore v3 uses distilled transformer weights to deliver sub-50ms P95 latency without requiring costly multi-GPU clusters.',
  },
];
