import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Lock,
  MailCheck,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import {
  useAuth,
  type DemoProfileKey,
  type UserRole,
} from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { PROJECT_INFO } from '../data/researchData';
import { EASE_LUXE, SPRING_SNAPPY } from '../utils/motion';
import {
  getLoginLockoutRemainingSeconds,
  recordFailedLoginAttempt,
  resetLoginAttempts,
} from '../utils/security';

interface AuthPageProps {
  mode: 'signin' | 'signup';
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage({ mode }: AuthPageProps) {
  const { navigate } = useNavigation();
  const {
    login,
    signup,
    loginWithDemo,
    requestPasswordReset,
    isSupabaseConfigured,
  } = useAuth();

  // Forgot password state
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);

  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('Lead Researcher');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(() =>
    getLoginLockoutRemainingSeconds('user')
  );

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = getLoginLockoutRemainingSeconds('user');
      setLockoutSeconds(remaining);
      if (remaining <= 0) setErrorMessage(null);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setErrorMessage(null);
    setInfoMessage(null);
    setForgotMode(false);
    navigate(nextMode === 'signin' ? 'auth-signin' : 'auth-signup');
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    const result = await requestPasswordReset(cleanEmail);
    setIsSubmitting(false);

    if (!result.success) {
      setErrorMessage(result.error ?? 'Could not send reset email.');
      return;
    }
    setInfoMessage(
      result.infoMessage ??
        'Password reset link sent! Check your inbox for instructions.'
    );
  };

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const remaining = getLoginLockoutRemainingSeconds('user');
    if (remaining > 0) {
      setLockoutSeconds(remaining);
      setErrorMessage(
        `Too many failed sign-in attempts. Please wait ${remaining}s.`
      );
      return;
    }

    if (!EMAIL_REGEX.test(signInEmail.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (signInPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(signInEmail, signInPassword);
      if (!result.success) {
        const { lockedSeconds } = recordFailedLoginAttempt('user');
        if (lockedSeconds > 0) {
          setLockoutSeconds(lockedSeconds);
          setErrorMessage(
            'Too many failed attempts. Sign-in locked for 120 seconds.'
          );
        } else {
          setErrorMessage(result.error ?? 'Unable to sign in.');
        }
        return;
      }
      resetLoginAttempts('user');
      navigate('workspace');
    } catch {
      setErrorMessage('Unexpected authentication error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!EMAIL_REGEX.test(signUpEmail.trim())) {
      setErrorMessage('Please enter a valid work email address.');
      return;
    }

    if (signUpPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (signUpPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please confirm your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signup({
        name: fullName,
        email: signUpEmail,
        password: signUpPassword,
        role: selectedRole,
      });

      if (!result.success) {
        setErrorMessage(result.error ?? 'Unable to create account.');
        return;
      }

      if (result.requiresEmailConfirmation) {
        setInfoMessage(
          result.infoMessage ??
            'Account created! Please check your inbox to confirm your email address.'
        );
        return;
      }

      navigate('workspace');
    } catch {
      setErrorMessage('Unexpected registration error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoAccess = (profile: DemoProfileKey) => {
    setErrorMessage(null);
    setInfoMessage(null);
    loginWithDemo(profile);
    navigate('workspace');
  };

  const passwordStrength =
    signUpPassword.length === 0
      ? null
      : signUpPassword.length < 6
        ? { label: 'Too short', color: 'text-[#991B1B]' }
        : signUpPassword.length < 10
          ? { label: 'Fair', color: 'text-[#92400E]' }
          : { label: 'Strong', color: 'text-[#166534]' };

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Top Bar: Back to Home + Cloud Workspace Auth Status */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#1E1B18]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
              isSupabaseConfigured ? 'badge-safe' : 'badge-review'
            }`}
          >
            {isSupabaseConfigured ? (
              <>
                <Cloud className="h-3.5 w-3.5" />
                <span>Cloud Workspace Auth Active</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5" />
                <span>Cloud Auth Unconfigured • Sandbox Ready</span>
              </>
            )}
          </span>
        </div>

        {/* Centered Split-Panel Cream Glass Container */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: EASE_LUXE }}
        >
        <GlassCard variant="elevated" className="overflow-hidden p-2 sm:p-3">
          <div className="grid gap-3 lg:grid-cols-12">
            {/* Left Panel: Enterprise Trust & Safety Console */}
            <div className="glass-card flex flex-col justify-between rounded-2xl p-6 sm:p-8 lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[#4F46E5]">
                    {PROJECT_INFO.vendor} • v3.2
                  </span>
                </div>

                <h1 className="mt-6 text-2xl leading-tight font-extrabold tracking-tight text-[#1E1B18] sm:text-[1.75rem]">
                  {PROJECT_INFO.name} — Enterprise Trust &amp; Safety Console
                </h1>

                <p className="mt-3.5 text-sm leading-relaxed text-[#57534E]">
                  Deploy multi-model content moderation with calibrated
                  confidence routing and real-time bias auditing across your
                  community surfaces.
                </p>

                {!isSupabaseConfigured && (
                  <div className="badge-review mt-5 rounded-xl px-3.5 py-3 text-xs leading-relaxed">
                    <p className="font-bold">Cloud Workspace Auth Setup</p>
                    <p className="mt-1">
                      Add <code className="font-mono">VITE_SUPABASE_URL</code>{' '}
                      and{' '}
                      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>{' '}
                      in <code className="font-mono">.env.local</code> to enable
                      cloud accounts. <strong>Instant Sandbox Access</strong>{' '}
                      is ready below.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-8 space-y-3 border-t border-[#D6CCC2]/50 pt-5">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-[#1E1B18]">
                  <Lock className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                  <span>SOC2 Type II Ready • Row-Level Security</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs font-medium text-[#57534E]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#D97706]" />
                  <span>99.95% Uptime SLA • &lt;45ms P95 Latency</span>
                </div>
              </div>
            </div>

            {/* Right Panel: Auth Forms & Instant Sandbox Access */}
            <div className="p-4 sm:p-7 lg:col-span-7">
              {/* Cream Glass Pill Toggle with layoutId */}
              <div
                role="tablist"
                aria-label="Authentication Mode"
                className="glass-card relative mx-auto mb-6 grid max-w-sm grid-cols-2 rounded-full p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  onClick={() => switchMode('signin')}
                  className={`relative z-10 cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    mode === 'signin'
                      ? 'text-white'
                      : 'text-[#57534E] hover:text-[#1E1B18]'
                  }`}
                >
                  {mode === 'signin' && (
                    <motion.span
                      layoutId="auth-tab-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-full bg-[#4F46E5] shadow-sm shadow-indigo-500/25"
                    />
                  )}
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`relative z-10 cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    mode === 'signup'
                      ? 'text-white'
                      : 'text-[#57534E] hover:text-[#1E1B18]'
                  }`}
                >
                  {mode === 'signup' && (
                    <motion.span
                      layoutId="auth-tab-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-full bg-[#4F46E5] shadow-sm shadow-indigo-500/25"
                    />
                  )}
                  Create Account
                </button>
              </div>

              {/* Inline Validation / Auth Error Box (.badge-toxic) */}
              <AnimatePresence>
                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                    role="alert"
                    className="badge-toxic mb-5 flex items-start gap-2.5 overflow-hidden rounded-xl px-4 py-3 text-xs font-medium sm:text-sm"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email Confirmation Notice Box (.badge-safe) */}
              <AnimatePresence>
                {infoMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                    role="status"
                    className="badge-safe mb-5 flex items-start gap-2.5 overflow-hidden rounded-xl px-4 py-3 text-xs font-medium sm:text-sm"
                  >
                    <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{infoMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {mode === 'signin' && forgotMode ? (
                  <motion.form
                    key="forgot-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                    onSubmit={(e) => void handleResetSubmit(e)}
                    className="space-y-4"
                    noValidate
                  >
                    <div className="rounded-2xl border border-[#D6CCC2]/60 bg-white/70 p-4">
                      <h3 className="text-sm font-bold text-[#1E1B18]">
                        Reset Your Password
                      </h3>
                      <p className="mt-1 text-xs text-[#57534E]">
                        Enter your workspace email and we&apos;ll send a secure reset link.
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="reset-email"
                        className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                      >
                        Work Email
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        autoComplete="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:opacity-65"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Sending Reset Link...</span>
                        </>
                      ) : (
                        <span>Send Password Reset Email</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(false);
                        setErrorMessage(null);
                        setInfoMessage(null);
                      }}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1E1B18]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                  </motion.form>
                ) : mode === 'signin' ? (
                  <motion.form
                    key="signin-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                    onSubmit={(e) => void handleSignInSubmit(e)}
                    className="space-y-4"
                    noValidate
                  >
                  <div>
                    <label
                      htmlFor="signin-email"
                      className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                    >
                      Work Email Address
                    </label>
                    <input
                      id="signin-email"
                      type="email"
                      autoComplete="email"
                      value={signInEmail}
                      onChange={(e) => setSignInEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="signin-password"
                      className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="signin-password"
                        type={showSignInPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 py-2.5 pr-11 pl-3.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={
                          showSignInPassword ? 'Hide password' : 'Show password'
                        }
                        onClick={() => setShowSignInPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-[#57534E] hover:text-[#1E1B18]"
                      >
                        {showSignInPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#57534E]">
                      <input
                        type="checkbox"
                        checked={rememberSession}
                        onChange={(e) => setRememberSession(e.target.checked)}
                        className="h-4 w-4 rounded border-[#D6CCC2] accent-[#4F46E5]"
                      />
                      <span>Keep me signed in</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null);
                        setInfoMessage(null);
                        setResetEmail(signInEmail);
                        setForgotMode(true);
                      }}
                      className="cursor-pointer text-xs font-semibold text-[#4F46E5] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || lockoutSeconds > 0}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {lockoutSeconds > 0 ? (
                      <span>Locked ({lockoutSeconds}s)</span>
                    ) : isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Console</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="signup-form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: EASE_LUXE }}
                    onSubmit={(e) => void handleSignUpSubmit(e)}
                    className="space-y-4"
                    noValidate
                  >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="signup-name"
                        className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                      >
                        Full Name
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Sarah Jenkins"
                        className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="signup-email"
                        className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                      >
                        Work Email
                      </label>
                      <input
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        value={signUpEmail}
                        onChange={(e) => setSignUpEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Role Selection Cards */}
                  <div>
                    <span className="mb-2 block text-xs font-semibold text-[#1E1B18]">
                      Select Workspace Role
                    </span>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          {
                            role: 'Lead Researcher' as UserRole,
                            title: 'Trust & Safety Lead',
                            desc: 'Full model telemetry, bias audit lab & policy controls',
                            icon: FlaskConical,
                          },
                          {
                            role: 'Human Moderator' as UserRole,
                            title: 'Human Moderator',
                            desc: 'Live inference playground & HITL review queue access',
                            icon: UserCheck,
                          },
                        ] as const
                      ).map((option) => {
                        const RoleIcon = option.icon;
                        const active = selectedRole === option.role;
                        return (
                          <button
                            key={option.role}
                            type="button"
                            onClick={() => setSelectedRole(option.role)}
                            className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                              active
                                ? 'border-[#4F46E5] bg-[#4F46E5]/8 ring-1 ring-[#4F46E5]/30'
                                : 'border-[#D6CCC2]/60 bg-white/65 hover:bg-white/85'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18]">
                                <RoleIcon
                                  className={`h-4 w-4 ${
                                    active ? 'text-[#4F46E5]' : 'text-[#57534E]'
                                  }`}
                                />
                                {option.title}
                              </span>
                              {active && (
                                <CheckCircle2 className="h-4 w-4 text-[#4F46E5]" />
                              )}
                            </div>
                            <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E]">
                              {option.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor="signup-password"
                          className="block text-xs font-semibold text-[#1E1B18]"
                        >
                          Password
                        </label>
                        {passwordStrength && (
                          <span
                            className={`font-mono text-[11px] font-semibold ${passwordStrength.color}`}
                          >
                            {passwordStrength.label}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          id="signup-password"
                          type={showSignUpPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={signUpPassword}
                          onChange={(e) => setSignUpPassword(e.target.value)}
                          placeholder="Min. 6 characters"
                          className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 py-2.5 pr-10 pl-3.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={
                            showSignUpPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                          onClick={() => setShowSignUpPassword((prev) => !prev)}
                          className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-[#57534E] hover:text-[#1E1B18]"
                        >
                          {showSignUpPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="signup-confirm-password"
                        className="mb-1.5 block text-xs font-semibold text-[#1E1B18]"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="signup-confirm-password"
                        type={showSignUpPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full rounded-xl border border-[#D6CCC2]/65 bg-white/80 px-3.5 py-2.5 text-sm text-[#1E1B18] placeholder-[#57534E]/60 transition-colors focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || lockoutSeconds > 0}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {lockoutSeconds > 0 ? (
                      <span>Locked ({lockoutSeconds}s)</span>
                    ) : isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Workspace Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Start Free Trial &amp; Enter Console</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Instant Sandbox Access */}
              <div className="mt-7 border-t border-[#D6CCC2]/50 pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold tracking-wide text-[#1E1B18] uppercase">
                      Instant Sandbox Access
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      Explore the Trust &amp; Safety console immediately with
                      pre-configured roles
                    </p>
                  </div>
                  <span className="badge-review rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                    1-Click
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleDemoAccess('researcher')}
                    className="glass-button-secondary flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1E1B18]">
                        Sign in as Trust &amp; Safety Lead
                      </p>
                      <p className="font-mono text-[11px] text-[#57534E]">
                        Sarah Jenkins • lead@moderation-demo.io
                      </p>
                    </div>
                    <FlaskConical className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoAccess('moderator')}
                    className="glass-button-secondary flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1E1B18]">
                        Sign in as Senior Moderator
                      </p>
                      <p className="font-mono text-[11px] text-[#57534E]">
                        Marcus Vance • ops@moderation-demo.io
                      </p>
                    </div>
                    <UserCheck className="h-4 w-4 shrink-0 text-[#D97706]" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </GlassCard>
        </motion.div>
      </div>
    </div>
  );
}
