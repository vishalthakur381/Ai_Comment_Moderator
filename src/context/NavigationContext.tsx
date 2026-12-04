import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export type AppView = 'landing' | 'auth-signin' | 'auth-signup' | 'workspace';

const VIEW_TO_PATH: Record<AppView, string> = {
  landing: '/',
  'auth-signin': '/login',
  'auth-signup': '/signup',
  workspace: '/dashboard',
};

interface NavigationContextValue {
  currentView: AppView;
  navigate: (view: AppView) => void;
}

const NavigationContext = createContext<NavigationContextValue | undefined>(undefined);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const routerNavigate = useNavigate();
  const location = useLocation();

  const currentView = useMemo<AppView>(() => {
    const p = location.pathname;
    if (p.startsWith('/dashboard')) return 'workspace';
    if (p === '/login') return 'auth-signin';
    if (p === '/signup') return 'auth-signup';
    return 'landing';
  }, [location.pathname]);

  const navigate = useCallback(
    (view: AppView) => {
      routerNavigate(VIEW_TO_PATH[view]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [routerNavigate]
  );

  return (
    <NavigationContext.Provider value={{ currentView, navigate }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return ctx;
}
