import { formatDateTime, formatMs } from '../../lib/format.js';
import { StatusBadge } from '../ui/Badge.jsx';
import Skeleton from '../ui/Skeleton.jsx';

export default function ChecksTable({ logs, loading = false }) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
        No checks recorded yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <caption className="sr-only">Recent checks for this monitor</caption>
        <thead>
          <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
            <th scope="col" className="pb-3 pr-4">
              Status
            </th>
            <th scope="col" className="pb-3 pr-4">
              Checked
            </th>
            <th scope="col" className="pb-3 pr-4">
              HTTP
            </th>
            <th scope="col" className="pb-3 pr-4">
              Latency
            </th>
            <th scope="col" className="pb-3">
              Detail
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {logs.map((log) => (
            <tr key={log._id} className="align-top">
              <td className="whitespace-nowrap py-3 pr-4">
                <StatusBadge status={log.status} />
              </td>
              <td className="whitespace-nowrap py-3 pr-4 text-slate-600">
                {formatDateTime(log.checkedAt)}
              </td>
              <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-slate-600">
                {log.httpStatus ?? '—'}
              </td>
              <td className="whitespace-nowrap py-3 pr-4 text-slate-600">
                {formatMs(log.responseTimeMs)}
              </td>
              <td className="max-w-[18rem] py-3 text-xs text-slate-500">
                <span className="block truncate" title={log.errorMessage ?? ''}>
                  {log.errorMessage ?? '—'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
