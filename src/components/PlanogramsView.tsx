import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { Planogram, ShelfTier } from '../shared/types.ts';

interface PlanogramsViewProps {
  planograms: Planogram[];
  onUpdateSlot: (
    planogramId: string,
    skuCode: string,
    updates: { expectedFacings: number; expectedPromoPrice: number | null; expectedMsrp: number }
  ) => Promise<void>;
}

const TIER_ORDER: ShelfTier[] = ['Top', 'Eye-Level', 'Middle', 'Bottom', 'Endcap'];

export function PlanogramsView({ planograms, onUpdateSlot }: PlanogramsViewProps) {
  const [activeId, setActiveId] = useState<string>(planograms[0]?.id || '');
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [editFacings, setEditFacings] = useState<string>('');
  const [editPromo, setEditPromo] = useState<string>('');
  const [editMsrp, setEditMsrp] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const activePlanogram = planograms.find((p) => p.id === activeId) || planograms[0];

  if (!activePlanogram) {
    return (
      <div className="border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No planograms configured.
      </div>
    );
  }

  const totalExpectedFacings = activePlanogram.slots.reduce((acc, s) => acc + s.expectedFacings, 0);
  const clientExpectedFacings = activePlanogram.slots
    .filter((s) => s.isClientBrand)
    .reduce((acc, s) => acc + s.expectedFacings, 0);
  const computedTargetPct =
    totalExpectedFacings > 0
      ? ((clientExpectedFacings / totalExpectedFacings) * 100).toFixed(1)
      : '0.0';

  function startEdit(skuCode: string, facings: number, promo: number | null, msrp: number) {
    setEditingSku(skuCode);
    setEditFacings(String(facings));
    setEditPromo(promo !== null ? promo.toFixed(2) : '');
    setEditMsrp(msrp.toFixed(2));
  }

  async function saveEdit(skuCode: string) {
    setSaving(true);
    try {
      const parsedFacings = Math.max(0, parseInt(editFacings, 10) || 0);
      const parsedMsrp = Math.max(0.01, parseFloat(editMsrp) || 0);
      const parsedPromo = editPromo.trim() ? Math.max(0.01, parseFloat(editPromo) || 0) : null;
      await onUpdateSlot(activePlanogram.id, skuCode, {
        expectedFacings: parsedFacings,
        expectedPromoPrice: parsedPromo,
        expectedMsrp: parsedMsrp,
      });
      setEditingSku(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Category selector tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 w-fit">
        {planograms.map((plan) => (
          <button
            key={plan.id}
            type="button"
            onClick={() => {
              setActiveId(plan.id);
              setEditingSku(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              plan.id === activePlanogram.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {plan.category}
          </button>
        ))}
      </div>

      {/* Planogram Summary Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 border border-slate-200 bg-white divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Client Brand Focus</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">{activePlanogram.clientBrand}</div>
          <div className="text-xs text-slate-500 mt-0.5">{activePlanogram.name}</div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Planned Share of Shelf</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {activePlanogram.targetShareOfShelfPct}% target{' '}
            <span className="text-xs font-normal text-slate-500">({computedTargetPct}% by slot)</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {clientExpectedFacings} / {totalExpectedFacings} total facings
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Active Promotional Mechanic</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">{activePlanogram.activePromotionName}</div>
          <div className="text-xs text-slate-600 mt-0.5">{activePlanogram.activePromotionMechanic}</div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Expected Signage &amp; Window</div>
          <div className="mt-1 text-sm font-medium text-slate-900">{activePlanogram.expectedSignageText}</div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {activePlanogram.effectiveWindow}
          </div>
        </div>
      </div>

      {/* Visual Shelf Tier Schematic */}
      <div className="border border-slate-200 bg-white">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Shelf Tier Schematic</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Visual representation of proportional facing widths per shelf level
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {TIER_ORDER.map((tier) => {
            const tierSlots = activePlanogram.slots.filter((s) => s.shelfTier === tier);
            if (tierSlots.length === 0) return null;
            return (
              <div key={tier} className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-28 shrink-0">
                  <div className="text-xs font-semibold text-slate-900">{tier} Shelf</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {tierSlots.reduce((a, b) => a + b.expectedFacings, 0)} facings
                  </div>
                </div>
                <div className="flex-1 flex flex-wrap gap-2">
                  {tierSlots.map((slot) => (
                    <div
                      key={slot.skuCode}
                      style={{ flexGrow: Math.max(1, slot.expectedFacings) }}
                      className={`min-w-[140px] border p-2.5 ${
                        slot.isClientBrand
                          ? 'border-blue-700 bg-blue-50/50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 truncate">{slot.brand}</span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {slot.expectedFacings}x
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 truncate mt-0.5">{slot.productName}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                        {slot.expectedPromoPrice !== null
                          ? `Promo $${slot.expectedPromoPrice.toFixed(2)} (Reg $${slot.expectedMsrp.toFixed(2)})`
                          : `MSRP $${slot.expectedMsrp.toFixed(2)}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Editable SKU Slot Grid */}
      <div className="border border-slate-200 bg-white overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">SKU Slot Allocations &amp; Pricing Rules</h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <th className="py-2.5 px-4">SKU Code</th>
              <th className="py-2.5 px-3">Brand &amp; Product</th>
              <th className="py-2.5 px-3">Shelf Tier</th>
              <th className="py-2.5 px-3 text-right">Target Facings</th>
              <th className="py-2.5 px-3 text-right">Regular MSRP</th>
              <th className="py-2.5 px-3 text-right">Promo Target</th>
              <th className="py-2.5 px-4 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {activePlanogram.slots.map((slot) => {
              const isEditing = editingSku === slot.skuCode;
              return (
                <tr key={slot.skuCode} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {slot.skuCode}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">
                      {slot.brand}{' '}
                      {slot.isClientBrand && (
                        <span className="ml-1.5 text-xs font-medium text-blue-700">· Target Brand</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{slot.productName}</div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">{slot.shelfTier}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={editFacings}
                        onChange={(e) => setEditFacings(e.target.value)}
                        className="w-16 border border-slate-300 px-2 py-1 text-right text-xs font-mono"
                      />
                    ) : (
                      slot.expectedFacings
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.01"
                        min={0.01}
                        value={editMsrp}
                        onChange={(e) => setEditMsrp(e.target.value)}
                        className="w-20 border border-slate-300 px-2 py-1 text-right text-xs font-mono"
                      />
                    ) : (
                      `$${slot.expectedMsrp.toFixed(2)}`
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="None"
                        value={editPromo}
                        onChange={(e) => setEditPromo(e.target.value)}
                        className="w-20 border border-slate-300 px-2 py-1 text-right text-xs font-mono"
                      />
                    ) : slot.expectedPromoPrice !== null ? (
                      `$${slot.expectedPromoPrice.toFixed(2)}`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => saveEdit(slot.skuCode)}
                          className="p-1 text-emerald-700 hover:bg-emerald-50 border border-emerald-200"
                          aria-label="Save slot changes"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSku(null)}
                          className="p-1 text-slate-600 hover:bg-slate-100 border border-slate-200"
                          aria-label="Cancel edit"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          startEdit(
                            slot.skuCode,
                            slot.expectedFacings,
                            slot.expectedPromoPrice,
                            slot.expectedMsrp
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Adjust</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
