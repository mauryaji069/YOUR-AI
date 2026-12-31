import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { sanitizeUserError } from '../utils/resilience';
import { BrandLogo } from './BrandLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: sanitizeUserError(error),
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught error:', error.message, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8FF] dark:bg-[#080D1A] text-[#0F172A] dark:text-[#EEF2FF] p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#10182B] border border-[#E4E7F5] dark:border-slate-800 cloud-card p-8 text-center">
            <div className="mx-auto mb-5 flex justify-center">
              <BrandLogo size={52} priority className="ring-1 ring-black/10 dark:ring-white/10" />
            </div>
            <div className="mx-auto mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <h1 className="font-display text-xl mb-2">Something went wrong</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004AC6] hover:bg-[#003CA3] text-white px-5 py-2.5 text-sm font-medium transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                Try again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE2F3] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-medium transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
