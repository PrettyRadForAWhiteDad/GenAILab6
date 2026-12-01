import { useMemo, useState } from 'react';
import { ExternalLink, Globe, Loader2, Search, X } from 'lucide-react';
import type { HistoricalPriceRecord, LiveMarketCheckResult } from '../shared/types.ts';

interface PricingDatabaseViewProps {
  records: HistoricalPriceRecord[];
}

export function PricingDatabaseView({ records }: PricingDatabaseViewProps) {
  const [query, setQuery] = useState('');
  const [retailerFilter, setRetailerFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [checkingSkuId, setCheckingSkuId] = useState<string | null>(null);
  const [marketResult, setMarketResult] = useState<LiveMarketCheckResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const retailers = useMemo(
    () => Array.from(new Set(records.map((r) => r.retailer))).sort(),
    [records]
  );
  const categories = useMemo(
    () => Array.from(new Set(records.map((r) => r.category))).sort(),
    [records]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((row) => {
      const matchesQuery =
        !q ||
        row.brand.toLowerCase().includes(q) ||
        row.productName.toLowerCase().includes(q) ||
        row.skuCode.toLowerCase().includes(q);
      const matchesRetailer = retailerFilter === 'all' || row.retailer === retailerFilter;
      const matchesCategory = categoryFilter === 'all' || row.category === categoryFilter;
      return matchesQuery && matchesRetailer && matchesCategory;
    });
  }, [records, query, retailerFilter, categoryFilter]);

  async function handleVerifyLivePrice(row: HistoricalPriceRecord) {
    setCheckingSkuId(row.id);
    setVerifyError(null);
    try {
      const res = await fetch('/api/pricing-history/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: row.brand,
          productName: row.productName,
          retailer: row.retailer,
          historicalMsrp: row.regularMsrp,
          promoPrice: row.promoPrice,
        }),
      });
      const payload = (await res.json()) as LiveMarketCheckResult & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Failed to verify live retail price.');
      }
      setMarketResult(payload);
    } catch (err: unknown) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify live retail pricing.');
    } finally {
      setCheckingSkuId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKU, brand, or product..."
            className="w-full border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by retailer"
            value={retailerFilter}
            onChange={(e) => setRetailerFilter(e.target.value)}
            className="border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Retailers</option>
            {retailers.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Web Search Grounded Result Panel */}
      {verifyError && (
        <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {verifyError}
        </div>
      )}

      {marketResult && (
        <div className="border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Globe className="h-4 w-4 text-blue-700 shrink-0" />
              <span>Live Web Retail Price Check · {marketResult.query}</span>
            </div>
            <button
              type="button"
              onClick={() => setMarketResult(null)}
              aria-label="Dismiss live price verification"
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {marketResult.summary}
          </p>

          {marketResult.sources.length > 0 && (
            <div className="pt-2 border-t border-slate-200">
              <div className="text-xs font-medium text-slate-500 mb-1.5">Grounded Retail Sources</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {marketResult.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <span className="truncate max-w-[260px]">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* High-Density Pricing Grid */}
      {filtered.length === 0 ? (
        <div className="border border-slate-200 bg-white p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No historical pricing records match your search.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRetailerFilter('all');
              setCategoryFilter('all');
            }}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">SKU</th>
                <th className="py-2.5 px-3">Brand / Product</th>
                <th className="py-2.5 px-3">Retailer</th>
                <th className="py-2.5 px-3">Week</th>
                <th className="py-2.5 px-3 text-right">Reg. MSRP</th>
                <th className="py-2.5 px-3 text-right">Promo Price</th>
                <th className="py-2.5 px-3 text-right">Comp. Avg</th>
                <th className="py-2.5 px-3 text-right">Discount</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Live Web Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((row) => {
                const isChecking = checkingSkuId === row.id;
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {row.skuCode}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{row.brand}</div>
                      <div className="text-xs text-slate-500">{row.productName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">{row.retailer}</td>
                    <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.weekLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      ${row.regularMsrp.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {row.promoPrice !== null ? `$${row.promoPrice.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      ${row.competitorAvgPrice.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className={row.priceDeltaPct < -15 ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                        {row.priceDeltaPct !== 0 ? `${row.priceDeltaPct.toFixed(1)}%` : '0.0%'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span className={row.promoActive ? 'text-blue-700 font-medium' : 'text-slate-500'}>
                        {row.promoActive ? 'Active Promo' : 'Everyday MSRP'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={checkingSkuId !== null}
                        onClick={() => void handleVerifyLivePrice(row)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        {isChecking ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>Checking...</span>
                          </>
                        ) : (
                          <>
                            <Globe className="h-3 w-3" />
                            <span>Verify Live</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
