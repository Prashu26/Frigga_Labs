import { Activity } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export default function Logo({ variant = 'dark', compact = false }) {
  const dark = variant === 'dark';

  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl shadow-sm',
          dark
            ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/20'
            : 'bg-slate-900 text-emerald-400',
        )}
      >
        <Activity aria-hidden="true" className="h-5 w-5" />
      </span>
      {!compact ? (
        <span className="min-w-0">
          <span
            className={cn(
              'block text-base font-semibold tracking-tight',
              dark ? 'text-white' : 'text-slate-900',
            )}
          >
            PulseWatch
          </span>
          <span
            className={cn(
              'block text-[10px] font-medium uppercase tracking-[0.18em]',
              dark ? 'text-slate-500' : 'text-slate-400',
            )}
          >
            Uptime monitoring
          </span>
        </span>
      ) : null}
    </div>
  );
}
