import {
  FlaskConical,
  HelpCircle,
  LogOut,
  Menu,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useModeration } from '../../context/ModerationContext';
import { useNavigation } from '../../context/NavigationContext';
import { WORKSPACE_TABS, type WorkspaceTabId } from './types';

interface TopHeaderProps {
  activeTab: WorkspaceTabId;
  onOpenMobileMenu: () => void;
  onOpenTour?: () => void;
}

export function TopHeader({
  activeTab,
  onOpenMobileMenu,
  onOpenTour,
}: TopHeaderProps) {
  const { currentUser, logout } = useAuth();
  const {
    activeModelMeta,
    backendConnected,
    isCheckingBackend,
    refreshBackendStatus,
  } = useModeration();
  const { navigate } = useNavigation();
  const routerNavigate = useNavigate();

  const tabMeta =
    WORKSPACE_TABS.find((t) => t.id === activeTab) ?? WORKSPACE_TABS[0];
  const isResearcher = currentUser?.role === 'Lead Researcher';

  const handleSignOut = () => {
    logout();
    navigate('landing');
  };

  return (
    <header className="glass-nav rounded-2xl px-4 py-3.5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Menu + Active Tab Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open workspace navigation"
            onClick={onOpenMobileMenu}
            className="glass-button-secondary flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#1E1B18] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div>
            <h1 className="text-base font-bold tracking-tight text-[#1E1B18] sm:text-lg">
              {tabMeta.label}
            </h1>
            <p className="text-xs text-[#57534E]">
              Production Workspace • Live Policy v3.2
            </p>
          </div>
        </div>

        {/* Right: Active Engine + Inference Status + Tour + User + Sign Out */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <span
            className="glass-pill hidden items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold text-[#4F46E5] xl:inline-flex"
            title={activeModelMeta.architecture}
          >
            <span>Active Engine: {activeModelMeta.name}</span>
          </span>

          <button
            type="button"
            onClick={() => void refreshBackendStatus()}
            disabled={isCheckingBackend}
            title="Click to re-ping Python ML Backend"
            className={`hidden cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all hover:opacity-90 disabled:opacity-60 sm:inline-flex ${
              backendConnected ? 'badge-safe' : 'badge-review'
            }`}
          >
            <RefreshCw
              className={`h-3 w-3 ${isCheckingBackend ? 'animate-spin' : ''}`}
            />
            <span>
              {backendConnected
                ? 'Engine: Python ML API'
                : 'Engine: Browser Fallback'}
            </span>
          </button>

          {onOpenTour && (
            <button
              type="button"
              onClick={onOpenTour}
              title="Open Product Tour"
              className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#4F46E5]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Product Tour</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => routerNavigate('/dashboard/settings')}
            title="Open Account Settings & Custom Rules"
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#D6CCC2]/50 bg-white/70 px-2.5 py-1.5 transition hover:border-indigo-300 hover:bg-white sm:px-3"
          >
            <span className="max-w-[110px] truncate text-xs font-bold text-[#1E1B18] sm:max-w-none">
              {currentUser?.name ?? 'Researcher'}
            </span>
            <span
              className={`hidden items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold sm:inline-flex ${
                isResearcher
                  ? 'bg-[#4F46E5]/12 text-[#4F46E5] ring-1 ring-[#4F46E5]/25'
                  : 'badge-review'
              }`}
            >
              {isResearcher ? (
                <FlaskConical className="h-3 w-3" />
              ) : (
                <UserCheck className="h-3 w-3" />
              )}
              <span>{currentUser?.role ?? 'Human Moderator'}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="glass-button-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#991B1B]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

