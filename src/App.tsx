import { MotionConfig } from 'framer-motion';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AmbientBackground } from './components/ui/AmbientBackground';
import { GlassCard } from './components/ui/GlassCard';
import { ToastProvider } from './components/ui/ToastProvider';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ModerationProvider } from './context/ModerationContext';
import { NavigationProvider } from './context/NavigationContext';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { AuthPage } from './pages/AuthPage';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { StatusPage } from './pages/StatusPage';
import { WorkspacePage } from './pages/WorkspacePage';

function SessionLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <GlassCard variant="elevated" className="flex items-center gap-3.5 px-6 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E1B18]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" />
            <span>Restoring Workspace Session...</span>
          </div>
          <p className="text-xs text-[#57534E]">
            Verifying authentication state
          </p>
        </div>
      </GlassCard>
    </div>
  );
}

function PublicAuthRoute({ mode }: { mode: 'signin' | 'signup' }) {
  const { currentUser, isLoading } = useAuth();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (currentUser) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AuthPage mode={mode} />;
}

function ProtectedWorkspaceRoute() {
  const { currentUser, isLoading } = useAuth();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  return <WorkspacePage />;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'AI Comment Moderator — Enterprise Trust & Safety',
  '/login': 'Sign In — AI Comment Moderator',
  '/signup': 'Create Account — AI Comment Moderator',
  '/dashboard': 'Dashboard — AI Comment Moderator',
  '/dashboard/tester': 'Live Tester — AI Comment Moderator',
  '/dashboard/bulk': 'Bulk Moderation — AI Comment Moderator',
  '/dashboard/models': 'Model Telemetry — AI Comment Moderator',
  '/dashboard/fairness': 'Fairness & Bias Lab — AI Comment Moderator',
  '/dashboard/api': 'Developer API Hub — AI Comment Moderator',
  '/dashboard/settings': 'Settings & Rules — AI Comment Moderator',
  '/dashboard/architecture': 'Architecture — AI Comment Moderator',
  '/admin': 'Admin Console — AI Comment Moderator',
  '/status': 'System Status — AI Comment Moderator',
  '/privacy': 'Privacy Policy — AI Comment Moderator',
  '/terms': 'Terms of Service — AI Comment Moderator',
};

function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] ?? 'AI Comment Moderator — Enterprise Trust & Safety';
  }, [pathname]);
}

function AppRoutes() {
  useDocumentTitle();
  return (
    <>
      <AmbientBackground />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<PublicAuthRoute mode="signin" />} />
        <Route path="/signup" element={<PublicAuthRoute mode="signup" />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />

        <Route path="/dashboard" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/tester" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/bulk" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/models" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/fairness" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/api" element={<ProtectedWorkspaceRoute />} />
        <Route path="/dashboard/settings" element={<ProtectedWorkspaceRoute />} />
        <Route
          path="/dashboard/architecture"
          element={<ProtectedWorkspaceRoute />}
        />
        <Route
          path="/dashboard/admin"
          element={<Navigate to="/admin" replace />}
        />
        <Route path="/admin" element={<AdminPortalPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

export function App() {
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'u' || key === 's') {
        e.preventDefault();
        return;
      }
      if ((key === 'c' || key === 'x') && !isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <ModerationProvider>
              <NavigationProvider>
                <AppRoutes />
              </NavigationProvider>
            </ModerationProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
