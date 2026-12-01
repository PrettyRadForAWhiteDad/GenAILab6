import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { AlertStatus, BrandAlert } from '../shared/types.ts';

interface AlertsViewProps {
  alerts: BrandAlert[];
  onUpdateAlertStatus: (alertId: string, status: AlertStatus, note?: string) => Promise<void>;
}

export function AlertsView({ alerts, onUpdateAlertStatus }: AlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('all');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = alerts.filter((a) => statusFilter === 'all' || a.status === statusFilter);
  const openCount = alerts.filter((a) => a.status === 'open').length;
  const criticalCount = alerts.filter((a) => a.status !== 'resolved' && a.severity === 'critical').length;

  async function handleAction(alertId: string, nextStatus: AlertStatus) {
    setUpdatingId(alertId);
    try {
      await onUpdateAlertStatus(alertId, nextStatus, notesById[alertId]);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header summary & Filter tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-sm text-slate-600">
          <span className="font-mono tabular-nums font-semibold text-slate-900">{openCount}</span> open alerts
          <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
          <span className="font-mono tabular-nums font-semibold text-red-700">{criticalCount}</span> critical unresolved
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 self-start">
          {(
            [
              { id: 'all', label: 'All Alerts' },
              { id: 'open', label: 'Open' },
              { id: 'acknowledged', label: 'Acknowledged' },
              { id: 'resolved', label: 'Resolved' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-slate-200 bg-white p-10 text-center space-y-2">
          <CheckCircle2 className="h-7 w-7 text-emerald-600 mx-auto" />
          <p className="text-sm font-medium text-slate-900">No alerts in this queue.</p>
          <p className="text-xs text-slate-500">
            New stockout, promo compliance, and price undercut alerts appear automatically when field reps submit shelf audits.
          </p>
        </div>
      ) : (
        <div className="border border-slate-200 bg-white divide-y divide-slate-200">
          {filtered.map((alert) => (
            <div key={alert.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {alert.severity === 'critical' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Critical
                    </span>
                  ) : alert.severity === 'warning' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Warning
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                      <Info className="h-3.5 w-3.5" />
                      Opportunity
                    </span>
                  )}
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-900">{alert.storeName}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-600">{alert.brand}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {new Date(alert.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={
                      alert.status === 'resolved'
                        ? 'text-emerald-700 font-medium'
                        : alert.status === 'acknowledged'
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-800 font-medium'
                    }
                  >
                    {alert.status === 'resolved'
                      ? 'Resolved'
                      : alert.status === 'acknowledged'
                      ? 'Acknowledged'
                      : 'Open'}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900">{alert.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{alert.detail}</p>
                <p className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Recommended Action:</span>{' '}
                  {alert.recommendedAction}
                </p>
                {alert.resolvedNote && (
                  <p className="text-xs text-emerald-700">
                    <span className="font-semibold">Resolution Note:</span> {alert.resolvedNote}
                  </p>
                )}
              </div>

              {alert.status !== 'resolved' && (
                <div className="lg:w-72 shrink-0 space-y-2.5">
                  <input
                    type="text"
                    value={notesById[alert.id] ?? ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [alert.id]: e.target.value }))}
                    placeholder="Add dispatch / resolution note..."
                    className="w-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                  <div className="flex items-center gap-2">
                    {alert.status === 'open' && (
                      <button
                        type="button"
                        disabled={updatingId === alert.id}
                        onClick={() => handleAction(alert.id, 'acknowledged')}
                        className="flex-1 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingId === alert.id}
                      onClick={() => handleAction(alert.id, 'resolved')}
                      className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
