import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { buttonClasses } from '../components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
          <SearchX aria-hidden="true" className="h-8 w-8" />
        </span>
        <p className="mt-6 text-sm font-semibold text-emerald-600">404</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you requested does not exist or was moved.
        </p>
        <Link to="/" className={`${buttonClasses('primary', 'md')} mt-6`}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
