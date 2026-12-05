'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  Radio,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export function ProvenanceBadge({
  provenance,
  className = '',
}: {
  provenance: string;
  className?: string;
}) {
  const norm = provenance.toUpperCase();
  const styles: Record<string, { wrap: string; label: string; Icon: React.ElementType }> = {
    LIVE_PROVIDER: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      label: 'Live Provider',
      Icon: Radio,
    },
    SANDBOX: {
      wrap: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
      label: 'Sandbox Provider',
      Icon: FlaskConical,
    },
    DEMO_ESTIMATE: {
      wrap: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      label: 'Demo Estimate',
      Icon: Sparkles,
    },
    SIMULATED_EVENT: {
      wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      label: 'Simulated Event',
      Icon: AlertTriangle,
    },
    MANUAL: {
      wrap: 'border-slate-400/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
      label: 'Manual Entry',
      Icon: Clock,
    },
  };

  const cfg = styles[norm] || styles.SANDBOX;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${cfg.wrap} ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({
  status,
  className = '',
}: {
  status: string;
  className?: string;
}) {
  const norm = status.toUpperCase();
  const styles: Record<string, { wrap: string; Icon: React.ElementType; label?: string }> = {
    HEALTHY: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
    SAFE: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
    CONFIRMED: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
    COMPLETED: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
    ACTIVE: {
      wrap: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
      Icon: Radio,
    },
    MODIFIED: {
      wrap: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
      Icon: CheckCircle2,
    },
    APPROVED: {
      wrap: 'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
      Icon: CheckCircle2,
    },
    RESOLVED: {
      wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
    WATCH: {
      wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      Icon: Clock,
    },
    TIGHT: {
      wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      Icon: AlertTriangle,
    },
    DOWNSTREAM: {
      wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      Icon: Clock,
    },
    ESTIMATED_REFUND: {
      wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      Icon: Clock,
      label: 'Estimated Refund',
    },
    REFUND_REQUESTED: {
      wrap: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
      Icon: Clock,
      label: 'Refund Requested',
    },
    AT_RISK: {
      wrap: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      Icon: ShieldAlert,
      label: 'At Risk',
    },
    DIRECT: {
      wrap: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      Icon: ShieldAlert,
      label: 'Direct Impact',
    },
    DISRUPTED: {
      wrap: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      Icon: ShieldAlert,
    },
    INFEASIBLE: {
      wrap: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      Icon: ShieldAlert,
    },
    CANCELLED: {
      wrap: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      Icon: ShieldAlert,
    },
    NEEDS_VERIFICATION: {
      wrap: 'border-slate-400/35 bg-slate-500/10 text-slate-700 dark:text-slate-300',
      Icon: HelpCircle,
      label: 'Needs Verification',
    },
    PROPOSED: {
      wrap: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      Icon: Sparkles,
    },
    DRAFT: {
      wrap: 'border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-300',
      Icon: Clock,
    },
  };

  const cfg = styles[norm] || {
    wrap: 'border-slate-400/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
    Icon: Clock,
  };
  const Icon = cfg.Icon;
  const text = cfg.label || status.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize tracking-wide ${cfg.wrap} ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {text}
    </span>
  );
}
