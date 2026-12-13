import Spinner from './Spinner.jsx';

export default function PageLoading({ label = 'Loading page…' }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Spinner className="h-6 w-6 text-emerald-600" />
        <p className="text-sm text-slate-500">{label}</p>
      </div>
    </div>
  );
}
