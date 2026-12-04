import type { User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { setActiveCustomRulesUser } from '../services/customRulesService';

export type UserRole = 'Lead Researcher' | 'Human Moderator';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  group: string;
  isDemo?: boolean;
}

export interface AuthResult {
  success: boolean;
  error?: string;
  requiresEmailConfirmation?: boolean;
  infoMessage?: string;
}

export type DemoProfileKey = 'researcher' | 'moderator';

interface AuthContextValue {
  currentUser: AuthUser | null;
  isLoading: boolean;
  isSupabaseConfigured: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<AuthResult>;
  loginWithDemo: (profile: DemoProfileKey) => AuthUser;
  logout: () => Promise<void>;
  updateProfile: (params: { name: string; role: UserRole }) => Promise<AuthResult>;
  changePassword: (newPassword: string) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
}

const DEMO_SESSION_KEY = 'acm_demo_session';

export const DEMO_USERS: Record<DemoProfileKey, AuthUser> = {
  researcher: {
    id: 'demo-researcher',
    name: 'Sarah Jenkins',
    email: 'lead@moderation-demo.io',
    role: 'Lead Researcher',
    group: 'Aegis Trust Labs',
    isDemo: true,
  },
  moderator: {
    id: 'demo-moderator',
    name: 'Marcus Vance',
    email: 'ops@moderation-demo.io',
    role: 'Human Moderator',
    group: 'Trust & Safety Ops',
    isDemo: true,
  },
};

function readStoredDemoUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed && typeof parsed.id === 'string' && parsed.isDemo) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeRole(rawRole: unknown): UserRole {
  return rawRole === 'Lead Researcher' ? 'Lead Researcher' : 'Human Moderator';
}

function buildFallbackAuthUser(user: User): AuthUser {
  const meta = user.user_metadata ?? {};
  const email = user.email ?? '';
  const fallbackName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : email.split('@')[0] || 'Researcher';

  return {
    id: user.id,
    name: fallbackName,
    email,
    role: normalizeRole(meta.role),
    group:
      typeof meta.group_name === 'string' && meta.group_name.trim()
        ? meta.group_name.trim()
        : 'Trust & Safety Ops',
  };
}

async function fetchProfileOrFallback(user: User): Promise<AuthUser> {
  const fallback = buildFallbackAuthUser(user);
  if (!supabase) return fallback;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, email, role, group_name')
      .eq('id', user.id)
      .maybeSingle();

    if (error || !data) {
      return fallback;
    }

    return {
      id: user.id,
      name:
        typeof data.full_name === 'string' && data.full_name.trim()
          ? data.full_name
          : fallback.name,
      email:
        typeof data.email === 'string' && data.email.trim()
          ? data.email
          : fallback.email,
      role: normalizeRole(data.role),
      group:
        typeof data.group_name === 'string' && data.group_name.trim()
          ? data.group_name
          : 'Trust & Safety Ops',
    };
  } catch {
    return fallback;
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    const initSession = async () => {
      try {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            const profileUser = await fetchProfileOrFallback(data.session.user);
            if (isMounted) setCurrentUser(profileUser);
            return;
          }
        }

        // Fall back to persisted demo session if present
        const demoUser = readStoredDemoUser();
        if (demoUser && isMounted) {
          setCurrentUser(demoUser);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void initSession();

    if (!supabase) {
      return () => {
        isMounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      if (session?.user) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        void fetchProfileOrFallback(session.user).then((profileUser) => {
          if (isMounted) setCurrentUser(profileUser);
        });
      } else {
        setCurrentUser((prev) => (prev?.isDemo ? prev : null));
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return {
          success: false,
          error:
            'Cloud Workspace Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, or use Instant Sandbox Access below.',
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (!data.user) {
        return {
          success: false,
          error: 'Sign in succeeded but no user record was returned.',
        };
      }

      localStorage.removeItem(DEMO_SESSION_KEY);
      const profileUser = await fetchProfileOrFallback(data.user);
      setCurrentUser(profileUser);
      return { success: true };
    },
    []
  );

  const signup = useCallback(
    async ({
      name,
      email,
      password,
      role,
    }: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<AuthResult> => {
      if (!supabase) {
        return {
          success: false,
          error:
            'Cloud Workspace Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, or use Instant Sandbox Access below.',
        };
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            role,
            group_name: 'Trust & Safety Ops',
          },
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        try {
          localStorage.setItem('acm_is_new_signup_pending_tour', 'true');
          localStorage.setItem('acm_new_signup_user_key', data.user.id);
        } catch {
          // Ignore storage errors
        }
      }

      if (data.user && data.session) {
        await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            full_name: cleanName,
            email: cleanEmail,
            role,
            group_name: 'Trust & Safety Ops',
          },
          { onConflict: 'id' }
        );

        localStorage.removeItem(DEMO_SESSION_KEY);
        const profileUser = await fetchProfileOrFallback(data.user);
        setCurrentUser(profileUser);
        return { success: true };
      }

      return {
        success: true,
        requiresEmailConfirmation: true,
        infoMessage:
          'Account created! Please check your inbox to confirm your email address, then sign in.',
      };
    },
    []
  );

  const loginWithDemo = useCallback((profile: DemoProfileKey): AuthUser => {
    const demoUser = DEMO_USERS[profile];
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoUser));
    } catch {
      // Ignore storage errors
    }
    setCurrentUser(demoUser);
    return demoUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setCurrentUser(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
  }, []);

  const updateProfile = useCallback(
    async ({ name, role }: { name: string; role: UserRole }): Promise<AuthResult> => {
      const cleanName = name.trim();
      if (!cleanName) {
        return { success: false, error: 'Full name cannot be empty.' };
      }

      if (!currentUser) {
        return { success: false, error: 'No active user session.' };
      }

      if (supabase && !currentUser.isDemo) {
        try {
          const { error: authErr } = await supabase.auth.updateUser({
            data: { full_name: cleanName, role },
          });
          if (authErr) {
            return { success: false, error: authErr.message };
          }
          await supabase
            .from('profiles')
            .upsert(
              {
                id: currentUser.id,
                full_name: cleanName,
                email: currentUser.email,
                role,
                group_name: currentUser.group,
              },
              { onConflict: 'id' }
            );
        } catch (err) {
          return {
            success: false,
            error: err instanceof Error ? err.message : 'Failed to update profile.',
          };
        }
      }

      const updatedUser: AuthUser = {
        ...currentUser,
        name: cleanName,
        role,
      };
      setCurrentUser(updatedUser);
      if (updatedUser.isDemo) {
        try {
          localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(updatedUser));
        } catch {
          // Ignore storage errors
        }
      }
      return { success: true, infoMessage: 'Profile updated successfully.' };
    },
    [currentUser]
  );

  const changePassword = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
      if (newPassword.length < 8) {
        return {
          success: false,
          error: 'Password must be at least 8 characters long.',
        };
      }
      if (!supabase || !currentUser || currentUser.isDemo) {
        return {
          success: false,
          error:
            'Password updates require an active Supabase Cloud Workspace account.',
        };
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { success: false, error: error.message };
      }
      return {
        success: true,
        infoMessage: 'Your password has been updated securely.',
      };
    },
    [currentUser]
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }
    if (!supabase) {
      return {
        success: false,
        error:
          'Cloud Workspace Auth is not configured. Add Supabase credentials in .env.local to send reset emails.',
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      return { success: false, error: error.message };
    }
    return {
      success: true,
      infoMessage:
        'Password reset link sent! Check your inbox for instructions to reset your password.',
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      setActiveCustomRulesUser(currentUser.id || currentUser.email || 'default');
    }
  }, [currentUser]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoading,
        isSupabaseConfigured,
        login,
        signup,
        loginWithDemo,
        logout,
        updateProfile,
        changePassword,
        requestPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
