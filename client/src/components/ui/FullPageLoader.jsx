import { Activity } from 'lucide-react';
import Spinner from '../ui/Spinner.jsx';

export default function FullPageLoader({ label = 'Loading PulseWatch…' }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400 shadow-lg">
          <Activity aria-hidden="true" className="h-7 w-7" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">PulseWatch</p>
          <p className="mt-1 text-sm text-slate-500">{label}</p>
        </div>
        <Spinner className="h-5 w-5 text-emerald-600" />
      </div>
    </div>
  );
}
