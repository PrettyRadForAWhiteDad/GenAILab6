import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  PackageX,
  Tag,
} from 'lucide-react';
import type {
  AlertStatus,
  AuditRecord,
  BrandAlert,
  PromoComplianceStatus,
  StockStatus,
} from '../shared/types.ts';

interface AuditInspectorProps {
  audit: AuditRecord;
  alerts: BrandAlert[];
  onUpdateAlertStatus: (alertId: string, status: AlertStatus, note?: string) => Promise<void>;
  onNavigateToAlerts?: () => void;
}

function formatComplianceLabel(status: PromoComplianceStatus): {
  label: string;
  colorClass: string;
} {
  if (status === 'compliant') {
    return { label: 'Compliant', colorClass: 'text-emerald-700' };
  }
  if (status === 'partial') {
    return { label: 'Partial Compliance', colorClass: 'text-amber-700' };
  }
  return { label: 'Non-Compliant', colorClass: 'text-red-700' };
}

function formatStockStatus(status: StockStatus): {
  label: string;
  colorClass: string;
} {
  if (status === 'stockout') {
    return { label: 'Stockout', colorClass: 'text-red-700 font-semibold' };
  }
  if (status === 'low_stock') {
    return { label: 'Low Stock', colorClass: 'text-amber-700 font-medium' };
  }
  return { label: 'In Stock', colorClass: 'text-emerald-700' };
}

export function AuditInspector({
  audit,
  alerts,
  onUpdateAlertStatus,
  onNavigateToAlerts,
}: AuditInspectorProps) {
  const [imgError, setImgError] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const complianceMeta = formatComplianceLabel(audit.promoCompliance);
  const auditAlerts = alerts.filter((a) => a.auditId === audit.id);
  const competitorFacings = Math.max(0, audit.totalCategoryFacings - audit.clientFacings);
  const competitorPct =
    audit.totalCategoryFacings > 0
      ? Number(((competitorFacings / audit.totalCategoryFacings) * 100).toFixed(1))
      : 0;

  async function handleAlertAction(alertId: string, status: AlertStatus) {
    setUpdatingId(alertId);
    try {
      await onUpdateAlertStatus(alertId, status);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* 4-column metric strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Share of Shelf ({audit.clientBrand})</div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {audit.shareOfShelfPct.toFixed(1)}%
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                audit.shareOfShelfDeltaPct >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {audit.shareOfShelfDeltaPct >= 0 ? '+' : ''}
              {audit.shareOfShelfDeltaPct.toFixed(1)}% vs {audit.targetShareOfShelfPct}% target
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Brand vs Category Facings</div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {audit.clientFacings} / {audit.totalCategoryFacings}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {competitorFacings} competitor
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Promotional Compliance</div>
          <div className="mt-1.5 flex items-center gap-2">
            {audit.promoCompliance === 'compliant' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle
                className={`h-4 w-4 shrink-0 ${
                  audit.promoCompliance === 'partial' ? 'text-amber-600' : 'text-red-600'
                }`}
              />
            )}
            <span className={`text-lg font-semibold tracking-tight ${complianceMeta.colorClass}`}>
              {complianceMeta.label}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Stockout &amp; Depletion Flags</div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span
              className={`text-2xl font-semibold tracking-tight font-mono tabular-nums ${
                audit.stockoutCount > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {audit.stockoutCount}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              stockouts · {audit.lowStockCount} low stock
            </span>
          </div>
        </div>
      </div>

      {/* Main split: Photo evidence + Analysis breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-slate-200 bg-white">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Captured Display Evidence</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {audit.storeName} · {audit.repName} ·{' '}
                <span className="font-mono tabular-nums">
                  {new Date(audit.createdAt).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
              {audit.id.toUpperCase()}
            </span>
          </div>

          <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
            {!imgError && audit.imageUrl ? (
              <img
                src={audit.imageUrl}
                alt={`Shelf audit at ${audit.storeName}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-100 text-slate-500">
                <PackageX className="h-8 w-8 mb-2 text-slate-400" />
                <p className="text-sm font-medium text-slate-700">Shelf photo preview unavailable</p>
                <p className="text-xs text-slate-500 mt-1">{audit.planogramName}</p>
              </div>
            )}
          </div>

          {/* Share of shelf bar */}
          <div className="p-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                {audit.clientBrand} ({audit.shareOfShelfPct.toFixed(1)}%)
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                Competitors ({competitorPct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-200 overflow-hidden flex">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, audit.shareOfShelfPct))}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">
              Planogram target: <span className="font-mono tabular-nums text-slate-700">{audit.targetShareOfShelfPct}%</span>{' '}
              ({audit.planogramName})
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Executive Audit Summary</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{audit.summary}</p>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Tag className="h-3.5 w-3.5 text-slate-400" />
                <span>Promotional Verification</span>
                <span aria-hidden="true">·</span>
                <span className={complianceMeta.colorClass}>{complianceMeta.label}</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-700">{audit.promoComplianceReason}</p>
            </div>

            {audit.discrepancies.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-xs font-semibold text-slate-900">Planogram &amp; Signage Discrepancies</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {audit.discrepancies.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {audit.competitorHighlights.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-xs font-semibold text-slate-900">Competitive Pricing &amp; Placement Notes</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {audit.competitorHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Alerts generated by this audit */}
          {auditAlerts.length > 0 && (
            <div className="border border-slate-200 bg-white">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Triggered Brand Manager Alerts ({auditAlerts.length})
                </h3>
                {onNavigateToAlerts && (
                  <button
                    type="button"
                    onClick={onNavigateToAlerts}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Open Triage Queue</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-200">
                {auditAlerts.map((alert) => {
                  const isResolved = alert.status === 'resolved';
                  const isAck = alert.status === 'acknowledged';
                  return (
                    <div key={alert.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-semibold ${
                              alert.severity === 'critical'
                                ? 'text-red-700'
                                : alert.severity === 'warning'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                            }`}
                          >
                            {alert.severity === 'critical'
                              ? 'Critical'
                              : alert.severity === 'warning'
                              ? 'Warning'
                              : 'Opportunity'}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-600">{alert.brand}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            {isResolved ? 'Resolved' : isAck ? 'Acknowledged' : 'Open'}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">{alert.title}</p>
                        <p className="text-xs text-slate-600">{alert.recommendedAction}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {alert.status === 'open' && (
                          <button
                            type="button"
                            disabled={updatingId === alert.id}
                            onClick={() => handleAlertAction(alert.id, 'acknowledged')}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            Acknowledge
                          </button>
                        )}
                        {alert.status !== 'resolved' && (
                          <button
                            type="button"
                            disabled={updatingId === alert.id}
                            onClick={() => handleAlertAction(alert.id, 'resolved')}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detected SKUs & Pricing Comparison Grid */}
      <div className="border border-slate-200 bg-white">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Detected Shelf Inventory &amp; Historical Pricing Match
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Facing counts, shelf-rail prices, and stock availability cross-referenced against planogram slots
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
            {audit.detectedSkus.length} SKUs detected
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Brand / Product</th>
                <th className="py-2.5 px-3">Tier</th>
                <th className="py-2.5 px-3 text-right">Facings (Obs / Exp)</th>
                <th className="py-2.5 px-3 text-right">Observed Price</th>
                <th className="py-2.5 px-3 text-right">Hist. MSRP</th>
                <th className="py-2.5 px-3 text-right">Price Delta</th>
                <th className="py-2.5 px-3">Promo Signage</th>
                <th className="py-2.5 px-4">Stock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {audit.detectedSkus.map((sku, idx) => {
                const stockMeta = formatStockStatus(sku.stockStatus);
                return (
                  <tr key={`${sku.brand}-${sku.productName}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">
                        {sku.brand}{' '}
                        {sku.isClientBrand && (
                          <span className="ml-1.5 text-xs font-medium text-blue-700">· Target Brand</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{sku.productName}</div>
                      {sku.notes && <div className="text-xs text-slate-400 mt-0.5">{sku.notes}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">{sku.shelfTier}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {sku.observedFacings}
                      {sku.expectedFacings !== null ? ` / ${sku.expectedFacings}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {sku.observedPrice !== null ? `$${sku.observedPrice.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {sku.historicalMsrp !== null ? `$${sku.historicalMsrp.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {sku.priceVariancePct !== null ? (
                        <span
                          className={
                            sku.priceVariancePct < -15
                              ? 'text-red-700'
                              : sku.priceVariancePct < 0
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }
                        >
                          {sku.priceVariancePct > 0 ? '+' : ''}
                          {sku.priceVariancePct.toFixed(1)}%
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 max-w-[220px]">
                      <div className="truncate" title={sku.promoTagText}>
                        {sku.promoTagPresent ? `Yes · ${sku.promoTagText}` : sku.promoTagText || 'None'}
                      </div>
                    </td>
                    <td className={`py-2.5 px-4 text-xs whitespace-nowrap ${stockMeta.colorClass}`}>
                      {stockMeta.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
