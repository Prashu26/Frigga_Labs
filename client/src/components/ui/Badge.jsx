import { cn } from '../../lib/cn.js';

const TONES = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-500/10',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/20',
};

const DOT_TONES = {
  neutral: 'bg-slate-400',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
};

export function Badge({ tone = 'neutral', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        TONES[tone] ?? TONES.neutral,
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn('h-1.5 w-1.5 rounded-full', DOT_TONES[tone] ?? DOT_TONES.neutral)}
        />
      ) : null}
      {children}
    </span>
  );
}

const STATUS_CONFIG = {
  PENDING: { label: 'Pending', tone: 'neutral' },
  UP: { label: 'Up', tone: 'emerald' },
  DEGRADED: { label: 'Degraded', tone: 'amber' },
  DOWN: { label: 'Down', tone: 'rose' },
  OPEN: { label: 'Open', tone: 'rose' },
  RESOLVED: { label: 'Resolved', tone: 'emerald' },
};

export function StatusBadge({ status, className }) {
  const config = STATUS_CONFIG[status] ?? {
    label: status ?? 'Unknown',
    tone: 'neutral',
  };

  return (
    <Badge tone={config.tone} dot className={className}>
      {config.label}
    </Badge>
  );
}
