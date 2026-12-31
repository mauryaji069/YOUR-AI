import React from 'react';
import { AlertCircle, Gauge } from 'lucide-react';
import type { ImageQuotaStatus } from '../../types';
import type { StudyMedium } from '../../utils/studyScope';
import { buildToolkitUsageDisplay, MAX_DAILY_TOOLKIT_REQUESTS } from '../../utils/toolkitSelection';

interface ToolkitQuotaChipProps {
  quota: ImageQuotaStatus | null;
  medium?: StudyMedium;
  compact?: boolean;
}

export function ToolkitQuotaChip({ quota, medium = 'en', compact = false }: ToolkitQuotaChipProps) {
  const usage = buildToolkitUsageDisplay(
    quota?.used ?? 0,
    quota?.limit ?? MAX_DAILY_TOOLKIT_REQUESTS,
    medium === 'hi' ? 'hi' : 'en'
  );
  const ratio = Math.min(100, Math.max(0, Math.round((usage.used / Math.max(1, usage.limit)) * 100)));

  return (
    <div
      data-testid="toolkit-usage-indicator"
      className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
        usage.reached
          ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-200'
          : 'border-[#DCE2F3] dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200'
      }`}
    >
      <Gauge
        className={`h-3.5 w-3.5 shrink-0 ${
          usage.reached ? 'text-rose-600 dark:text-rose-400' : 'text-[#004AC6] dark:text-[#60A5FA]'
        }`}
      />
      <div className={`flex ${compact ? 'flex-row items-center gap-2' : 'flex-col sm:flex-row sm:items-center sm:gap-2'} leading-tight`}>
        <span className="font-semibold tabular-nums whitespace-nowrap" data-testid="toolkit-usage-used">
          {usage.usedLabel}
        </span>
        <span
          className={`text-[11px] tabular-nums whitespace-nowrap ${
            usage.reached
              ? 'font-medium text-rose-600 dark:text-rose-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
          data-testid="toolkit-usage-remaining"
        >
          {usage.remainingLabel}
        </span>
      </div>
      {!compact && (
        <div
          className="hidden sm:block w-14 h-1.5 rounded-full bg-[#E8ECFA] dark:bg-slate-700 overflow-hidden shrink-0"
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              usage.reached ? 'bg-rose-500' : 'bg-[#004AC6]'
            }`}
            style={{ width: `${ratio}%` }}
          />
        </div>
      )}
    </div>
  );
}

interface ToolkitLimitReachedBannerProps {
  quota: ImageQuotaStatus | null;
  medium?: StudyMedium;
  className?: string;
}

export function ToolkitLimitReachedBanner({
  quota,
  medium = 'en',
  className = '',
}: ToolkitLimitReachedBannerProps) {
  const usage = buildToolkitUsageDisplay(
    quota?.used ?? 0,
    quota?.limit ?? MAX_DAILY_TOOLKIT_REQUESTS,
    medium === 'hi' ? 'hi' : 'en'
  );
  if (!usage.reached) return null;

  return (
    <div
      role="alert"
      data-testid="toolkit-limit-reached-banner"
      className={`rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-rose-900 dark:text-rose-100 flex items-start gap-3 ${className}`}
    >
      <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
      <div className="space-y-0.5 text-xs sm:text-sm leading-relaxed">
        <div className="font-bold">{usage.limitTitle}</div>
        <p className="text-rose-800 dark:text-rose-200">{usage.limitBody}</p>
      </div>
    </div>
  );
}
