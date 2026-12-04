import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BiasFairnessView } from '../components/workspace/BiasFairnessView';
import { BulkModerationView } from '../components/workspace/BulkModerationView';
import { DeveloperApiHubView } from '../components/workspace/DeveloperApiHubView';
import { LiveCommentTesterView } from '../components/workspace/LiveCommentTesterView';
import { ModelComparisonView } from '../components/workspace/ModelComparisonView';
import { ModeratorDashboardView } from '../components/workspace/ModeratorDashboardView';
import {
  getTourSeenKey,
  NEW_SIGNUP_TOUR_FLAG_KEY,
  NEW_SIGNUP_USER_KEY,
  OnboardingTour,
} from '../components/workspace/OnboardingTour';
import { ProjectInfoView } from '../components/workspace/ProjectInfoView';
import { SettingsView } from '../components/workspace/SettingsView';
import { Sidebar } from '../components/workspace/Sidebar';
import { TopHeader } from '../components/workspace/TopHeader';
import {
  pathToTabId,
  TAB_TO_PATH,
  type WorkspaceTabId,
} from '../components/workspace/types';
import { useAuth } from '../context/AuthContext';
import { EASE_LUXE } from '../utils/motion';

function markTourConsumed(userKey: string): void {
  try {
    localStorage.removeItem(NEW_SIGNUP_TOUR_FLAG_KEY);
    localStorage.removeItem(NEW_SIGNUP_USER_KEY);
    localStorage.setItem(getTourSeenKey(userKey), 'true');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function consumeNewSignupTourEligibility(userKey: string): boolean {
  try {
    const pending = localStorage.getItem(NEW_SIGNUP_TOUR_FLAG_KEY) === 'true';
    if (!pending) return false;
    const pendingUser = localStorage.getItem(NEW_SIGNUP_USER_KEY);
    if (pendingUser && pendingUser !== userKey) return false;
    const alreadySeen = localStorage.getItem(getTourSeenKey(userKey)) === 'true';
    if (alreadySeen) {
      localStorage.removeItem(NEW_SIGNUP_TOUR_FLAG_KEY);
      localStorage.removeItem(NEW_SIGNUP_USER_KEY);
      return false;
    }
    markTourConsumed(userKey);
    return true;
  } catch {
    return false;
  }
}

export function WorkspacePage() {
  const { currentUser } = useAuth();
  const userKey = currentUser?.id ?? currentUser?.email ?? 'guest';
  const location = useLocation();
  const routerNavigate = useNavigate();
  const activeTab = pathToTabId(location.pathname);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() =>
    consumeNewSignupTourEligibility(userKey)
  );

  const handleSelectTab = useCallback(
    (tab: WorkspaceTabId) => {
      routerNavigate(TAB_TO_PATH[tab]);
    },
    [routerNavigate]
  );

  const handleCloseTour = () => {
    setTourOpen(false);
    markTourConsumed(userKey);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-[1440px] gap-5 p-4 sm:p-5 lg:gap-6">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <TopHeader
          activeTab={activeTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenTour={() => setTourOpen(true)}
        />

        <main className="flex-1 pb-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_LUXE }}
            >
              {activeTab === 'dashboard' && (
                <ModeratorDashboardView onNavigateTab={handleSelectTab} />
              )}
              {activeTab === 'live_tester' && (
                <LiveCommentTesterView onNavigateTab={handleSelectTab} />
              )}
              {activeTab === 'bulk_upload' && <BulkModerationView />}
              {activeTab === 'model_comparison' && (
                <ModelComparisonView onNavigateTab={handleSelectTab} />
              )}
              {activeTab === 'bias_fairness' && (
                <BiasFairnessView onNavigateTab={handleSelectTab} />
              )}
              {activeTab === 'api_keys' && <DeveloperApiHubView />}
              {activeTab === 'settings' && <SettingsView />}
              {activeTab === 'project_info' && (
                <ProjectInfoView onNavigateTab={handleSelectTab} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <OnboardingTour
        isOpen={tourOpen}
        onClose={handleCloseTour}
        onHighlightTab={handleSelectTab}
      />
    </div>
  );
}
