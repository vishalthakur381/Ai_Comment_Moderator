import type { CommentStatus } from '../context/ModerationContext';
import { applyCustomRulesToAnalysis } from './customRulesService';
import {
  runModerationEngine,
  type AnalysisMode,
  type DetectedLanguage,
  type FullModerationAnalysis,
  type ModelKey,
  type SubLabelScore,
  type TokenAttribution,
} from '../utils/moderationEngine';

export const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:8000' : '')
).replace(/\/$/, '');

export interface BackendHealthResult {
  connected: boolean;
  device?: string;
  loadedArtifacts?: string[];
}

interface BackendPredictResponse {
  detected_language?: DetectedLanguage;
  cleaned_text: string;
  tokens: string[];
  token_attributions: TokenAttribution[];
  sub_labels: SubLabelScore[];
  routed_decision: 'safe' | 'review' | 'toxic';
  models: {
    tfidf: {
      toxicity_prob: number;
      latency_ms: number;
      status: 'safe' | 'review' | 'toxic';
    };
    lstm: {
      toxicity_prob: number;
      latency_ms: number;
      status: 'safe' | 'review' | 'toxic';
    };
    distilbert: {
      toxicity_prob: number;
      latency_ms: number;
      status: 'safe' | 'review' | 'toxic';
    };
  };
}

function mapDecisionToStatus(decision: 'safe' | 'review' | 'toxic'): CommentStatus {
  if (decision === 'review') return 'pending';
  return decision;
}

function computeCalibratedConfidence(prob: number, status: CommentStatus): number {
  if (status === 'safe') return Number(Math.max(0.01, Math.min(0.99, 1 - prob)).toFixed(3));
  if (status === 'toxic') return Number(Math.max(0.01, Math.min(0.99, prob)).toFixed(3));
  return Number(Math.max(0.45, Math.min(0.74, 0.72 - Math.abs(prob - 0.57) * 0.6)).toFixed(3));
}

export async function checkBackendHealth(): Promise<BackendHealthResult> {
  if (!API_BASE_URL) {
    return { connected: false };
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1500);

  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) {
      return { connected: false };
    }
    const data = (await response.json()) as {
      status?: string;
      device?: string;
      loaded_artifacts?: string[];
    };
    return {
      connected: data.status === 'ok',
      device: data.device,
      loadedArtifacts: data.loaded_artifacts ?? [],
    };
  } catch {
    return { connected: false };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function predictWithFallback(params: {
  text: string;
  lowerBound: number;
  upperBound: number;
  selectedMode: AnalysisMode;
  preferBackend: boolean;
}): Promise<{ analysis: FullModerationAnalysis; source: 'python_api' | 'browser_engine' }> {
  const { text, lowerBound, upperBound, selectedMode, preferBackend } = params;
  const fallback = runModerationEngine(text, lowerBound, upperBound, selectedMode);

  if (!preferBackend || !API_BASE_URL || !text.trim()) {
    return { analysis: fallback, source: 'browser_engine' };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);

  try {
    const response = await fetch(`${API_BASE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        lower_bound: lowerBound,
        upper_bound: upperBound,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { analysis: fallback, source: 'browser_engine' };
    }

    const payload = (await response.json()) as BackendPredictResponse;
    const primaryKey: ModelKey =
      selectedMode === 'compare_all' ? 'distilbert' : selectedMode;

    const tfidfStatus = mapDecisionToStatus(payload.models.tfidf.status);
    const lstmStatus = mapDecisionToStatus(payload.models.lstm.status);
    const bertStatus = mapDecisionToStatus(payload.models.distilbert.status);

    const models: FullModerationAnalysis['models'] = {
      tfidf: {
        ...fallback.models.tfidf,
        toxicityProb: payload.models.tfidf.toxicity_prob,
        confidence: computeCalibratedConfidence(
          payload.models.tfidf.toxicity_prob,
          tfidfStatus
        ),
        latencyMs: payload.models.tfidf.latency_ms,
        status: tfidfStatus,
      },
      lstm: {
        ...fallback.models.lstm,
        toxicityProb: payload.models.lstm.toxicity_prob,
        confidence: computeCalibratedConfidence(
          payload.models.lstm.toxicity_prob,
          lstmStatus
        ),
        latencyMs: payload.models.lstm.latency_ms,
        status: lstmStatus,
      },
      distilbert: {
        ...fallback.models.distilbert,
        toxicityProb: payload.models.distilbert.toxicity_prob,
        confidence: computeCalibratedConfidence(
          payload.models.distilbert.toxicity_prob,
          bertStatus
        ),
        latencyMs: payload.models.distilbert.latency_ms,
        status: bertStatus,
      },
    };

    const primary = models[primaryKey];
    const automatedAction: FullModerationAnalysis['automatedAction'] =
      primary.status === 'safe'
        ? 'Auto-Approved as Safe'
        : primary.status === 'pending'
          ? 'Flagged: Sent to Human Review Queue'
          : 'Auto-Flagged as Toxic';

    const analysis: FullModerationAnalysis = {
      detectedLanguage: payload.detected_language ?? fallback.detectedLanguage,
      rawInput: text,
      cleanedText: payload.cleaned_text,
      tokens: payload.tokens,
      tokenAttributions: payload.token_attributions,
      subLabels: payload.sub_labels,
      models,
      primaryModelKey: primaryKey,
      routedStatus: primary.status,
      automatedAction,
      flagReason:
        primary.status === 'pending'
          ? `Python ML API routed score ${(primary.toxicityProb * 100).toFixed(1)}% within HITL zone (${lowerBound.toFixed(2)}–${upperBound.toFixed(2)}).`
          : fallback.flagReason,
    };

    return {
      analysis: applyCustomRulesToAnalysis(text, analysis),
      source: 'python_api',
    };
  } catch {
    return { analysis: fallback, source: 'browser_engine' };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchBackendMetrics(): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch(`${API_BASE_URL}/metrics`, {
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

