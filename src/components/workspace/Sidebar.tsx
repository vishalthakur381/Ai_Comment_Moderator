import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  Scale,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useModeration } from '../../context/ModerationContext';
import { useNavigation } from '../../context/NavigationContext';
import { PROJECT_INFO } from '../../data/researchData';
import { SPRING_SNAPPY } from '../../utils/motion';
import { WORKSPACE_TABS, type WorkspaceTabId } from './types';

interface SidebarProps {
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const TAB_ICONS: Record<WorkspaceTabId, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  live_tester: ShieldCheck,
  bulk_upload: FileSpreadsheet,
  model_comparison: BarChart3,
  bias_fairness: Scale,
  api_keys: KeyRound,
  settings: Settings,
  project_info: BookOpen,
};

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { currentUser } = useAuth();
  const { stats } = useModeration();
  const { navigate } = useNavigation();

  const isResearcher = currentUser?.role === 'Lead Researcher';

  const handleTabClick = (tab: WorkspaceTabId) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="glass-elevated flex h-full flex-col justify-between rounded-2xl p-4">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#D6CCC2]/45 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-[#1E1B18]">
                {PROJECT_INFO.name}
              </p>
              <p className="font-mono text-[10px] font-semibold text-[#4F46E5] uppercase">
                {PROJECT_INFO.vendor}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={onCloseMobile}
            className="glass-button-secondary flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#57534E] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Workspace Navigation" className="mt-4 space-y-1.5">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                className={`relative z-10 flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors sm:text-[13px] ${
                  isActive
                    ? 'text-white'
                    : 'text-[#57534E] hover:bg-white/70 hover:text-[#1E1B18]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="workspace-active-tab"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 -z-10 rounded-xl bg-[#4F46E5] shadow-sm shadow-indigo-500/25"
                  />
                )}
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[#57534E]'
                    }`}
                  />
                  <span>{tab.label}</span>
                </span>

                {tab.id === 'dashboard' && stats.pendingCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {stats.pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Role Permission Card & Back to Landing */}
      <div className="mt-6 space-y-3 border-t border-[#D6CCC2]/45 pt-4">
        <div className="rounded-xl border border-[#D6CCC2]/55 bg-[#FDFBF7]/85 p-3.5">
          <div className="flex items-center gap-2">
            {isResearcher ? (
              <FlaskConical className="h-4 w-4 shrink-0 text-[#4F46E5]" />
            ) : (
              <UserCheck className="h-4 w-4 shrink-0 text-[#D97706]" />
            )}
            <span className="text-xs font-bold text-[#1E1B18]">
              {currentUser?.role ?? 'Moderator'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E]">
            {isResearcher
              ? 'Full access: Model Comparison, Bias Lab, Live Tester & HITL Queue.'
              : 'Moderator access: Live Comment Tester & Human Review Queue.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('landing')}
          className="glass-button-secondary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1E1B18]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Landing Page</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Sidebar */}
      <aside className="hidden lg:sticky lg:top-5 lg:block lg:h-[calc(100vh-2.5rem)] lg:w-72 lg:shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#1E1B18]/25 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-80 max-w-[85vw] p-3">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

