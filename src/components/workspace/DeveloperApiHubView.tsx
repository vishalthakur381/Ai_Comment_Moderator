import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Code2,
  Copy,
  KeyRound,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useModeration } from '../../context/ModerationContext';
import {
  generateUserApiKey,
  incrementKeyUsage,
  listUserApiKeys,
  revokeApiKey,
  type ApiKeyRecord,
} from '../../services/apiKeyService';
import { API_BASE_URL } from '../../services/mlApiClient';
import { EASE_LUXE } from '../../utils/motion';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

type SnippetLang = 'curl' | 'python' | 'nodejs';

const SAMPLE_PAYLOADS = [
  { label: 'Safe (EN)', text: 'Great walkthrough! Very helpful explanation.' },
  { label: 'Toxic (Hinglish)', text: 'Tu bilkul bekar aur pagal insaan hai' },
  { label: 'Toxic (Hindi)', text: 'तुम बहुत बेकार और घटिया हो' },
];

export function DeveloperApiHubView() {
  const { currentUser } = useAuth();
  const { activeModelMeta, lowThreshold, highThreshold, backendConnected } =
    useModeration();
  const { showToast } = useToast();

  const userId = currentUser?.id ?? 'anonymous';

  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<{
    keyName: string;
    rawKey: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live API Tester state
  const [testApiKey, setTestApiKey] = useState('');
  const [testText, setTestText] = useState(SAMPLE_PAYLOADS[1].text);
  const [testModel, setTestModel] = useState<
    'distilbert-v3' | 'custom-bilstm' | 'tfidf-svm'
  >(activeModelMeta.id);
  const [testingApi, setTestingApi] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: number;
    latencyMs: number;
    body: string;
  } | null>(null);

  // Reference Manual snippet tab
  const [snippetLang, setSnippetLang] = useState<SnippetLang>('curl');

  const refreshKeys = useCallback(async () => {
    setLoadingKeys(true);
    try {
      const records = await listUserApiKeys(userId);
      setKeys(records);
    } finally {
      setLoadingKeys(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshKeys();
  }, [refreshKeys]);

  const handleCopy = async (text: string, id: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast({
        title: `${label} copied`,
        variant: 'safe',
      });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      showToast({
        title: 'Clipboard blocked',
        description: 'Select and copy the value manually.',
        variant: 'review',
      });
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyName.trim();
    if (!trimmed) {
      showToast({
        title: 'Enter a key name',
        description: 'e.g. Production Backend or Discord Bot',
        variant: 'review',
      });
      return;
    }
    setCreatingKey(true);
    try {
      const { record, rawKey } = await generateUserApiKey(userId, trimmed);
      setKeys((prev) => [record, ...prev]);
      setRevealedSecret({ keyName: record.key_name, rawKey });
      setTestApiKey(rawKey);
      setNewKeyName('');
      showToast({
        title: 'API key generated',
        description: 'Copy your secret key now — it will only be shown once.',
        variant: 'safe',
      });
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (record: ApiKeyRecord) => {
    const updated = await revokeApiKey(record.id, userId);
    setKeys(updated);
    showToast({
      title: 'API key revoked',
      description: `${record.key_name} (${record.key_prefix}...) can no longer authenticate.`,
      variant: 'toxic',
    });
  };

  const handleRunLiveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = testApiKey.trim();
    if (!token) {
      showToast({
        title: 'Paste a Bearer API key',
        description: 'Generate a key above or paste an existing acm_live_ key.',
        variant: 'review',
      });
      return;
    }
    if (!testText.trim()) {
      showToast({
        title: 'Enter comment text',
        variant: 'review',
      });
      return;
    }

    setTestingApi(true);
    const t0 = performance.now();
    try {
      const response = await fetch(`${API_BASE_URL}/v1/moderate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: testText.trim(),
          model: testModel,
          lower_bound: lowThreshold,
          upper_bound: highThreshold,
        }),
      });
      const elapsed = Math.round(performance.now() - t0);
      const rawText = await response.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep rawText if non-JSON
      }

      setTestResult({
        status: response.status,
        latencyMs: elapsed,
        body: formatted,
      });

      if (response.ok) {
        const matched = keys.find(
          (k) => k.is_active && token.startsWith(k.key_prefix)
        );
        if (matched) {
          await incrementKeyUsage(matched.key_hash);
          setKeys((prev) =>
            prev.map((k) =>
              k.id === matched.id
                ? { ...k, requests_count: k.requests_count + 1 }
                : k
            )
          );
        }
      }
    } catch (err) {
      const elapsed = Math.round(performance.now() - t0);
      setTestResult({
        status: 0,
        latencyMs: elapsed,
        body: JSON.stringify(
          {
            error: 'NetworkError',
            detail:
              err instanceof Error
                ? err.message
                : 'Could not reach FastAPI backend at ' + API_BASE_URL,
          },
          null,
          2
        ),
      });
    } finally {
      setTestingApi(false);
    }
  };

  const activeExampleKey = useMemo(() => {
    if (revealedSecret?.rawKey) return revealedSecret.rawKey;
    const active = keys.find((k) => k.is_active);
    if (active) return `${active.key_prefix}••••••••••••••••••••••••`;
    return 'acm_live_YOUR_SECRET_API_KEY';
  }, [keys, revealedSecret]);

  const snippets = useMemo<Record<SnippetLang, string>>(() => {
    const endpoint = `${API_BASE_URL}/v1/moderate`;
    return {
      curl: `curl -X POST "${endpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${activeExampleKey}" \\
  -d '{
    "text": "Tu bilkul bekar aur pagal insaan hai",
    "model": "${testModel}",
    "lower_bound": ${lowThreshold.toFixed(2)},
    "upper_bound": ${highThreshold.toFixed(2)}
  }'`,
      python: `import requests

response = requests.post(
    "${endpoint}",
    headers={
        "Authorization": "Bearer ${activeExampleKey}",
        "Content-Type": "application/json",
    },
    json={
        "text": "Tu bilkul bekar aur pagal insaan hai",
        "model": "${testModel}",
        "lower_bound": ${lowThreshold.toFixed(2)},
        "upper_bound": ${highThreshold.toFixed(2)},
    },
    timeout=10,
)
print(response.status_code, response.json())`,
      nodejs: `const response = await fetch("${endpoint}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer ${activeExampleKey}",
  },
  body: JSON.stringify({
    text: "Tu bilkul bekar aur pagal insaan hai",
    model: "${testModel}",
    lower_bound: ${lowThreshold.toFixed(2)},
    upper_bound: ${highThreshold.toFixed(2)},
  }),
});

const data = await response.json();
console.log(response.status, data);`,
    };
  }, [activeExampleKey, highThreshold, lowThreshold, testModel]);

  return (
    <div className="space-y-6">
      {/* Top Hero Header */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-semibold text-indigo-700">
              <KeyRound className="h-3.5 w-3.5" />
              Developer API Platform &amp; Key Management
            </div>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#1E1B18]">
              Personal API Keys &amp; <code className="font-mono text-indigo-700">POST /v1/moderate</code>
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
              Generate scoped Bearer keys for your apps, test live authenticated JSON responses
              against the multilingual toxicity engine, and copy production-ready SDK snippets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-stone-200/80 bg-white/75 px-3.5 py-2 text-xs">
              <span className="text-[#78716C]">Base URL: </span>
              <span className="font-mono font-semibold text-[#1E1B18]">{API_BASE_URL}</span>
            </div>
            <StatusBadge variant={backendConnected ? 'safe' : 'review'}>
              {backendConnected ? 'FastAPI Engine Online' : 'Backend Offline'}
            </StatusBadge>
          </div>
        </div>
      </GlassCard>

      {/* Section 1: Personal API Keys Manager */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              1. Personal API Keys Manager
            </h3>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Keys use 32-byte CSPRNG tokens (<code className="font-mono">acm_live_...</code>) and
              only their SHA-256 hash is stored.
            </p>
          </div>

          <form onSubmit={handleCreateKey} className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. Production App)"
              maxLength={60}
              className="w-56 rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2 text-sm text-[#1E1B18] placeholder:text-[#A8A29E] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
            />
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creatingKey ? 'Generating...' : 'Generate API Key'}
            </button>
          </form>
        </div>

        {/* One-Time Secret Key Reveal Banner */}
        <AnimatePresence>
          {revealedSecret && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_LUXE }}
              className="mt-4 rounded-2xl border border-amber-300/90 bg-amber-50/90 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="text-sm font-bold text-amber-950">
                      Save your secret key for &ldquo;{revealedSecret.keyName}&rdquo;
                    </p>
                    <p className="text-xs text-amber-800">
                      For security, this full token is shown only once and cannot be recovered later.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(revealedSecret.rawKey, 'revealed-secret', 'API key')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {copiedId === 'revealed-secret' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === 'revealed-secret' ? 'Copied' : 'Copy Secret'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevealedSecret(null)}
                    className="rounded-lg border border-amber-300 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-white"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <div className="mt-3 overflow-x-auto rounded-xl border border-amber-200 bg-white/95 px-3.5 py-2.5 font-mono text-xs font-semibold text-[#1E1B18] select-all">
                {revealedSecret.rawKey}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* API Keys Table */}
        <div className="mt-5 overflow-x-auto rounded-2xl border border-stone-200/80 bg-white/65">
          {loadingKeys ? (
            <div className="p-6 text-center text-sm text-[#78716C]">Loading API keys...</div>
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <KeyRound className="h-8 w-8 text-indigo-400" />
              <p className="mt-2 text-sm font-semibold text-[#1E1B18]">
                No API keys created yet
              </p>
              <p className="mt-0.5 max-w-md text-xs text-[#78716C]">
                Create your first personal key above to authenticate external requests to{' '}
                <code className="font-mono">POST /v1/moderate</code>.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200/80 bg-stone-50/70 text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                  <th className="px-4 py-3">Key Name</th>
                  <th className="px-4 py-3">Prefix</th>
                  <th className="px-4 py-3">Requests</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/60">
                {keys.map((key) => (
                  <tr key={key.id} className="transition hover:bg-white/70">
                    <td className="px-4 py-3 font-semibold text-[#1E1B18]">
                      {key.key_name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#57534E]">
                      {key.key_prefix}••••••••
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1E1B18]">
                      {key.requests_count.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#78716C]">
                      {new Date(key.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={key.is_active ? 'safe' : 'toxic'}>
                        {key.is_active ? 'Active' : 'Revoked'}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {key.is_active ? (
                        <button
                          type="button"
                          onClick={() => handleRevokeKey(key)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      ) : (
                        <span className="text-xs text-[#A8A29E]">Disabled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </GlassCard>

      {/* Section 2: Interactive "Test My API Key Live" Console */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <Terminal className="h-4 w-4 text-indigo-600" />
              2. Interactive &ldquo;Test My API Key Live&rdquo; Console
            </h3>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Fires a live <code className="font-mono">POST {API_BASE_URL}/v1/moderate</code>{' '}
              request using your Bearer token and inspects the raw HTTP status and JSON body.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <form onSubmit={handleRunLiveTest} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Authorization Bearer Token
              </label>
              <input
                type="text"
                value={testApiKey}
                onChange={(e) => setTestApiKey(e.target.value)}
                placeholder="acm_live_..."
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2 font-mono text-xs text-[#1E1B18] placeholder:text-[#A8A29E] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                  Model Engine
                </label>
                <select
                  value={testModel}
                  onChange={(e) =>
                    setTestModel(
                      e.target.value as 'distilbert-v3' | 'custom-bilstm' | 'tfidf-svm'
                    )
                  }
                  className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3 py-2 text-xs font-medium text-[#1E1B18] focus:border-indigo-400 focus:outline-none"
                >
                  <option value="distilbert-v3">distilbert-v3 (ContextCore)</option>
                  <option value="custom-bilstm">custom-bilstm (Attention Bi-LSTM)</option>
                  <option value="tfidf-svm">tfidf-svm (TF-IDF + SVM)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                  Quick Sample Payloads
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_PAYLOADS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => setTestText(sample.text)}
                      className="rounded-lg border border-stone-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-[#57534E] transition hover:border-indigo-300 hover:text-indigo-700"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Comment Text (<code className="font-mono">text</code>)
              </label>
              <textarea
                rows={3}
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                placeholder="Enter English, Hinglish, or Hindi text..."
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#A8A29E] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
              />
            </div>

            <button
              type="submit"
              disabled={testingApi}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {testingApi ? 'Sending Request...' : 'Send POST /v1/moderate'}
            </button>
          </form>

          {/* Raw Response Viewer */}
          <div className="flex flex-col rounded-2xl border border-stone-200/80 bg-[#1E1B18] p-4 text-stone-100">
            <div className="flex items-center justify-between border-b border-stone-700/80 pb-2.5">
              <span className="font-mono text-xs font-semibold text-stone-300">
                HTTP Response Inspector
              </span>
              {testResult ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      testResult.status >= 200 && testResult.status < 300
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {testResult.status === 0 ? 'NETWORK ERR' : `HTTP ${testResult.status}`}
                  </span>
                  <span className="font-mono text-[11px] text-stone-400">
                    {testResult.latencyMs} ms
                  </span>
                </div>
              ) : (
                <span className="font-mono text-[11px] text-stone-500">Waiting for request</span>
              )}
            </div>
            <pre className="mt-3 flex-1 overflow-auto font-mono text-xs leading-relaxed text-emerald-200">
              {testResult
                ? testResult.body
                : '// Click "Send POST /v1/moderate" to inspect the live JSON payload.'}
            </pre>
          </div>
        </div>
      </GlassCard>

      {/* Section 3: Complete Developer API Reference Manual */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <BookOpen className="h-4 w-4 text-indigo-600" />
              3. Developer API Reference Manual
            </h3>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Everything needed to integrate automated multilingual moderation into your backend.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(`${API_BASE_URL}/v1/moderate`, 'endpoint-url', 'Endpoint URL')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white/80 px-3 py-1.5 font-mono text-xs font-semibold text-[#1E1B18] hover:border-indigo-300"
          >
            {copiedId === 'endpoint-url' ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-indigo-600" />
            )}
            POST {API_BASE_URL}/v1/moderate
          </button>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-stone-200/80 bg-white/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Authentication
            </p>
            <p className="mt-1.5 text-xs text-[#57534E]">
              Include your personal key in the <code className="font-mono">Authorization</code>{' '}
              HTTP header on every request:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-stone-900 p-2.5 font-mono text-[11px] text-stone-100">
              Authorization: Bearer acm_live_...
            </pre>
            <p className="mt-2 text-[11px] text-[#78716C]">
              Rate limit: <strong className="text-[#1E1B18]">100 requests / minute</strong> per
              API key.
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200/80 bg-white/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Request Body (JSON)
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-stone-900 p-2.5 font-mono text-[11px] text-stone-100">{`{
  "text": "string (1-5000 chars)",
  "model": "distilbert-v3 | custom-bilstm | tfidf-svm",
  "lower_bound": 0.35,
  "upper_bound": 0.75
}`}</pre>
          </div>

          <div className="rounded-2xl border border-stone-200/80 bg-white/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Response Schema (200 OK)
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-stone-900 p-2.5 font-mono text-[11px] text-emerald-200">{`{
  "id": "mod_a1b2c3d4e5f6",
  "decision": "safe | review | toxic",
  "toxicity_score": 0.9412,
  "confidence": 0.8824,
  "detected_language": "hinglish",
  "categories": {
    "insult": 0.91, "threat": 0.04,
    "obscene": 0.82, "identity_hate": 0.02,
    "severe_toxic": 0.15
  },
  "model_engine": "distilbert-v3",
  "latency_ms": 18
}`}</pre>
          </div>
        </div>

        {/* Status Codes */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { code: '200 OK', desc: 'Comment scored and routed successfully.', tone: 'safe' as const },
            {
              code: '400 / 422',
              desc: 'Empty text, invalid thresholds, or malformed JSON.',
              tone: 'review' as const,
            },
            {
              code: '401 Unauthorized',
              desc: 'Missing, malformed, invalid, or revoked Bearer key.',
              tone: 'toxic' as const,
            },
            {
              code: '429 Rate Limit',
              desc: 'Exceeded 100 requests/minute for this API key.',
              tone: 'toxic' as const,
            },
          ].map((item) => (
            <div
              key={item.code}
              className="flex items-start gap-2.5 rounded-xl border border-stone-200/80 bg-white/65 p-3"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <StatusBadge variant={item.tone}>{item.code}</StatusBadge>
                <p className="mt-1 text-xs text-[#57534E]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Copyable SDK Code Snippets */}
        <div className="mt-6 rounded-2xl border border-stone-200/80 bg-[#1E1B18] p-4 text-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700/80 pb-3">
            <div className="flex items-center gap-1.5">
              <Code2 className="mr-1 h-4 w-4 text-indigo-400" />
              {(['curl', 'python', 'nodejs'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSnippetLang(lang)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    snippetLang === lang
                      ? 'bg-indigo-600 text-white'
                      : 'text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                  }`}
                >
                  {lang === 'curl' ? 'cURL' : lang === 'python' ? 'Python' : 'Node.js'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  snippets[snippetLang],
                  `snippet-${snippetLang}`,
                  `${snippetLang.toUpperCase()} snippet`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:bg-stone-700"
            >
              {copiedId === `snippet-${snippetLang}` ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedId === `snippet-${snippetLang}` ? 'Copied' : 'Copy Snippet'}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto font-mono text-xs leading-relaxed text-stone-200">
            {snippets[snippetLang]}
          </pre>
        </div>
      </GlassCard>
    </div>
  );
}
