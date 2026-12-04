import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Home, RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
      errorStack: error.stack ?? '',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Global ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FDFBF7] to-[#F5EFE6] px-4 py-10 text-[#1E1B18]">
        <div className="glass-elevated w-full max-w-lg rounded-3xl border border-stone-200/80 p-7 shadow-2xl">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#1E1B18]">
                Something went wrong
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#57534E]">
                An unexpected client-side error occurred. Your saved workspace rules
                and history remain intact.
              </p>
            </div>
          </div>

          <details className="mt-5 rounded-2xl border border-stone-200/80 bg-white/75 p-3.5 text-xs">
            <summary className="cursor-pointer font-semibold text-[#57534E]">
              Technical Error Summary
            </summary>
            <p className="mt-2 font-mono text-[11px] font-semibold text-rose-700">
              {this.state.errorMessage}
            </p>
            {this.state.errorStack && (
              <pre className="mt-2 max-h-36 overflow-auto font-mono text-[10px] text-[#78716C]">
                {this.state.errorStack}
              </pre>
            )}
          </details>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-[#4338CA]"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Workspace
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="glass-button-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#1E1B18]"
            >
              <Home className="h-4 w-4" />
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}

