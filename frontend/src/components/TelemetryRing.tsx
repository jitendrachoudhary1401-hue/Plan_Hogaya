export function TelemetryRing({
  percent,
  label,
  colorClass = 'text-primary',
}: {
  percent: number;
  label: string;
  colorClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-20 h-20 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
          <path
            className="text-surface-container-high"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <path
            className={`${colorClass} transition-all duration-700 ease-out`}
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="currentColor"
            strokeDasharray={`${clamped}, 100`}
            strokeLinecap="round"
            strokeWidth="3.2"
          />
        </svg>
        <span className="absolute font-data-mono text-xs font-bold text-on-surface">{clamped}%</span>
      </div>
      <span className="text-[11px] font-semibold text-on-surface-variant">{label}</span>
    </div>
  );
}
