import {
  BellRing,
  CheckCircle2,
  KeyRound,
  Lock,
  Plus,
  Send,
  ShieldBan,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth, type UserRole } from '../../context/AuthContext';
import {
  dispatchWebhookAlert,
  getCustomRules,
  saveCustomRules,
  type CustomRulesConfig,
} from '../../services/customRulesService';
import { GlassCard, StatusBadge } from '../ui/GlassCard';
import { useToast } from '../ui/ToastProvider';

export function SettingsView() {
  const { currentUser, updateProfile, changePassword } = useAuth();
  const { showToast } = useToast();
  const userKey = currentUser?.id ?? currentUser?.email ?? 'default';

  // Profile state
  const [fullName, setFullName] = useState(currentUser?.name ?? '');
  const [role, setRole] = useState<UserRole>(
    currentUser?.role ?? 'Human Moderator'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Custom Blocklist / Allowlist & Webhook state
  const [rules, setRules] = useState<CustomRulesConfig>(() =>
    getCustomRules(userKey)
  );
  const [blockTerm, setBlockTerm] = useState('');
  const [allowTerm, setAllowTerm] = useState('');
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateProfile({ name: fullName, role });
    setSavingProfile(false);
    if (!res.success) {
      showToast({
        title: 'Profile update failed',
        description: res.error,
        variant: 'toxic',
      });
      return;
    }
    showToast({
      title: 'Profile updated',
      description: 'Your name and workspace role have been saved.',
      variant: 'safe',
    });
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast({
        title: 'Password too short',
        description: 'Use at least 8 characters.',
        variant: 'review',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({
        title: 'Passwords do not match',
        description: 'Confirm password must match the new password.',
        variant: 'review',
      });
      return;
    }

    setSavingPassword(true);
    const res = await changePassword(newPassword);
    setSavingPassword(false);
    if (!res.success) {
      showToast({
        title: 'Password update unavailable',
        description: res.error,
        variant: 'toxic',
      });
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    showToast({
      title: 'Password updated',
      description: res.infoMessage,
      variant: 'safe',
    });
  };

  const persistRules = (next: CustomRulesConfig, toastTitle?: string) => {
    const saved = saveCustomRules(next, userKey);
    setRules(saved);
    if (toastTitle) {
      showToast({ title: toastTitle, variant: 'safe' });
    }
  };

  const handleAddBlockTerm = (e: FormEvent) => {
    e.preventDefault();
    const clean = blockTerm.trim().toLowerCase();
    if (!clean) return;
    if (rules.blocklist.includes(clean)) {
      setBlockTerm('');
      return;
    }
    persistRules(
      { ...rules, blocklist: [...rules.blocklist, clean] },
      `Added "${clean}" to Blocklist`
    );
    setBlockTerm('');
  };

  const handleRemoveBlockTerm = (term: string) => {
    persistRules(
      { ...rules, blocklist: rules.blocklist.filter((t) => t !== term) },
      `Removed "${term}" from Blocklist`
    );
  };

  const handleAddAllowTerm = (e: FormEvent) => {
    e.preventDefault();
    const clean = allowTerm.trim().toLowerCase();
    if (!clean) return;
    if (rules.allowlist.includes(clean)) {
      setAllowTerm('');
      return;
    }
    persistRules(
      { ...rules, allowlist: [...rules.allowlist, clean] },
      `Added "${clean}" to Allowlist`
    );
    setAllowTerm('');
  };

  const handleRemoveAllowTerm = (term: string) => {
    persistRules(
      { ...rules, allowlist: rules.allowlist.filter((t) => t !== term) },
      `Removed "${term}" from Allowlist`
    );
  };

  const handleSaveWebhook = (e: FormEvent) => {
    e.preventDefault();
    persistRules(rules, 'Webhook settings saved');
  };

  const handleTestWebhook = async () => {
    if (!rules.webhookUrl.trim()) {
      showToast({
        title: 'Enter a Webhook URL first',
        description: 'Paste a Discord, Slack, or custom JSON webhook URL.',
        variant: 'review',
      });
      return;
    }
    persistRules(rules);
    setTestingWebhook(true);
    const result = await dispatchWebhookAlert({
      webhookUrl: rules.webhookUrl,
      text: 'Sample alert: "This is a test high-severity moderation event from AI Comment Moderator."',
      decision: 'toxic',
      toxicityProb: 0.96,
      detectedLanguage: 'English',
      reason: 'Webhook integration live connectivity test',
      isTest: true,
    });
    setTestingWebhook(false);
    setWebhookResult({ ok: result.ok, message: result.message });
    showToast({
      title: result.ok ? 'Test webhook delivered' : 'Webhook test response',
      description: result.message,
      variant: result.ok ? 'safe' : 'review',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-semibold text-indigo-700">
              <UserCog className="h-3.5 w-3.5" />
              Account, Custom Rules &amp; Webhook Integrations
            </div>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#1E1B18]">
              Workspace Settings &amp; Guardrail Rules
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Manage your profile, security credentials, custom blocklist/allowlist overrides,
              and real-time high-severity webhook alerts.
            </p>
          </div>
          <StatusBadge variant={currentUser?.isDemo ? 'review' : 'safe'}>
            {currentUser?.isDemo ? 'Sandbox Profile' : 'Cloud Account'}
          </StatusBadge>
        </div>
      </GlassCard>

      {/* Row 1: Profile Management & Change Password */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
            <UserCog className="h-4 w-4 text-indigo-600" />
            Profile Management
          </h3>
          <p className="mt-0.5 text-xs text-[#78716C]">
            Update your display name and workspace role synced to Supabase profiles.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email ?? ''}
                className="w-full rounded-xl border border-stone-200/70 bg-stone-100/75 px-3.5 py-2.5 font-mono text-xs text-[#78716C]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Workspace Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none"
              >
                <option value="Lead Researcher">Lead Researcher</option>
                <option value="Human Moderator">Human Moderator</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
            <Lock className="h-4 w-4 text-indigo-600" />
            Change Password
          </h3>
          <p className="mt-0.5 text-xs text-[#78716C]">
            Update your Supabase authentication password (minimum 8 characters).
          </p>

          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/60"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword || Boolean(currentUser?.isDemo)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <KeyRound className="h-4 w-4" />
              {savingPassword ? 'Updating Password...' : 'Update Password'}
            </button>
            {currentUser?.isDemo && (
              <p className="text-[11px] text-[#78716C]">
                Password updates are disabled in Sandbox Demo mode. Sign in with a Cloud
                account to manage credentials.
              </p>
            )}
          </form>
        </GlassCard>
      </div>

      {/* Row 2: Custom Blocklist & Allowlist Rules */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <ShieldBan className="h-4 w-4 text-rose-600" />
              Custom Blocklist (Always Flag Toxic)
            </h3>
            <StatusBadge variant="toxic">{rules.blocklist.length} terms</StatusBadge>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Any comment matching a blocklist word or phrase is immediately flagged as{' '}
            <strong className="text-[#1E1B18]">Toxic (98%)</strong> across Live Tester and
            Bulk Upload.
          </p>

          <form onSubmit={handleAddBlockTerm} className="mt-4 flex gap-2">
            <input
              type="text"
              value={blockTerm}
              onChange={(e) => setBlockTerm(e.target.value)}
              placeholder="e.g. spamdomain.xyz, scamlink"
              className="flex-1 rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {rules.blocklist.length === 0 ? (
              <span className="text-xs text-[#A8A29E]">No custom blocklist terms yet.</span>
            ) : (
              rules.blocklist.map((term) => (
                <span
                  key={term}
                  className="badge-toxic inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold"
                >
                  {term}
                  <button
                    type="button"
                    aria-label={`Remove ${term}`}
                    onClick={() => handleRemoveBlockTerm(term)}
                    className="rounded-full p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Custom Allowlist (Safe Context)
            </h3>
            <StatusBadge variant="safe">{rules.allowlist.length} terms</StatusBadge>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">
            Domain-safe terms (e.g. gaming callouts like{' '}
            <code className="font-mono">headshot</code>,{' '}
            <code className="font-mono">kill streak</code>) clear borderline flags when no
            severe profanity or threat exists.
          </p>

          <form onSubmit={handleAddAllowTerm} className="mt-4 flex gap-2">
            <input
              type="text"
              value={allowTerm}
              onChange={(e) => setAllowTerm(e.target.value)}
              placeholder="e.g. headshot, kill streak, gg"
              className="flex-1 rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2 text-sm text-[#1E1B18] focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {rules.allowlist.length === 0 ? (
              <span className="text-xs text-[#A8A29E]">No custom allowlist terms yet.</span>
            ) : (
              rules.allowlist.map((term) => (
                <span
                  key={term}
                  className="badge-safe inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold"
                >
                  {term}
                  <button
                    type="button"
                    aria-label={`Remove ${term}`}
                    onClick={() => handleRemoveAllowTerm(term)}
                    className="rounded-full p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </GlassCard>
      </div>

      {/* Row 3: Real-Time Webhook Alerts */}
      <GlassCard className="p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#1E1B18]">
              <BellRing className="h-4 w-4 text-amber-600" />
              Real-Time Webhook Alerts
            </h3>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Dispatch non-blocking JSON alerts to Discord, Slack, or custom endpoints when
              high-severity toxicity is detected.
            </p>
          </div>
          <StatusBadge variant={rules.webhookEnabled ? 'safe' : 'review'}>
            {rules.webhookEnabled ? 'Alerts Active' : 'Alerts Paused'}
          </StatusBadge>
        </div>

        <form onSubmit={handleSaveWebhook} className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#57534E]">
                Webhook Endpoint URL
              </label>
              <input
                type="url"
                value={rules.webhookUrl}
                onChange={(e) => setRules({ ...rules, webhookUrl: e.target.value })}
                placeholder="https://discord.com/api/webhooks/..."
                className="w-full rounded-xl border border-stone-200/90 bg-white/85 px-3.5 py-2.5 font-mono text-xs text-[#1E1B18] focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200/80 bg-white/75 px-3.5 py-2.5 text-xs font-semibold text-[#1E1B18]">
                <input
                  type="checkbox"
                  checked={rules.webhookEnabled}
                  onChange={(e) =>
                    setRules({ ...rules, webhookEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-stone-300 accent-indigo-600"
                />
                <span>Enable High-Severity Alerts (&ge; 85%)</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save Webhook Settings
            </button>
            <button
              type="button"
              onClick={() => void handleTestWebhook()}
              disabled={testingWebhook}
              className="glass-button-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-[#1E1B18] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5 text-indigo-600" />
              {testingWebhook ? 'Sending Test...' : 'Send Test Webhook'}
            </button>
          </div>
        </form>

        {webhookResult && (
          <div
            className={`mt-4 rounded-2xl border p-3.5 text-xs ${
              webhookResult.ok
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                : 'border-amber-200 bg-amber-50/85 text-amber-950'
            }`}
          >
            <p className="font-semibold">
              {webhookResult.ok ? 'Webhook Delivery Verified' : 'Webhook Test Notice'}
            </p>
            <p className="mt-0.5 font-mono text-[11px]">{webhookResult.message}</p>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

