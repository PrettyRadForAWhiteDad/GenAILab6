import { useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { AlertStatus, AuditRecord, BrandAlert } from '../shared/types.ts';
import { AuditInspector } from './AuditInspector.tsx';

interface AuditLogViewProps {
  audits: AuditRecord[];
  alerts: BrandAlert[];
  onUpdateAlertStatus: (alertId: string, status: AlertStatus, note?: string) => Promise<void>;
  onNavigateToCapture: () => void;
  onNavigateToAlerts: () => void;
}

export function AuditLogView({
  audits,
  alerts,
  onUpdateAlertStatus,
  onNavigateToCapture,
  onNavigateToAlerts,
}: AuditLogViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [complianceFilter, setComplianceFilter] = useState<'all' | 'compliant' | 'partial' | 'non_compliant'>('all');
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);

  const selectedAudit = audits.find((a) => a.id === selectedAuditId) || null;

  const filtered = audits.filter((audit) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      audit.storeName.toLowerCase().includes(q) ||
      audit.clientBrand.toLowerCase().includes(q) ||
      audit.repName.toLowerCase().includes(q) ||
      audit.planogramName.toLowerCase().includes(q);
    const matchesCompliance = complianceFilter === 'all' || audit.promoCompliance === complianceFilter;
    return matchesSearch && matchesCompliance;
  });

  if (selectedAudit) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <button
            type="button"
            onClick={() => setSelectedAuditId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Audit Log</span>
          </button>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {selectedAudit.storeName} · {selectedAudit.id.toUpperCase()}
          </span>
        </div>

        <AuditInspector
          audit={selectedAudit}
          alerts={alerts}
          onUpdateAlertStatus={onUpdateAlertStatus}
          onNavigateToAlerts={onNavigateToAlerts}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search store, brand, rep, or planogram..."
            className="w-full border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 self-start">
          {(
            [
              { id: 'all', label: 'All Audits' },
              { id: 'compliant', label: 'Compliant' },
              { id: 'partial', label: 'Partial' },
              { id: 'non_compliant', label: 'Non-Compliant' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setComplianceFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                complianceFilter === tab.id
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
        <div className="border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">No shelf audits match your current filters.</p>
          <p className="text-xs text-slate-500">
            Clear your search criteria or capture a new store shelf photo to create an audit record.
          </p>
          <button
            type="button"
            onClick={onNavigateToCapture}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800"
          >
            Capture Shelf Audit
          </button>
        </div>
      ) : (
        <div className="border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-3">Store &amp; Category</th>
                <th className="py-2.5 px-3">Target Brand</th>
                <th className="py-2.5 px-3">Field Rep</th>
                <th className="py-2.5 px-3 text-right">Share of Shelf</th>
                <th className="py-2.5 px-3 text-right">Stockouts</th>
                <th className="py-2.5 px-4">Promo Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((audit) => (
                <tr
                  key={audit.id}
                  onClick={() => setSelectedAuditId(audit.id)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {new Date(audit.createdAt).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-900">{audit.storeName}</div>
                    <div className="text-xs text-slate-500 truncate max-w-[260px]">{audit.planogramName}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-800 whitespace-nowrap">{audit.clientBrand}</td>
                  <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">{audit.repName}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-medium text-slate-900">{audit.shareOfShelfPct.toFixed(1)}%</span>
                    <span
                      className={`ml-1.5 text-xs ${
                        audit.shareOfShelfDeltaPct >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      ({audit.shareOfShelfDeltaPct >= 0 ? '+' : ''}
                      {audit.shareOfShelfDeltaPct.toFixed(1)}%)
                    </span>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                      audit.stockoutCount > 0 ? 'text-red-700 font-semibold' : 'text-slate-600'
                    }`}
                  >
                    {audit.stockoutCount}
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    <span
                      className={
                        audit.promoCompliance === 'compliant'
                          ? 'text-emerald-700 font-medium'
                          : audit.promoCompliance === 'partial'
                          ? 'text-amber-700 font-medium'
                          : 'text-red-700 font-semibold'
                      }
                    >
                      {audit.promoCompliance === 'compliant'
                        ? 'Compliant'
                        : audit.promoCompliance === 'partial'
                        ? 'Partial'
                        : 'Non-Compliant'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
