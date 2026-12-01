import { useEffect, useState } from 'react';
import {
  BellRing,
  Camera,
  ClipboardList,
  Database,
  LayoutGrid,
  Menu,
  Mic,
  X,
} from 'lucide-react';
import type {
  AlertStatus,
  AuditRecord,
  BrandAlert,
  WorkspacePayload,
} from './shared/types.ts';
import { FieldCaptureView } from './components/FieldCaptureView.tsx';
import { AuditLogView } from './components/AuditLogView.tsx';
import { PlanogramsView } from './components/PlanogramsView.tsx';
import { PricingDatabaseView } from './components/PricingDatabaseView.tsx';
import { AlertsView } from './components/AlertsView.tsx';
import { VoiceCopilotView } from './components/VoiceCopilotView.tsx';

type NavTab = 'capture' | 'voice' | 'audits' | 'planograms' | 'pricing' | 'alerts';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Camera }> = [
  { id: 'capture', label: 'Field Capture', icon: Camera },
  { id: 'voice', label: 'Voice Copilot', icon: Mic },
  { id: 'audits', label: 'Audit Log', icon: ClipboardList },
  { id: 'planograms', label: 'Planograms', icon: LayoutGrid },
  { id: 'pricing', label: 'Pricing Database', icon: Database },
  { id: 'alerts', label: 'Manager Alerts', icon: BellRing },
];

const VIEW_TITLES: Record<NavTab, { breadcrumb: string; heading: string; subtitle: string }> = {
  capture: {
    breadcrumb: 'Field Capture',
    heading: 'Retail Shelf & Competitor Packaging Audit',
    subtitle:
      'Analyze store display photos against historical pricing databases and planograms to calculate share-of-shelf, verify promo compliance, and flag stockouts.',
  },
  voice: {
    breadcrumb: 'Voice Copilot',
    heading: 'Hands-Free Field Merchandising Copilot',
    subtitle:
      'Start a real-time two-way voice conversation while walking store aisles to query planogram allocations, promo pricing, and open store alerts.',
  },
  audits: {
    breadcrumb: 'Audit Log',
    heading: 'Store Visit & Compliance History',
    subtitle: 'Review completed field audits, share-of-shelf variances, and shelf-rail pricing evidence.',
  },
  planograms: {
    breadcrumb: 'Planograms',
    heading: 'Category Planograms & Promo Mechanics',
    subtitle: 'Configure target shelf tier allocations, expected facing counts, and promotional pricing rules.',
  },
  pricing: {
    breadcrumb: 'Pricing Database',
    heading: 'Historical Pricing & Competitor Benchmark',
    subtitle: 'Search 12-week regular MSRPs, active promotional prices, competitor averages, and verify live online retail pricing.',
  },
  alerts: {
    breadcrumb: 'Manager Alerts',
    heading: 'Stockout & Compliance Alert Queue',
    subtitle: 'Triage critical out-of-stock bays, missing promotional signage, and competitor price undercuts.',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('capture');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  async function fetchWorkspace() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/workspace');
      if (!res.ok) {
        throw new Error('Failed to load retail audit workspace.');
      }
      const data = (await res.json()) as WorkspacePayload;
      setWorkspace(data);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach ShelfScope server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchWorkspace();
  }, []);

  function handleAuditCreated(audit: AuditRecord, newAlerts: BrandAlert[]) {
    setWorkspace((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        audits: [audit, ...prev.audits],
        alerts: [...newAlerts, ...prev.alerts],
      };
    });
  }

  async function handleUpdateAlertStatus(alertId: string, status: AlertStatus, resolvedNote?: string) {
    const res = await fetch(`/api/alerts/${encodeURIComponent(alertId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, resolvedNote }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { alert: BrandAlert };
    setWorkspace((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === alertId ? data.alert : a)),
      };
    });
  }

  async function handleUpdatePlanogramSlot(
    planogramId: string,
    skuCode: string,
    updates: { expectedFacings: number; expectedPromoPrice: number | null; expectedMsrp: number }
  ) {
    const res = await fetch(
      `/api/planograms/${encodeURIComponent(planogramId)}/slots/${encodeURIComponent(skuCode)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      }
    );
    if (!res.ok) return;
    const data = (await res.json()) as { planogram: WorkspacePayload['planograms'][number] };
    setWorkspace((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        planograms: prev.planograms.map((p) => (p.id === planogramId ? data.planogram : p)),
      };
    });
  }

  const openAlertCount = workspace ? workspace.alerts.filter((a) => a.status === 'open').length : 0;
  const viewMeta = VIEW_TITLES[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              ShelfScope
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'alerts' && openAlertCount > 0 && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? 'text-slate-200' : 'text-red-700 font-semibold'
                      }`}
                    >
                      {openAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Brand Manager Profile Footer */}
        <div className="p-4 border-t border-slate-200 flex items-center gap-3">
          {!avatarError ? (
            <img
              src="/src/assets/images/avatar_brand_manager_1796084419427.jpg"
              alt="Claire Mercer, Brand Operations Lead"
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-9 w-9 object-cover bg-slate-200 shrink-0"
            />
          ) : (
            <div className="h-9 w-9 bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              CM
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">Claire Mercer</div>
            <div className="text-[11px] text-slate-500 truncate">National Brand Ops</div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span>Operations</span>
              <span aria-hidden="true" className="mx-2">/</span>
              <span>Retail Audit</span>
              <span aria-hidden="true" className="mx-2">/</span>
              <span className="font-medium text-slate-900">{viewMeta.breadcrumb}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('capture')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            New Shelf Audit
          </button>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {viewMeta.heading}
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">{viewMeta.subtitle}</p>
          </div>

          {loading ? (
            <div className="space-y-4" aria-busy="true">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="h-24 bg-white border border-slate-200 animate-pulse" />
                <div className="h-24 bg-white border border-slate-200 animate-pulse" />
                <div className="h-24 bg-white border border-slate-200 animate-pulse" />
                <div className="h-24 bg-white border border-slate-200 animate-pulse" />
              </div>
              <div className="h-80 bg-white border border-slate-200 animate-pulse" />
            </div>
          ) : loadError || !workspace ? (
            <div role="alert" className="border border-red-200 bg-white p-6 space-y-3">
              <p className="text-sm font-semibold text-red-700">
                {loadError || 'Unable to load workspace data.'}
              </p>
              <button
                type="button"
                onClick={() => void fetchWorkspace()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'capture' && (
                <FieldCaptureView
                  stores={workspace.stores}
                  planograms={workspace.planograms}
                  samplePresets={workspace.samplePresets}
                  alerts={workspace.alerts}
                  latestAudit={workspace.audits[0] || null}
                  onAuditCreated={handleAuditCreated}
                  onUpdateAlertStatus={handleUpdateAlertStatus}
                  onNavigateToAlerts={() => setActiveTab('alerts')}
                />
              )}

              {activeTab === 'voice' && (
                <VoiceCopilotView
                  stores={workspace.stores}
                  planograms={workspace.planograms}
                />
              )}

              {activeTab === 'audits' && (
                <AuditLogView
                  audits={workspace.audits}
                  alerts={workspace.alerts}
                  onUpdateAlertStatus={handleUpdateAlertStatus}
                  onNavigateToCapture={() => setActiveTab('capture')}
                  onNavigateToAlerts={() => setActiveTab('alerts')}
                />
              )}

              {activeTab === 'planograms' && (
                <PlanogramsView
                  planograms={workspace.planograms}
                  onUpdateSlot={handleUpdatePlanogramSlot}
                />
              )}

              {activeTab === 'pricing' && (
                <PricingDatabaseView records={workspace.pricingHistory} />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  alerts={workspace.alerts}
                  onUpdateAlertStatus={handleUpdateAlertStatus}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
