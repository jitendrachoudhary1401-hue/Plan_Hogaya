import React from 'react';

export function Card({
  children,
  className = '',
  elevated = false,
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  interactive?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-line ${
        elevated ? 'bg-elevated shadow-elevated' : 'bg-surface shadow-card'
      } ${
        interactive
          ? 'transition-all duration-200 hover:border-line-strong hover:shadow-elevated'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
