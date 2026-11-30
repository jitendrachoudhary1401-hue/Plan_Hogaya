import React from 'react';

type BadgeVariant =
  | 'confirmed'
  | 'estimated'
  | 'at_risk'
  | 'needs_verification'
  | 'urgent'
  | 'demo'
  | 'neutral';

const STYLES: Record<BadgeVariant, { cls: string; icon: string; defaultLabel: string }> = {
  confirmed: {
    cls: 'bg-secondary-fixed text-on-secondary-fixed',
    icon: 'check_circle',
    defaultLabel: 'Confirmed',
  },
  estimated: {
    cls: 'bg-primary-fixed text-on-primary-fixed-variant',
    icon: 'analytics',
    defaultLabel: 'Estimated',
  },
  at_risk: {
    cls: 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
    icon: 'schedule',
    defaultLabel: 'At Risk',
  },
  needs_verification: {
    cls: 'bg-surface-container-highest text-on-surface border border-outline-variant',
    icon: 'help',
    defaultLabel: 'Needs Verification',
  },
  urgent: {
    cls: 'bg-error-container text-on-error-container',
    icon: 'error',
    defaultLabel: 'Urgent',
  },
  demo: {
    cls: 'bg-surface-container text-on-surface-variant border border-outline-variant',
    icon: 'science',
    defaultLabel: 'Demo Fixture',
  },
  neutral: {
    cls: 'bg-surface-container-high text-on-surface-variant',
    icon: 'info',
    defaultLabel: 'Info',
  },
};

export function TrustBadge({
  variant,
  label,
}: {
  variant: BadgeVariant;
  label?: string;
}): React.ReactElement {
  const cfg = STYLES[variant] || STYLES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold leading-tight ${cfg.cls}`}
    >
      <span className="material-symbols-outlined text-[13px]">{cfg.icon}</span>
      <span>{label || cfg.defaultLabel}</span>
    </span>
  );
}
