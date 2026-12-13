import { cn } from '../../lib/cn.js';

export default function Card({ as: Component = 'div', className, children, ...props }) {
  return (
    <Component
      className={cn(
        'rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
