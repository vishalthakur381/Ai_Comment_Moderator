import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { checkBackendHealth } from '../services/mlApiClient';
import {
  dispatchWebhookAlert,
  getCustomRules,
} from '../services/customRulesService';
import type { DetectedLanguage } from '../utils/moderationEngine';

export type CommentStatus = 'pending' | 'safe' | 'toxic';

export type ActiveModelId = 'tfidf-svm' | 'custom-bilstm' | 'distilbert-v3';

export interface ActiveModelMeta {
  id: ActiveModelId;
  name: string;
  shortName: string;
  version: string;
  architecture: string;
  latencyMs: number;
  macroF1: number;
  prAuc: number;
  fpr: string;
}

export const ACTIVE_MODELS_CATALOG: Record<ActiveModelId, ActiveModelMeta> = {
  'tfidf-svm': {
    id: 'tfidf-svm',
    name: 'Lexical Guard v1',
    shortName: 'Lexical Guard v1',
    version: 'v1.4',
    architecture: 'Hybrid TF-IDF (Word 1-3 + Char 2-5) + Calibrated Linear SVM',
    latencyMs: 4,
    macroF1: 0.761,
    prAuc: 0.739,
    fpr: '19.6%',
  },
  'custom-bilstm': {
    id: 'custom-bilstm',
    name: 'Sequence Shield v2',
    shortName: 'Sequence Shield v2',
    version: 'v2.1',
    architecture: 'PyTorch Deep Bi-LSTM + Additive Attention Pooling',
    latencyMs: 18,
    macroF1: 0.812,
    prAuc: 0.804,
    fpr: '11.8%',
  },
  'distilbert-v3': {
    id: 'distilbert-v3',
    name: 'ContextCore Transformer v3',
    shortName: 'ContextCore Transformer v3',
    version: 'v3.2',
    architecture: 'Fine-Tuned Multilingual DistilBERT + HITL Calibration',
    latencyMs: 42,
    macroF1: 0.886,
    prAuc: 0.892,
    fpr: '4.4%',
  },
};

export interface PolicyGuardrails {
  autoEscalateIdentity: boolean;
  strictHinglishShield: boolean;
  seniorReviewOnThreats: boolean;
}

export interface ModerationItem {
  id: string;
  text: string;
  modelUsed: 'DistilBERT (Tier 3)' | 'Custom LSTM (Tier 2)' | 'TF-IDF + SVM (Tier 1)';
  confidence: number; // 0 to 1
  status: CommentStatus;
  flagReason: string;
  language?: DetectedLanguage;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ModerationStats {
  totalAnalyzed: number;
  safeCount: number;
  safeRate: number;
  pendingCount: number;
  toxicCount: number;
}

interface ModerationContextValue {
  items: ModerationItem[];
  stats: ModerationStats;
  lowThreshold: number;
  highThreshold: number;
  setConfidenceBounds: (low: number, high: number) => void;
  resolveItem: (id: string, decision: 'safe' | 'toxic', reviewerName: string) => void;
  addAnalyzedItem: (item: Omit<ModerationItem, 'id' | 'createdAt'>) => void;
  clearHistory: () => void;
  activeModelId: ActiveModelId;
  setActiveModelId: (id: ActiveModelId) => void;
  activeModelMeta: ActiveModelMeta;
  policyGuardrails: PolicyGuardrails;
  setPolicyGuardrails: (next: PolicyGuardrails) => void;
  backendConnected: boolean;
  backendDevice: string | null;
  isCheckingBackend: boolean;
  refreshBackendStatus: () => Promise<boolean>;
}

const ITEMS_STORAGE_KEY = 'acm_moderation_history_v2';
const LEGACY_ITEMS_STORAGE_KEY = 'acm_moderation_items';
const THRESHOLD_STORAGE_KEY = 'acm_confidence_bounds';
const ACTIVE_MODEL_STORAGE_KEY = 'acm_active_model';
const POLICY_GUARDRAILS_KEY = 'acm_policy_guardrails';

const DEFAULT_GUARDRAILS: PolicyGuardrails = {
  autoEscalateIdentity: true,
  strictHinglishShield: true,
  seniorReviewOnThreats: true,
};

function readStoredItems(): ModerationItem[] {
  try {
    localStorage.removeItem(LEGACY_ITEMS_STORAGE_KEY);
    const raw = localStorage.getItem(ITEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredBounds(): { low: number; high: number } {
  try {
    const raw = localStorage.getItem(THRESHOLD_STORAGE_KEY);
    if (!raw) return { low: 0.4, high: 0.75 };
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.low === 'number' &&
      typeof parsed?.high === 'number' &&
      parsed.low < parsed.high
    ) {
      return { low: parsed.low, high: parsed.high };
    }
    return { low: 0.4, high: 0.75 };
  } catch {
    return { low: 0.4, high: 0.75 };
  }
}

function readStoredActiveModel(): ActiveModelId {
  try {
    const raw = localStorage.getItem(ACTIVE_MODEL_STORAGE_KEY);
    if (
      raw === 'tfidf-svm' ||
      raw === 'custom-bilstm' ||
      raw === 'distilbert-v3'
    ) {
      return raw;
    }
    return 'distilbert-v3';
  } catch {
    return 'distilbert-v3';
  }
}

function readStoredGuardrails(): PolicyGuardrails {
  try {
    const raw = localStorage.getItem(POLICY_GUARDRAILS_KEY);
    if (!raw) return DEFAULT_GUARDRAILS;
    const parsed = JSON.parse(raw) as Partial<PolicyGuardrails>;
    return {
      autoEscalateIdentity:
        typeof parsed.autoEscalateIdentity === 'boolean'
          ? parsed.autoEscalateIdentity
          : true,
      strictHinglishShield:
        typeof parsed.strictHinglishShield === 'boolean'
          ? parsed.strictHinglishShield
          : true,
      seniorReviewOnThreats:
        typeof parsed.seniorReviewOnThreats === 'boolean'
          ? parsed.seniorReviewOnThreats
          : true,
    };
  } catch {
    return DEFAULT_GUARDRAILS;
  }
}

const ModerationContext = createContext<ModerationContextValue | undefined>(
  undefined
);

export function ModerationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ModerationItem[]>(() => readStoredItems());
  const [bounds, setBounds] = useState<{ low: number; high: number }>(() =>
    readStoredBounds()
  );
  const [activeModelId, setActiveModelState] = useState<ActiveModelId>(() =>
    readStoredActiveModel()
  );
  const [policyGuardrails, setPolicyGuardrailsState] = useState<PolicyGuardrails>(
    () => readStoredGuardrails()
  );
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [backendDevice, setBackendDevice] = useState<string | null>(null);
  const [isCheckingBackend, setIsCheckingBackend] = useState<boolean>(false);

  const refreshBackendStatus = useCallback(async (): Promise<boolean> => {
    setIsCheckingBackend(true);
    const result = await checkBackendHealth();
    setBackendConnected(result.connected);
    setBackendDevice(result.device ?? null);
    setIsCheckingBackend(false);
    return result.connected;
  }, []);

  useEffect(() => {
    void refreshBackendStatus();
  }, [refreshBackendStatus]);

  const setActiveModelId = useCallback((id: ActiveModelId) => {
    setActiveModelState(id);
    try {
      localStorage.setItem(ACTIVE_MODEL_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setPolicyGuardrails = useCallback((next: PolicyGuardrails) => {
    setPolicyGuardrailsState(next);
    try {
      localStorage.setItem(POLICY_GUARDRAILS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activeModelMeta = ACTIVE_MODELS_CATALOG[activeModelId];

  const persistItems = (next: ModerationItem[]) => {
    setItems(next);
    localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(next));
  };

  const setConfidenceBounds = (low: number, high: number) => {
    const clampedLow = Math.max(0.2, Math.min(0.6, Number(low.toFixed(2))));
    const clampedHigh = Math.max(
      clampedLow + 0.1,
      Math.min(0.9, Number(high.toFixed(2)))
    );
    const next = { low: clampedLow, high: clampedHigh };
    setBounds(next);
    localStorage.setItem(THRESHOLD_STORAGE_KEY, JSON.stringify(next));
  };

  const resolveItem = (
    id: string,
    decision: 'safe' | 'toxic',
    reviewerName: string
  ) => {
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const next = items.map((item) =>
      item.id === id
        ? {
            ...item,
            status: decision,
            reviewedBy: reviewerName,
            reviewedAt: `Today at ${timestamp}`,
          }
        : item
    );
    persistItems(next);
  };

  const addAnalyzedItem = (newItem: Omit<ModerationItem, 'id' | 'createdAt'>) => {
    const created: ModerationItem = {
      ...newItem,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: 'Just now',
    };
    setItems((prev) => {
      const next = [created, ...prev];
      localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });

    const rules = getCustomRules();
    if (
      rules.webhookEnabled &&
      rules.webhookUrl &&
      (newItem.status === 'toxic' ||
        newItem.confidence >= rules.webhookMinToxicity)
    ) {
      void dispatchWebhookAlert({
        webhookUrl: rules.webhookUrl,
        text: newItem.text,
        decision: newItem.status,
        toxicityProb: newItem.confidence,
        detectedLanguage: newItem.language ?? 'Unknown',
        reason: newItem.flagReason,
      });
    }
  };

  const clearHistory = () => {
    setItems([]);
    localStorage.removeItem(ITEMS_STORAGE_KEY);
  };

  const stats = useMemo<ModerationStats>(() => {
    const totalAnalyzed = items.length;
    const safeCount = items.filter((i) => i.status === 'safe').length;
    const pendingCount = items.filter((i) => i.status === 'pending').length;
    const toxicCount = items.filter((i) => i.status === 'toxic').length;
    const safeRate =
      totalAnalyzed > 0 ? Math.round((safeCount / totalAnalyzed) * 100) : 0;

    return {
      totalAnalyzed,
      safeCount,
      safeRate,
      pendingCount,
      toxicCount,
    };
  }, [items]);

  return (
    <ModerationContext.Provider
      value={{
        items,
        stats,
        lowThreshold: bounds.low,
        highThreshold: bounds.high,
        setConfidenceBounds,
        resolveItem,
        addAnalyzedItem,
        clearHistory,
        activeModelId,
        setActiveModelId,
        activeModelMeta,
        policyGuardrails,
        setPolicyGuardrails,
        backendConnected,
        backendDevice,
        isCheckingBackend,
        refreshBackendStatus,
      }}
    >
      {children}
    </ModerationContext.Provider>
  );
}

export function useModeration() {
  const ctx = useContext(ModerationContext);
  if (!ctx) {
    throw new Error('useModeration must be used within a ModerationProvider');
  }
  return ctx;
}
