import { cn } from '../../lib/cn.js';
import Card from './Card.jsx';
import Skeleton from './Skeleton.jsx';

const TONES = {
  slate: 'bg-slate-100 text-slate-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  sky: 'bg-sky-50 text-sky-600',
};

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'slate',
  loading = false,
  className,
}) {
  return (
    <Card className={cn('flex items-start justify-between gap-4 p-5', className)}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-24" />
        ) : (
          <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
        )}
        {hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
      </div>
      {Icon ? (
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            TONES[tone] ?? TONES.slate,
          )}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
      ) : null}
    </Card>
  );
}
