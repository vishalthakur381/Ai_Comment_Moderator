import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { PROJECT_INFO } from '../../data/researchData';
import { EASE_LUXE } from '../../utils/motion';

const NAV_LINKS = [
  { label: 'Architecture', href: '#model-architecture' },
  { label: 'Use Cases', href: '#use-cases' },
  { label: 'API & Benchmarks', href: '#developer-api' },
  { label: 'Fairness', href: '#fairness-bias' },
  { label: 'Plans & FAQ', href: '#plans-faq' },
];

export function Navbar() {
  const { currentUser } = useAuth();
  const { navigate } = useNavigation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <motion.header
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE_LUXE }}
      className="sticky top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8"
    >
      <nav
        aria-label="Primary Navigation"
        className="glass-nav mx-auto max-w-7xl rounded-2xl px-4 py-3 sm:px-6"
      >
        <div className="flex items-center justify-between gap-4">
          {/* Brand Logo + Title + Enterprise Pill */}
          <a
            href="#top"
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-sm shadow-indigo-500/25">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold tracking-tight text-[#1E1B18] sm:text-lg">
                {PROJECT_INFO.name}
              </span>
              <span className="glass-pill hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#4F46E5] sm:inline-flex">
                {PROJECT_INFO.vendor}
              </span>
            </div>
          </a>

          {/* Desktop Anchor Links */}
          <div className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[#57534E] transition-colors hover:text-[#1E1B18]"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Right CTA Buttons */}
          <div className="hidden items-center gap-2.5 sm:flex">
            {currentUser ? (
              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] hover:shadow-md hover:shadow-indigo-500/30"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('auth-signin')}
                  className="glass-button-secondary cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-[#1E1B18]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('auth-signup')}
                  className="cursor-pointer rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] hover:shadow-md hover:shadow-indigo-500/30"
                >
                  Start Free Trial
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="glass-button-secondary flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#1E1B18] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_LUXE }}
              className="mt-3 overflow-hidden border-t border-[#D6CCC2]/45 pt-3 lg:hidden"
            >
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-[#57534E] transition-colors hover:bg-white/50 hover:text-[#1E1B18]"
                >
                  {link.label}
                </a>
              ))}
              <div className="mt-2 flex items-center gap-2 sm:hidden">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('workspace');
                    }}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        navigate('auth-signin');
                      }}
                      className="glass-button-secondary flex-1 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-[#1E1B18]"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        navigate('auth-signup');
                      }}
                      className="flex-1 cursor-pointer rounded-xl bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white"
                    >
                      Start Free Trial
                    </button>
                  </>
                )}
              </div>
            </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </motion.header>
  );
}
