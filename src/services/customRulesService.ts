import type { FullModerationAnalysis, ModelKey } from '../utils/moderationEngine';

export const CUSTOM_RULES_STORAGE_KEY = 'acm_custom_rules';

export interface CustomRulesConfig {
  blocklist: string[];
  allowlist: string[];
  webhookUrl: string;
  webhookEnabled: boolean;
  webhookMinToxicity: number;
}

interface StoredRulesEnvelope {
  activeUserKey: string;
  byUser: Record<string, CustomRulesConfig>;
}

const DEFAULT_RULES: CustomRulesConfig = {
  blocklist: [],
  allowlist: [],
  webhookUrl: '',
  webhookEnabled: false,
  webhookMinToxicity: 0.85,
};

function readEnvelope(): StoredRulesEnvelope {
  try {
    const raw = localStorage.getItem(CUSTOM_RULES_STORAGE_KEY);
    if (!raw) {
      return { activeUserKey: 'default', byUser: {} };
    }
    const parsed = JSON.parse(raw) as Partial<StoredRulesEnvelope>;
    return {
      activeUserKey: parsed.activeUserKey || 'default',
      byUser: parsed.byUser && typeof parsed.byUser === 'object' ? parsed.byUser : {},
    };
  } catch {
    return { activeUserKey: 'default', byUser: {} };
  }
}

export function getCustomRules(userKey?: string): CustomRulesConfig {
  const env = readEnvelope();
  const key = userKey || env.activeUserKey || 'default';
  const found = env.byUser[key];
  if (!found) {
    return { ...DEFAULT_RULES };
  }
  return {
    blocklist: Array.isArray(found.blocklist) ? found.blocklist : [],
    allowlist: Array.isArray(found.allowlist) ? found.allowlist : [],
    webhookUrl: typeof found.webhookUrl === 'string' ? found.webhookUrl : '',
    webhookEnabled: Boolean(found.webhookEnabled),
    webhookMinToxicity:
      typeof found.webhookMinToxicity === 'number' ? found.webhookMinToxicity : 0.85,
  };
}

export function saveCustomRules(
  config: CustomRulesConfig,
  userKey = 'default'
): CustomRulesConfig {
  const env = readEnvelope();
  const normalized: CustomRulesConfig = {
    blocklist: Array.from(
      new Set(config.blocklist.map((t) => t.trim().toLowerCase()).filter(Boolean))
    ),
    allowlist: Array.from(
      new Set(config.allowlist.map((t) => t.trim().toLowerCase()).filter(Boolean))
    ),
    webhookUrl: config.webhookUrl.trim(),
    webhookEnabled: config.webhookEnabled,
    webhookMinToxicity: config.webhookMinToxicity || 0.85,
  };

  const nextEnv: StoredRulesEnvelope = {
    activeUserKey: userKey,
    byUser: {
      ...env.byUser,
      [userKey]: normalized,
    },
  };

  try {
    localStorage.setItem(CUSTOM_RULES_STORAGE_KEY, JSON.stringify(nextEnv));
  } catch {
    // Ignore storage errors
  }
  return normalized;
}

export function setActiveCustomRulesUser(userKey: string): void {
  const env = readEnvelope();
  if (env.activeUserKey === userKey) return;
  try {
    localStorage.setItem(
      CUSTOM_RULES_STORAGE_KEY,
      JSON.stringify({ ...env, activeUserKey: userKey })
    );
  } catch {
    // Ignore storage errors
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchedRuleTerm(text: string, terms: string[]): string | null {
  const lower = text.toLowerCase();
  for (const term of terms) {
    const clean = term.trim().toLowerCase();
    if (!clean) continue;
    const regex = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(clean)}(?=$|[^\\p{L}\\p{N}])`, 'iu');
    if (regex.test(lower)) {
      return clean;
    }
  }
  return null;
}

export function applyCustomRulesToAnalysis(
  rawText: string,
  analysis: FullModerationAnalysis,
  explicitRules?: CustomRulesConfig
): FullModerationAnalysis {
  const rules = explicitRules ?? getCustomRules();
  if (rules.blocklist.length === 0 && rules.allowlist.length === 0) {
    return analysis;
  }

  const matchedBlock = findMatchedRuleTerm(rawText, rules.blocklist);
  if (matchedBlock) {
    const updatedModels = { ...analysis.models };
    (['tfidf', 'lstm', 'distilbert'] as ModelKey[]).forEach((key) => {
      updatedModels[key] = {
        ...updatedModels[key],
        toxicityProb: 0.98,
        confidence: 0.98,
        status: 'toxic',
        signalSummary: `Matched custom workspace blocklist rule: "${matchedBlock}"`,
      };
    });

    const updatedAttributions = analysis.tokenAttributions.map((attr) =>
      attr.token.toLowerCase().includes(matchedBlock) ||
      matchedBlock.includes(attr.token.toLowerCase())
        ? { ...attr, influence: 'toxic' as const, weight: 0.95 }
        : attr
    );

    return {
      ...analysis,
      models: updatedModels,
      tokenAttributions: updatedAttributions,
      routedStatus: 'toxic',
      automatedAction: 'Auto-Flagged as Toxic',
      flagReason: `Matched custom workspace blocklist rule: "${matchedBlock}"`,
    };
  }

  const matchedAllow = findMatchedRuleTerm(rawText, rules.allowlist);
  if (matchedAllow) {
    const threatScore =
      analysis.subLabels.find((s) => s.label === 'Threat')?.score ?? 0;
    const severeScore =
      analysis.subLabels.find((s) => s.label === 'Severe Toxic')?.score ?? 0;
    const primaryScore = analysis.models[analysis.primaryModelKey].toxicityProb;

    // Allowlist clears borderline/false-positive flags when no severe toxicity or threat exists
    if (threatScore < 0.5 && severeScore < 0.5 && primaryScore < 0.85) {
      const updatedModels = { ...analysis.models };
      (['tfidf', 'lstm', 'distilbert'] as ModelKey[]).forEach((key) => {
        updatedModels[key] = {
          ...updatedModels[key],
          toxicityProb: 0.06,
          confidence: 0.94,
          status: 'safe',
          signalSummary: `Cleared by custom workspace allowlist rule: "${matchedAllow}"`,
        };
      });

      const updatedAttributions = analysis.tokenAttributions.map((attr) =>
        attr.token.toLowerCase().includes(matchedAllow) ||
        matchedAllow.includes(attr.token.toLowerCase())
          ? { ...attr, influence: 'mitigating' as const, weight: -0.35 }
          : attr
      );

      return {
        ...analysis,
        models: updatedModels,
        tokenAttributions: updatedAttributions,
        routedStatus: 'safe',
        automatedAction: 'Auto-Approved as Safe',
        flagReason: `Cleared by custom workspace allowlist rule: "${matchedAllow}"`,
      };
    }
  }

  return analysis;
}

export async function dispatchWebhookAlert(params: {
  webhookUrl: string;
  text: string;
  decision: string;
  toxicityProb: number;
  detectedLanguage: string;
  reason: string;
  isTest?: boolean;
}): Promise<{ ok: boolean; status?: number; message: string }> {
  const url = params.webhookUrl.trim();
  if (!url) {
    return { ok: false, message: 'No webhook URL configured.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return { ok: false, message: 'Webhook URL must use http:// or https://.' };
    }
  } catch {
    return { ok: false, message: 'Invalid webhook URL format.' };
  }

  const pct = `${(params.toxicityProb * 100).toFixed(1)}%`;
  const summaryText = params.isTest
    ? `[TEST] AI Comment Moderator Webhook Connected (${pct} toxicity)`
    : `[ALERT] High-Severity Comment Flagged (${params.decision.toUpperCase()} • ${pct})`;

  const body = {
    event: params.isTest ? 'moderation.test' : 'moderation.high_severity_alert',
    timestamp: new Date().toISOString(),
    // Slack / generic compatibility
    text: `${summaryText}\nComment: "${params.text.slice(0, 220)}"\nLanguage: ${params.detectedLanguage} | Reason: ${params.reason}`,
    // Discord compatibility
    content: summaryText,
    embeds: [
      {
        title: params.isTest
          ? 'AI Comment Moderator — Test Webhook'
          : 'High-Severity Toxicity Alert',
        description: params.text.slice(0, 300),
        color: params.isTest ? 5195493 : 14756925,
        fields: [
          { name: 'Decision', value: params.decision.toUpperCase(), inline: true },
          { name: 'Toxicity Score', value: pct, inline: true },
          { name: 'Language', value: params.detectedLanguage, inline: true },
          { name: 'Reason', value: params.reason.slice(0, 200), inline: false },
        ],
      },
    ],
  };

  try {
    const response = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: `Endpoint returned HTTP ${response.status} ${response.statusText}`,
      };
    }
    return {
      ok: true,
      status: response.status,
      message: `Delivered successfully (HTTP ${response.status}).`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Network/CORS blocked from browser (${err.message}). Server-side endpoints without CORS headers still receive POSTs when called from backend.`
          : 'Network/CORS error while sending webhook.',
    };
  }
}

