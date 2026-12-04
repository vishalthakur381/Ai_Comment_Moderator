import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../components/ui/GlassCard';
import { useAuth } from '../context/AuthContext';

export function NotFoundPage() {
  const routerNavigate = useNavigate();
  const { currentUser } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <GlassCard variant="elevated" className="w-full max-w-md p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4F46E5]/12 text-[#4F46E5]">
          <Compass className="h-6 w-6" />
        </span>

        <p className="mt-4 font-mono text-xs font-bold tracking-widest text-[#D97706] uppercase">
          404 • Route Not Found
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E1B18]">
          This Page Does Not Exist
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
          The route you requested could not be found. Return to the public
          homepage or open your Trust &amp; Safety Console.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => routerNavigate('/')}
            className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => routerNavigate('/dashboard')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 hover:bg-[#4338CA]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Open Dashboard</span>
            </button>
          )}
        </div>
      </GlassCard>
    </div>
  );
}

