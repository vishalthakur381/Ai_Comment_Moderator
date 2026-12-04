import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../components/ui/GlassCard';
import {
  AdminPanelView,
  appendAdminAuditEvent,
  type AdminSectionTab,
} from '../components/workspace/AdminPanelView';
import { useModeration } from '../context/ModerationContext';
import { PROJECT_INFO } from '../data/researchData';
import { EASE_LUXE } from '../utils/motion';
import {
  clearAdminSessionToken,
  createAdminSessionToken,
  getLoginLockoutRemainingSeconds,
  isAdminSessionValid,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  verifyAdminCredentials,
} from '../utils/security';

const LOCKOUT_SCOPE = 'admin';
const IDLE_WARN_MS = 4 * 60 * 1000 + 30 * 1000; // 4 minutes 30 seconds
const IDLE_LOCK_MS = 5 * 60 * 1000; // 5 minutes

export function AdminPortalPage() {
  const routerNavigate = useNavigate();
  const { activeModelMeta } = useModeration();

  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [lockoutSeconds, setLockoutSeconds] = useState<number>(() =>
    getLoginLockoutRemainingSeconds(LOCKOUT_SCOPE)
  );
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(
    null
  );
  const [idleRemainingSeconds, setIdleRemainingSeconds] = useState<number>(
    Math.floor(IDLE_LOCK_MS / 1000)
  );
  const [adminTab, setAdminTab] = useState<AdminSectionTab>('overview');

  const lastActivityRef = useRef<number>(Date.now());

  // Verify signed expiry token on mount
  useEffect(() => {
    let active = true;
    void isAdminSessionValid().then((valid) => {
      if (active) {
        setIsUnlocked(valid);
        setIsCheckingSession(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Brute-force lockout countdown
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = getLoginLockoutRemainingSeconds(LOCKOUT_SCOPE);
      setLockoutSeconds(remaining);
      if (remaining <= 0) {
        setErrorMessage(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleLockSession = useCallback(() => {
    clearAdminSessionToken();
    setIsUnlocked(false);
    setIdleWarningSeconds(null);
    setUsername('');
    setPassword('');
    setErrorMessage(null);
  }, []);

  // 5-Minute Admin Inactivity Auto-Lock Timeout
  useEffect(() => {
    if (!isUnlocked) return;

    lastActivityRef.current = Date.now();

    const resetIdle = () => {
      lastActivityRef.current = Date.now();
      setIdleWarningSeconds(null);
      setIdleRemainingSeconds(Math.floor(IDLE_LOCK_MS / 1000));
    };

    const events = ['keydown', 'click', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const secsLeft = Math.max(0, Math.ceil((IDLE_LOCK_MS - elapsed) / 1000));
      setIdleRemainingSeconds(secsLeft);
      if (elapsed >= IDLE_LOCK_MS) {
        handleLockSession();
        setErrorMessage(
          'Admin session locked after 5 minutes of inactivity.'
        );
      } else if (elapsed >= IDLE_WARN_MS) {
        setIdleWarningSeconds(Math.max(1, secsLeft));
      } else {
        setIdleWarningSeconds(null);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
      window.clearInterval(interval);
    };
  }, [isUnlocked, handleLockSession]);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const remaining = getLoginLockoutRemainingSeconds(LOCKOUT_SCOPE);
    if (remaining > 0) {
      setLockoutSeconds(remaining);
      setErrorMessage(
        `Too many failed attempts. Login locked for ${remaining}s.`
      );
      return;
    }

    const valid = await verifyAdminCredentials(username, password);
    if (valid) {
      resetLoginAttempts(LOCKOUT_SCOPE);
      await createAdminSessionToken(username);
      appendAdminAuditEvent(
        'Admin session unlocked',
        `Verified SHA-256 credentials for "${username.trim()}"`,
        'security'
      );
      lastActivityRef.current = Date.now();
      setIsUnlocked(true);
      setPassword('');
      return;
    }

    const { attempts, lockedSeconds } =
      recordFailedLoginAttempt(LOCKOUT_SCOPE);
    if (lockedSeconds > 0) {
      setLockoutSeconds(lockedSeconds);
      setErrorMessage(
        'Too many failed attempts. Administrator login locked for 120s.'
      );
    } else {
      setErrorMessage(
        `Invalid administrator credentials (${attempts}/5 attempts used).`
      );
    }
  };

  if (isCheckingSession) {
    return null;
  }

  return (
    <AnimatePresence mode="wait">
      {!isUnlocked ? (
        <motion.div
          key="admin-gate"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: EASE_LUXE }}
          className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6"
        >
          <div className="w-full max-w-md">
            <div className="mb-5">
              <button
                type="button"
                onClick={() => routerNavigate('/')}
                className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#1E1B18]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Home</span>
              </button>
            </div>

            <GlassCard variant="elevated" className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <span className="badge-review inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold">
                  <Lock className="h-3 w-3" />
                  {lockoutSeconds > 0
                    ? `Locked (${lockoutSeconds}s)`
                    : 'Administrator Security Gate'}
                </span>
              </div>

              <h1 className="mt-5 text-xl font-extrabold tracking-tight text-[#1E1B18] sm:text-2xl">
                Restricted System Administration
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                SHA-256 verified access. Sessions auto-lock after 5 minutes of
                inactivity or 30 minutes max TTL.
              </p>

              <AnimatePresence>
                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    role="alert"
                    className="badge-toxic mt-4 flex items-center gap-2 overflow-hidden rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                onSubmit={(e) => void handleAdminLogin(e)}
                className="mt-5 space-y-4"
              >
                <div>
                  <label
                    htmlFor="admin-username"
                    className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                  >
                    Admin Username
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    disabled={lockoutSeconds > 0}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter admin username"
                    className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 focus:border-[#4F46E5] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                  >
                    Admin Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      disabled={lockoutSeconds > 0}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 py-2.5 pr-11 pl-3.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 focus:border-[#4F46E5] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-[#57534E] hover:text-[#1E1B18]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={lockoutSeconds > 0}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {lockoutSeconds > 0
                      ? `Locked (${lockoutSeconds}s)`
                      : 'Unlock Admin Console'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </GlassCard>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="admin-console"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE_LUXE }}
          className="min-h-screen px-4 py-5 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Inactivity Warning Banner at 4m 30s */}
            <AnimatePresence>
              {idleWarningSeconds !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="badge-review flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Admin session locking in {idleWarningSeconds}s due to
                      inactivity — Move mouse or click Stay Active.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      lastActivityRef.current = Date.now();
                      setIdleWarningSeconds(null);
                    }}
                    className="cursor-pointer rounded-lg bg-[#92400E] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Stay Active
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Dedicated Floating Cream Glass Executive Command Bar */}
            <header className="glass-nav rounded-2xl px-4 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-base font-bold tracking-tight text-[#1E1B18] sm:text-lg">
                        System Administration Console
                      </h1>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                        </span>
                        System Operational
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E]">
                      {PROJECT_INFO.name} • {PROJECT_INFO.vendor}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    title="Auto-lock inactivity countdown"
                    className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-bold text-[#1E1B18]"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>
                      {String(Math.floor(idleRemainingSeconds / 60)).padStart(2, '0')}:
                      {String(idleRemainingSeconds % 60).padStart(2, '0')}
                    </span>
                  </span>

                  <span className="glass-pill hidden items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5] sm:inline-flex">
                    <Cpu className="h-3.5 w-3.5" />
                    <span>{activeModelMeta.name}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => routerNavigate('/dashboard')}
                    className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1E1B18]"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-[#4F46E5]" />
                    <span className="hidden sm:inline">Moderator Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLockSession}
                    className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#991B1B]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Lock Session</span>
                  </button>
                </div>
              </div>

              {/* Admin Sub-Navigation Tab Strip */}
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[#D6CCC2]/45 pt-3">
                {(
                  [
                    { id: 'overview', label: 'Overview & Models', icon: Cpu },
                    { id: 'users', label: 'Users & Access', icon: Users },
                    {
                      id: 'security',
                      label: 'Security & Policies',
                      icon: SlidersHorizontal,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = adminTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAdminTab(tab.id)}
                      className={`relative inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[#57534E] hover:bg-white/60 hover:text-[#1E1B18]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-tab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#4F46E5] shadow-sm shadow-indigo-500/25"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </header>

            <main className="pb-8">
              <AdminPanelView activeSection={adminTab} />
            </main>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
