'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Inbox } from 'lucide-react';
import { ApiError } from '@/lib/api';

export function AlertBanner({
  type = 'error',
  title,
  message,
  requestId,
  action,
}: {
  type?: 'error' | 'success' | 'info';
  title?: string;
  message: string;
  requestId?: string;
  action?: React.ReactNode;
}) {
  const styles = {
    error: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    info: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  }[type];

  const Icon = type === 'success' ? CheckCircle2 : AlertCircle;

  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 text-xs ${styles}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-1">
          {title && <div className="font-semibold text-sm">{title}</div>}
          <div className="leading-relaxed">{message}</div>
          {requestId && (
            <div className="font-mono text-[11px] opacity-80">Request ID: {requestId}</div>
          )}
        </div>
      </div>
      {action}
    </div>
  );
}

export function ErrorFromException({ error }: { error: unknown }) {
  if (!error) return null;
  if (error instanceof ApiError) {
    return <AlertBanner type="error" title={error.code} message={error.message} requestId={error.requestId} />;
  }
  return (
    <AlertBanner
      type="error"
      message={error instanceof Error ? error.message : 'Something went wrong. Please retry.'}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-elevated text-ink-secondary">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="font-headline text-base font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-ink-secondary leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
