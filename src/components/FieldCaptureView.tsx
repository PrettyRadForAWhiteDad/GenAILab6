import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, ScanSearch, Upload, X } from 'lucide-react';
import type {
  AlertStatus,
  AuditRecord,
  BrandAlert,
  Planogram,
  SamplePhotoPreset,
  StoreLocation,
} from '../shared/types.ts';
import { AuditInspector } from './AuditInspector.tsx';

interface FieldCaptureViewProps {
  stores: StoreLocation[];
  planograms: Planogram[];
  samplePresets: SamplePhotoPreset[];
  alerts: BrandAlert[];
  latestAudit: AuditRecord | null;
  onAuditCreated: (audit: AuditRecord, newAlerts: BrandAlert[]) => void;
  onUpdateAlertStatus: (alertId: string, status: AlertStatus, note?: string) => Promise<void>;
  onNavigateToAlerts: () => void;
}

export function FieldCaptureView({
  stores,
  planograms,
  samplePresets,
  alerts,
  latestAudit,
  onAuditCreated,
  onUpdateAlertStatus,
  onNavigateToAlerts,
}: FieldCaptureViewProps) {
  const [selectedStoreId, setSelectedStoreId] = useState<string>(stores[0]?.id || '');
  const [selectedPlanogramId, setSelectedPlanogramId] = useState<string>(planograms[0]?.id || '');
  const [clientBrandOverride, setClientBrandOverride] = useState<string>(
    planograms[0]?.clientBrand || ''
  );
  const [repName, setRepName] = useState<string>('Marcus Vance');
  const [repNotes, setRepNotes] = useState<string>('');

  const [uploadedDataUrl, setUploadedDataUrl] = useState<string>('');
  const [selectedPresetUrl, setSelectedPresetUrl] = useState<string>(
    samplePresets[0]?.imageUrl || ''
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<AuditRecord | null>(latestAudit);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const plan = planograms.find((p) => p.id === selectedPlanogramId);
    if (plan) {
      setClientBrandOverride(plan.clientBrand);
    }
  }, [selectedPlanogramId, planograms]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  function handleSelectPreset(preset: SamplePhotoPreset) {
    setUploadedDataUrl('');
    setSelectedPresetUrl(preset.imageUrl);
    setSelectedStoreId(preset.storeId);
    setSelectedPlanogramId(preset.planogramId);
    setErrorMsg(null);
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid JPEG, PNG, or WebP shelf image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        setSelectedPresetUrl('');
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function openCamera() {
    setCameraError(null);
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError('Camera access unavailable in this browser. Use file upload or a sample field photo.');
    }
  }

  function closeCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  function captureFrame() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setUploadedDataUrl(dataUrl);
    setSelectedPresetUrl('');
    setErrorMsg(null);
    closeCamera();
  }

  async function handleRunAudit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!uploadedDataUrl && !selectedPresetUrl) {
      setErrorMsg('Upload a shelf photograph or select a sample field photo first.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/audits/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedDataUrl || undefined,
          presetImageUrl: !uploadedDataUrl ? selectedPresetUrl : undefined,
          storeId: selectedStoreId,
          planogramId: selectedPlanogramId,
          clientBrandOverride: clientBrandOverride.trim() || undefined,
          repName: repName.trim() || 'Field Rep',
          repNotes: repNotes.trim() || undefined,
        }),
      });

      const payload = (await response.json()) as {
        audit?: AuditRecord;
        alerts?: BrandAlert[];
        error?: string;
      };

      if (!response.ok || !payload.audit) {
        throw new Error(payload.error || 'Failed to analyze shelf display.');
      }

      setActiveResult(payload.audit);
      onAuditCreated(payload.audit, payload.alerts || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete shelf analysis.';
      setErrorMsg(msg);
    } finally {
      setIsAnalyzing(false);
    }
  }

  const activePreviewUrl = uploadedDataUrl || selectedPresetUrl;
  const activePlanogram = planograms.find((p) => p.id === selectedPlanogramId);

  return (
    <div className="space-y-8">
      {/* Capture & Configuration Panel */}
      <form onSubmit={handleRunAudit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Photo Acquisition */}
        <div className="lg:col-span-7 border border-slate-200 bg-white flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">1. Store Display or Packaging Photo</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Capture live aisle display, upload from device, or test with captured field presets
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload File</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col gap-4">
            {activePreviewUrl ? (
              <div className="relative aspect-[16/10] w-full bg-slate-100 border border-slate-200 overflow-hidden">
                <img
                  src={activePreviewUrl}
                  alt="Selected retail shelf display for audit"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {uploadedDataUrl && (
                  <button
                    type="button"
                    onClick={() => setUploadedDataUrl('')}
                    aria-label="Clear uploaded photo"
                    className="absolute top-2.5 right-2.5 p-1.5 bg-slate-900/80 text-white hover:bg-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-[16/10] w-full border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center p-6 text-center transition-colors"
              >
                <ImagePlus className="h-8 w-8 text-slate-400 mb-2" />
                <span className="text-sm font-medium text-slate-700">
                  Click to upload retail shelf or competitor packaging photo
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Supports JPEG, PNG, WebP · Mobile environment camera ready
                </span>
              </button>
            )}

            {/* Quick sample field captures */}
            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">
                Recent Field Capture Samples (Select to analyze live against planogram &amp; pricing DB)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {samplePresets.map((preset) => {
                  const isSelected = !uploadedDataUrl && selectedPresetUrl === preset.imageUrl;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`text-left border p-2 transition-colors flex items-center gap-2.5 ${
                        isSelected
                          ? 'border-blue-700 bg-blue-50/50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={preset.imageUrl}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="h-11 w-14 object-cover shrink-0 bg-slate-100"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{preset.label}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{preset.caption}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Audit Parameters & Trigger */}
        <div className="lg:col-span-5 border border-slate-200 bg-white flex flex-col justify-between">
          <div>
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">2. Planogram &amp; Pricing Benchmark</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cross-reference photo against store compliance rules
              </p>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label htmlFor="store-select" className="block text-xs font-medium text-slate-700 mb-1">
                  Retail Store Location
                </label>
                <select
                  id="store-select"
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.city} ({s.format})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="planogram-select" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Planogram &amp; Category
                </label>
                <select
                  id="planogram-select"
                  value={selectedPlanogramId}
                  onChange={(e) => setSelectedPlanogramId(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                >
                  {planograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="brand-input" className="block text-xs font-medium text-slate-700 mb-1">
                    Target Client Brand
                  </label>
                  <input
                    id="brand-input"
                    type="text"
                    value={clientBrandOverride}
                    onChange={(e) => setClientBrandOverride(e.target.value)}
                    placeholder="e.g., Olipop"
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label htmlFor="rep-input" className="block text-xs font-medium text-slate-700 mb-1">
                    Field Representative
                  </label>
                  <input
                    id="rep-input"
                    type="text"
                    value={repName}
                    onChange={(e) => setRepName(e.target.value)}
                    placeholder="Rep Name"
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {activePlanogram && (
                <div className="border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                  <div className="font-semibold text-slate-900">
                    Active Promo: {activePlanogram.activePromotionName}
                  </div>
                  <div className="text-slate-600">{activePlanogram.activePromotionMechanic}</div>
                  <div className="text-slate-500">
                    Target Share-of-Shelf:{' '}
                    <span className="font-mono tabular-nums text-slate-800">
                      {activePlanogram.targetShareOfShelfPct}%
                    </span>{' '}
                    · Expected Signage: {activePlanogram.expectedSignageText}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="rep-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Field Notes (Optional)
                </label>
                <textarea
                  id="rep-notes"
                  rows={2}
                  value={repNotes}
                  onChange={(e) => setRepNotes(e.target.value)}
                  placeholder="Note backroom stock, damaged signage, or competitor endcap moves..."
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 space-y-3">
            {errorMsg && (
              <div role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {errorMsg}
              </div>
            )}
            <button
              type="submit"
              disabled={isAnalyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing Shelf Facings &amp; Pricing...</span>
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4" />
                  <span>Run Shelf &amp; Pricing Audit</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Camera Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Capture Store Display</h3>
              <button
                type="button"
                onClick={closeCamera}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Close camera"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              {cameraError ? (
                <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  {cameraError}
                </div>
              ) : (
                <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCamera}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
                >
                  Cancel
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    onClick={captureFrame}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800"
                  >
                    Capture Frame
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading skeleton while analyzing */}
      {isAnalyzing && (
        <div className="border border-slate-200 bg-white p-6 space-y-4" aria-busy="true">
          <div className="h-4 w-56 bg-slate-200 animate-pulse" />
          <div className="grid grid-cols-4 gap-4">
            <div className="h-16 bg-slate-100 animate-pulse" />
            <div className="h-16 bg-slate-100 animate-pulse" />
            <div className="h-16 bg-slate-100 animate-pulse" />
            <div className="h-16 bg-slate-100 animate-pulse" />
          </div>
          <div className="h-48 bg-slate-100 animate-pulse" />
        </div>
      )}

      {/* Active Audit Result */}
      {!isAnalyzing && activeResult && (
        <section className="space-y-4 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Audit Report · {activeResult.storeName}
              </h2>
              <p className="text-xs text-slate-500">
                {activeResult.planogramName} · Target Brand: {activeResult.clientBrand}
              </p>
            </div>
          </div>
          <AuditInspector
            audit={activeResult}
            alerts={alerts}
            onUpdateAlertStatus={onUpdateAlertStatus}
            onNavigateToAlerts={onNavigateToAlerts}
          />
        </section>
      )}
    </div>
  );
}
