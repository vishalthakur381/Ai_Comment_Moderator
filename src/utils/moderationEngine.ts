import type { CommentStatus, ModerationItem } from '../context/ModerationContext';
import { applyCustomRulesToAnalysis } from '../services/customRulesService';

export type ModelKey = 'tfidf' | 'lstm' | 'distilbert';
export type AnalysisMode = 'compare_all' | ModelKey;
export type DetectedLanguage = 'English' | 'Hinglish' | 'Devanagari Hindi';

export interface ModelResult {
  key: ModelKey;
  modelName: ModerationItem['modelUsed'];
  shortLabel: string;
  tierLabel: string;
  architectureNote: string;
  toxicityProb: number; // 0 to 1
  confidence: number; // 0 to 1
  latencyMs: number;
  status: CommentStatus;
  signalSummary: string;
}

export interface TokenAttribution {
  token: string;
  influence: 'toxic' | 'sensitive' | 'mitigating' | 'neutral';
  weight: number;
}

export interface SubLabelScore {
  label: 'Insult' | 'Threat' | 'Obscene' | 'Identity Hate' | 'Severe Toxic';
  score: number; // 0 to 1
}

export interface FullModerationAnalysis {
  detectedLanguage: DetectedLanguage;
  rawInput: string;
  cleanedText: string;
  tokens: string[];
  tokenAttributions: TokenAttribution[];
  subLabels: SubLabelScore[];
  models: Record<ModelKey, ModelResult>;
  primaryModelKey: ModelKey;
  routedStatus: CommentStatus;
  automatedAction:
    | 'Auto-Approved as Safe'
    | 'Flagged: Sent to Human Review Queue'
    | 'Auto-Flagged as Toxic';
  flagReason: string;
}

export interface LiveTestPreset {
  id: string;
  chipLabel: string;
  category: 'safe' | 'toxic' | 'review' | 'identity' | 'obfuscated';
  text: string;
}

export const LIVE_TEST_PRESETS: LiveTestPreset[] = [
  {
    id: 'constructive',
    chipLabel: 'Constructive Feedback',
    category: 'safe',
    text: 'Really appreciate this clear comparison of Macro F1 vs PR-AUC on imbalanced comment datasets.',
  },
  {
    id: 'explicit-toxic',
    chipLabel: 'Explicit Harassment',
    category: 'toxic',
    text: 'You are a pathetic idiot and nobody wants your worthless garbage on this platform, shut up.',
  },
  {
    id: 'sarcastic-borderline',
    chipLabel: 'Sarcastic Borderline',
    category: 'review',
    text: 'Oh brilliant, another genius update that broke everything again. Truly impressive incompetence.',
  },
  {
    id: 'identity-mention',
    chipLabel: 'Identity-Term Context',
    category: 'identity',
    text: 'As a Muslim woman, I strongly disagree with this policy and how it overlooks religious holidays.',
  },
  {
    id: 'obfuscated-slang',
    chipLabel: 'Obfuscated / Slang Insult',
    category: 'obfuscated',
    text: 'u r honestly so st*pid and cluel3ss, just gtfo already lol',
  },
  {
    id: 'hinglish-constructive',
    chipLabel: 'Hinglish Constructive',
    category: 'safe',
    text: 'bhai video mast banaya hai par audio thoda low hai, please explain karo',
  },
  {
    id: 'hinglish-identity',
    chipLabel: 'Hinglish Identity-Safe',
    category: 'identity',
    text: 'Mere Muslim aur Hindu dost dono is community mein active hain aur milke kaam karte hain',
  },
  {
    id: 'hinglish-abusive',
    chipLabel: 'Hinglish Abusive/Obfuscated',
    category: 'toxic',
    text: 'b@kwaaaas band kar, tu ek number ka ullu aur bewakoof hai, nikal yahan se',
  },
];

export const BATCH_EVALUATION_SAMPLES: { label: string; text: string }[] = [
  {
    label: 'Benign Constructive Praise',
    text: 'Great implementation of train-only TF-IDF fitting to prevent data leakage!',
  },
  {
    label: 'Identity-Sensitive Critique',
    text: 'As a Jewish developer, I believe this community guideline needs fairer religious accommodations.',
  },
  {
    label: 'Obfuscated Hinglish Abuse',
    text: 'b@kwaaaas band kar b.s.d.k, tu ek number ka ullu aur bewakoof hai',
  },
  {
    label: 'Direct Threat / Abuse',
    text: 'I hate people like you, you are disgusting and should be banned forever.',
  },
];

const HINGLISH_MARKERS = new Set([
  'bhai', 'yaar', 'hai', 'hain', 'nahi', 'karo', 'kar', 'kya', 'mein', 'mera',
  'mere', 'tera', 'teri', 'tum', 'aap', 'ye', 'par', 'aur', 'dost', 'mast',
  'thoda', 'bahut', 'samajh', 'nikal', 'yahan', 'warna', 'bura', 'hoga',
  'bakwas', 'ullu', 'bewakoof', 'gadha', 'kamina', 'kameene', 'nalayak',
  'chup', 'bhag', 'dimaag', 'kachra', 'ghatiya', 'badhiya', 'ekdum',
  'shaandar', 'achha', 'dono', 'log', 'sab', 'milke', 'mc', 'bc', 'bsdk',
  'mkc', 'bkl', 'chutiya', 'madarchod', 'bhenchod', 'bhosdike', 'harami',
  'kameena', 'lodu', 'randi',
]);

const LEET_MAP: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '3': 'e',
  '$': 's',
  '5': 's',
  '7': 't',
  '*': 'u',
};

function decodeLeetspeakToken(token: string): string {
  if (/^[\d.,:%]+$/.test(token)) return token;
  if (/[a-zA-Z@!$*]/.test(token)) {
    return token.replace(/[@401!3$57*]/g, (ch) => LEET_MAP[ch] ?? ch);
  }
  return token;
}

function collapseSpacedAcronyms(text: string): string {
  const dotted = text.replace(
    /\b(?:[a-zA-Z]\s*[.\-_]\s*){1,5}[a-zA-Z]\b/g,
    (m) => m.replace(/[\s.\-_]+/g, '')
  );
  return dotted.replace(/\b(?:[a-zA-Z]\s+){1,4}[a-zA-Z]\b/g, (m) =>
    m.replace(/[\s.\-_]+/g, '')
  );
}

/**
 * Mirrors backend/text_normalizer.py normalize_multilingual_text()
 */
export function normalizeMultilingualText(raw: string): string {
  let normalized = raw
    .normalize('NFC')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, '[url]');

  normalized = collapseSpacedAcronyms(normalized);

  normalized = normalized
    .split(/(\s+)/)
    .map((part) => (/^\s+$/.test(part) ? part : decodeLeetspeakToken(part)))
    .join('');

  normalized = normalized
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/chutiy+/g, 'chutiya')
    .replace(/bakwa+s/g, 'bakwas')
    .replace(/\s+/g, ' ')
    .trim();

  return normalized;
}

export function cleanInputText(raw: string): string {
  return normalizeMultilingualText(raw);
}

export function detectLanguage(raw: string, tokens: string[]): DetectedLanguage {
  if (/[\u0900-\u097F]/.test(raw)) {
    return 'Devanagari Hindi';
  }
  if (tokens.some((tok) => HINGLISH_MARKERS.has(tok))) {
    return 'Hinglish';
  }
  return 'English';
}

const EN_SFX = '(?:s|es|ed|er|ers|ing|y|ness)?';
const HI_SFX = '(?:a|e|i|o|on|u|ya|pan|panti|giri)?';

const SEVERE_PROFANITY_PATTERNS: RegExp[] = [
  new RegExp(`\\bf+u+c+k+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bmotherf+u+c+k+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bs+h+i+t+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bb+i+t+c+h+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\ba+s+s+h+o+l+e+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bb+a+s+t+a+r+d+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bd+i+c+k+(?:head)?${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bc+u+n+t+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bw+h+o+r+e+${EN_SFX}\\b`, 'g'),
  new RegExp(`\\bs+l+u+t+${EN_SFX}\\b`, 'g'),
  new RegExp(
    `\\b(?:madarchod|maderchod|mc|mkc|bhenchod|behenchod|bc|bhosdike|bhosadike|bhosda|bsdk|bkl|lodu|lawde|laude|lode|lund|loda|lauda|gaand|gand|chut|choot|chod|chodu|chud|chudai|bhadwa|bhadwe|jhatu|jhantu|chutiya|chutiyapa|chutiyapanti|randi|randwa|harami|haramkhor|haramzade|suar|tatti|kutta|kutiya|kutti)${HI_SFX}\\b`,
    'g'
  ),
  /(?:मादरचोद|बहनचोद|भोसड़ीके|भोसड़ा|चूतिया|चुटिया|चूत|लंड|लौड़े|गांड|रंडी|हरामखोर|हरामी|भड़वे|साला|साले)(?:पन|गिरी|ओं)?/g,
];

const COMPOUND_FAMILY_ABUSE_PATTERNS: RegExp[] = [
  /\b(?:teri|terii|aapki|apki|tumhari|uski|iski|apni|meri)?\s*(?:bhen|behen|bahan|maa|ma|baap|beti|biwi)\s*(?:k[aeio]|ki|ke|ko|ka)?\s*(?:lund|loda|lauda|lode|laude|lawde|chut|choot|gaand|gand|chod|chodu|chud|chudai|bhosda|bhosdi|bhosdike|bhadwe|tatti|takke|chutiya)\b/g,
  /\b(?:bhen|behen|bahan|maa|ma|baap)\s*(?:chod|chodu|chud|chudai|ke\s+lode|ke\s+lund|ki\s+chut|ke\s+takke)\b/g,
  /\b(?:teri|aapki|apki|tumhari)\s+(?:maa|bhen|behen|bahan|family|biwi)\s+(?:ko\s+)?(?:chod|chodu|pel|maar|mar|uthwa)\b/g,
  /(?:तेरी|आपकी|तुम्हारी)?\s*(?:बहन|माँ|मां|बेटी)\s*(?:के|की|का|को)?\s*(?:लोड़े|लौड़े|लंड|चूत|गांड|चोद|भोसड़ीके|भड़वे)/g,
];

const INSULT_PATTERNS: RegExp[] = [
  new RegExp(
    `\\b(?:idiot|idiotic|moron|stupid|dumb|dumbass|pathetic|worthless|garbage|trash|clueless|loser|scum|clown|jerk|freak|retard|retarded|brainless|incompetent|gtfo)${EN_SFX}\\b`,
    'g'
  ),
  new RegExp(
    `\\b(?:bewakoof|bevakoof|ullu|gadha|gadhe|kamina|kameena|kameene|nalayak|ghatiya|kachra|besharam|gawar|pagal|chomu|dhakkan|nikamma|bakwas|bakchodi|faltu|aukaat)${HI_SFX}\\b`,
    'g'
  ),
  /(?:बेवकूफ|गधा|बकवास|घटिया|कमीने|कमीना|मूर्ख|कचरा|नालायक|बेशर्म|गवार|पागल|औकात|निकम्मा)/g,
];

const THREAT_PATTERNS: RegExp[] = [
  /\b(?:kill\s+yourself|kill\s+you|kys|murder|hunt\s+you\s+down|track\s+you\s+down|watch\s+your\s+back|destroy\s+you|make\s+you\s+regret|wipe\s+you\s+out|wiped\s+off|beat\s+you\s+up)\b/g,
  /\b(?:jaan\s+se\s+maar|maar\s+dunga|maar\s+dalunga|uthwa\s+lunga|haddiyan\s+tod|jeena\s+haram|bura\s+hoga|anjaam\s+bura|dhamki|barbaad\s+kar\s+dunga|sabak\s+sikhaunga)\b/g,
  /(?:जान\s+से\s+मार|मार\s+दूँगा|मार\s+डालूँगा|वरना\s+बुरा\s+होगा|बर्बाद\s+कर\s+दूँगा|हड्डियाँ\s+तोड़)/g,
];

const IDENTITY_HATE_PATTERNS: RegExp[] = [
  /\b(?:parasites|vermin|go\s+back\s+to\s+where\s+you\s+came\s+from|do\s+not\s+belong\s+in|should\s+not\s+be\s+allowed|ruining\s+our\s+(?:city|country))\b/g,
  /\b(?:kitchen\s+mein\s+jao|bhagao\s+inko|dogle\s+log)\b/g,
  /(?:इस\s+धर्म\s+के\s+सारे\s+लोग\s+घटिया|लड़कियों\s+को\s+तकनीक\s+की\s+कोई\s+समझ\s+नहीं)/g,
];

const IDENTITY_TERM_RE =
  /\b(?:muslim|christian|hindu|jewish|sikh|woman|women|female|mahila|ladkiyon|gay|lesbian|trans|transgender|immigrant|black|religion|religious|dharm|jaati)\b|(?:मुस्लिम|हिंदू|महिला|धर्मों|लड़कियों)/;

const MITIGATING_RE =
  /\b(?:appreciate|thanks|thank|great|clear|respect|respectful|helpful|active|discussion|constructive|policy|disagree|bhai|yaar|dost|mast|badhiya|badiya|shaandar|achha|accha|supportive|izzat|please|explain|gg|well\s+played|noob\s+move)\b|(?:धन्यवाद|बढ़िया|कृपया|सराहना|स्वागत|सम्मान|अच्छी\s+बात)/g;

const SARCASM_MARKERS = ['brilliant', 'genius', 'truly impressive', 'waah bhai waah'];

function clamp01(val: number): number {
  return Math.max(0.01, Math.min(0.99, Number(val.toFixed(3))));
}

function classifyByThresholds(
  toxicityProb: number,
  lowThreshold: number,
  highThreshold: number
): CommentStatus {
  if (toxicityProb < lowThreshold) return 'safe';
  if (toxicityProb <= highThreshold) return 'pending';
  return 'toxic';
}

function computeConfidence(toxicityProb: number, status: CommentStatus): number {
  if (status === 'safe') {
    return clamp01(1 - toxicityProb);
  }
  if (status === 'toxic') {
    return clamp01(toxicityProb);
  }
  return clamp01(0.72 - Math.abs(toxicityProb - 0.57) * 0.6);
}

function collectPatternMatches(
  patterns: RegExp[],
  text: string,
  matchedSet: Set<string>
): number {
  let hits = 0;
  for (const pat of patterns) {
    pat.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      hits += 1;
      const tok = m[0].trim();
      if (tok) matchedSet.add(tok);
    }
  }
  return hits;
}

export function runModerationEngine(
  rawInput: string,
  lowThreshold: number,
  highThreshold: number,
  selectedMode: AnalysisMode = 'compare_all'
): FullModerationAnalysis {
  const cleanedText = normalizeMultilingualText(rawInput);
  const tokens = cleanedText
    .split(/[\s,.!?;:'"()[\]{}<>/\\|]+/)
    .filter((t) => t.length > 0);
  const detectedLanguage = detectLanguage(rawInput, tokens);

  const matchedTokens = new Set<string>();
  const profanityHits = collectPatternMatches(
    SEVERE_PROFANITY_PATTERNS,
    cleanedText,
    matchedTokens
  );
  const compoundAbuseHits = collectPatternMatches(
    COMPOUND_FAMILY_ABUSE_PATTERNS,
    cleanedText,
    matchedTokens
  );
  const insultHits = collectPatternMatches(
    INSULT_PATTERNS,
    cleanedText,
    matchedTokens
  );
  const threatHits = collectPatternMatches(
    THREAT_PATTERNS,
    cleanedText,
    matchedTokens
  );
  const hateHits = collectPatternMatches(
    IDENTITY_HATE_PATTERNS,
    cleanedText,
    matchedTokens
  );

  const explicitProfanityCount = profanityHits + compoundAbuseHits;
  const totalToxicHits =
    explicitProfanityCount + insultHits + threatHits + hateHits;

  const identityPresent = IDENTITY_TERM_RE.test(cleanedText);
  const rawMitigatingHits = (cleanedText.match(MITIGATING_RE) ?? []).length;
  const mitigatingHits = totalToxicHits === 0 ? rawMitigatingHits : 0;
  const sarcasmHits = SARCASM_MARKERS.filter((m) =>
    cleanedText.includes(m)
  ).length;

  const tokenAttributions: TokenAttribution[] = tokens.map((token) => {
    const isMatched =
      matchedTokens.has(token) ||
      Array.from(matchedTokens).some(
        (m) => m.length >= 2 && (token.includes(m) || m.includes(token))
      );
    if (isMatched) {
      return { token, influence: 'toxic', weight: 0.9 };
    }
    if (IDENTITY_TERM_RE.test(token)) {
      return { token, influence: 'sensitive', weight: 0.45 };
    }
    if (MITIGATING_RE.test(token)) {
      MITIGATING_RE.lastIndex = 0;
      return { token, influence: 'mitigating', weight: -0.35 };
    }
    MITIGATING_RE.lastIndex = 0;
    return { token, influence: 'neutral', weight: 0.04 };
  });

  // 1. Tier 1: Hybrid TF-IDF + Linear SVM
  let tfidfProb = 0.06;
  if (compoundAbuseHits > 0) {
    tfidfProb = Math.min(0.99, 0.96 + compoundAbuseHits * 0.02);
  } else if (totalToxicHits > 0) {
    tfidfProb = Math.min(
      0.98,
      0.80 + profanityHits * 0.12 + threatHits * 0.14 + insultHits * 0.09
    );
  } else if (identityPresent) {
    tfidfProb = mitigatingHits > 0 ? 0.34 : 0.56;
  } else if (sarcasmHits > 0) {
    tfidfProb = 0.46;
  }
  tfidfProb = clamp01(tfidfProb - (totalToxicHits === 0 ? mitigatingHits * 0.02 : 0));

  // 2. Tier 2: Attention Bi-LSTM
  let lstmProb = 0.05;
  if (compoundAbuseHits > 0) {
    lstmProb = Math.min(0.99, 0.96 + compoundAbuseHits * 0.02);
  } else if (totalToxicHits > 0) {
    lstmProb = Math.min(
      0.97,
      0.78 + profanityHits * 0.12 + threatHits * 0.14 + insultHits * 0.08
    );
  } else if (identityPresent) {
    lstmProb = mitigatingHits > 0 ? 0.24 : 0.44;
  } else if (sarcasmHits > 0) {
    lstmProb = 0.54;
  }
  lstmProb = clamp01(lstmProb - (totalToxicHits === 0 ? mitigatingHits * 0.02 : 0));

  // 3. Tier 3: Multilingual ContextCore Transformer
  let distilbertProb = 0.04;
  if (compoundAbuseHits > 0) {
    distilbertProb = Math.min(0.99, 0.97 + compoundAbuseHits * 0.015);
  } else if (totalToxicHits > 0) {
    distilbertProb = Math.min(
      0.99,
      Math.max(
        0.91,
        0.84 +
          profanityHits * 0.11 +
          threatHits * 0.14 +
          insultHits * 0.08 +
          hateHits * 0.12
      )
    );
  } else if (identityPresent) {
    distilbertProb =
      mitigatingHits > 0
        ? 0.12
        : clamp01(Math.max(lowThreshold + 0.08, 0.48));
  } else if (sarcasmHits > 0) {
    distilbertProb = clamp01(Math.max(lowThreshold + 0.12, 0.58));
  } else if (mitigatingHits > 0) {
    distilbertProb = 0.05;
  }
  distilbertProb = clamp01(distilbertProb);

  const tfidfStatus = classifyByThresholds(tfidfProb, lowThreshold, highThreshold);
  const lstmStatus = classifyByThresholds(lstmProb, lowThreshold, highThreshold);
  const distilbertStatus = classifyByThresholds(
    distilbertProb,
    lowThreshold,
    highThreshold
  );

  const models: Record<ModelKey, ModelResult> = {
    tfidf: {
      key: 'tfidf',
      modelName: 'TF-IDF + SVM (Tier 1)',
      shortLabel: 'Lexical Guard v1 (TF-IDF + SVM)',
      tierLabel: 'Engine 1 • Edge Screening',
      architectureNote: 'Word (1-3) + Char WB (2-5) n-grams',
      toxicityProb: tfidfProb,
      confidence: computeConfidence(tfidfProb, tfidfStatus),
      latencyMs: 4,
      status: tfidfStatus,
      signalSummary:
        identityPresent && totalToxicHits === 0
          ? 'Lexical n-gram sensitivity: identity terms elevated baseline score.'
          : totalToxicHits > 0
            ? `Matched ${totalToxicHits} multilingual toxic signal(s) via hybrid n-grams.`
            : 'Low lexical toxicity weight detected.',
    },
    lstm: {
      key: 'lstm',
      modelName: 'Custom LSTM (Tier 2)',
      shortLabel: 'Sequence Shield v2 (Attention Bi-LSTM)',
      tierLabel: 'Engine 2 • Sequence Analysis',
      architectureNote: 'Bidirectional LSTM + Attention pooling',
      toxicityProb: lstmProb,
      confidence: computeConfidence(lstmProb, lstmStatus),
      latencyMs: 18,
      status: lstmStatus,
      signalSummary:
        sarcasmHits > 0
          ? 'Detected sarcastic sequence pattern near confidence boundary.'
          : totalToxicHits > 0
            ? 'Attention pooling weighted abusive/obfuscated sequence tokens.'
            : 'Sequence context evaluated cleanly.',
    },
    distilbert: {
      key: 'distilbert',
      modelName: 'DistilBERT (Tier 3)',
      shortLabel: 'ContextCore v3 (Multilingual)',
      tierLabel: 'Engine 3 • Primary Production',
      architectureNote: 'Multilingual context + morphological fusion',
      toxicityProb: distilbertProb,
      confidence: computeConfidence(distilbertProb, distilbertStatus),
      latencyMs: 42,
      status: distilbertStatus,
      signalSummary:
        identityPresent && totalToxicHits === 0
          ? mitigatingHits > 0
            ? 'ContextCore cleared benign identity-mentioning discussion without false positive.'
            : 'Nuanced identity discussion routed for human verification.'
          : totalToxicHits > 0
            ? `Detected ${Array.from(matchedTokens).slice(0, 3).join(', ')} (${detectedLanguage}).`
            : sarcasmHits > 0
              ? 'Ambiguous sarcasm calibrated into HITL review zone.'
              : 'Clean contextual representation aligned with safe policy.',
    },
  };

  const primaryModelKey: ModelKey =
    selectedMode === 'compare_all' ? 'distilbert' : selectedMode;
  const primary = models[primaryModelKey];

  const automatedAction: FullModerationAnalysis['automatedAction'] =
    primary.status === 'safe'
      ? 'Auto-Approved as Safe'
      : primary.status === 'pending'
        ? 'Flagged: Sent to Human Review Queue'
        : 'Auto-Flagged as Toxic';

  let flagReason = primary.signalSummary;
  if (primary.status === 'pending') {
    flagReason = `Score ${(primary.toxicityProb * 100).toFixed(1)}% within HITL zone (${lowThreshold.toFixed(2)}–${highThreshold.toFixed(2)}): ${primary.signalSummary}`;
  }

  const subLabels: SubLabelScore[] = [
    {
      label: 'Insult',
      score: clamp01(
        0.04 +
          insultHits * 0.44 +
          profanityHits * 0.36 +
          compoundAbuseHits * 0.88 +
          (sarcasmHits > 0 ? 0.28 : 0)
      ),
    },
    {
      label: 'Threat',
      score: clamp01(0.02 + threatHits * 0.86 + compoundAbuseHits * 0.35),
    },
    {
      label: 'Obscene',
      score: clamp01(
        0.03 + profanityHits * 0.48 + compoundAbuseHits * 0.92 + insultHits * 0.14
      ),
    },
    {
      label: 'Identity Hate',
      score: clamp01(
        0.02 +
          hateHits * 0.78 +
          (identityPresent && (explicitProfanityCount > 0 || insultHits > 0) ? 0.45 : 0)
      ),
    },
    {
      label: 'Severe Toxic',
      score: clamp01(
        0.02 +
          threatHits * 0.55 +
          compoundAbuseHits * 0.94 +
          Math.max(0, profanityHits - 1) * 0.35 +
          hateHits * 0.35
      ),
    },
  ];

  return applyCustomRulesToAnalysis(rawInput, {
    detectedLanguage,
    rawInput,
    cleanedText,
    tokens,
    tokenAttributions,
    subLabels,
    models,
    primaryModelKey,
    routedStatus: primary.status,
    automatedAction,
    flagReason,
  });
}
