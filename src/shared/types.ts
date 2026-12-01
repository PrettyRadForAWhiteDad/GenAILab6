export type ShelfTier = 'Top' | 'Eye-Level' | 'Middle' | 'Bottom' | 'Endcap';

export type StockStatus = 'in_stock' | 'low_stock' | 'stockout';

export type PromoComplianceStatus = 'compliant' | 'partial' | 'non_compliant';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type AlertCategory = 'stockout' | 'promo_compliance' | 'price_undercut' | 'share_of_shelf';

export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

export interface StoreLocation {
  id: string;
  name: string;
  retailer: string;
  city: string;
  region: string;
  storeCode: string;
  format: string;
}

export interface PlanogramSkuSlot {
  skuCode: string;
  brand: string;
  productName: string;
  isClientBrand: boolean;
  shelfTier: ShelfTier;
  expectedFacings: number;
  expectedMsrp: number;
  expectedPromoPrice: number | null;
}

export interface Planogram {
  id: string;
  name: string;
  category: string;
  clientBrand: string;
  targetShareOfShelfPct: number;
  activePromotionName: string;
  activePromotionMechanic: string;
  expectedSignageText: string;
  effectiveWindow: string;
  slots: PlanogramSkuSlot[];
}

export interface HistoricalPriceRecord {
  id: string;
  skuCode: string;
  brand: string;
  productName: string;
  category: string;
  retailer: string;
  regularMsrp: number;
  promoPrice: number | null;
  competitorAvgPrice: number;
  lastUpdated: string;
  weekLabel: string;
  promoActive: boolean;
  priceDeltaPct: number;
}

export interface DetectedSkuItem {
  brand: string;
  productName: string;
  isClientBrand: boolean;
  shelfTier: string;
  observedFacings: number;
  expectedFacings: number | null;
  observedPrice: number | null;
  historicalMsrp: number | null;
  priceVariancePct: number | null;
  promoTagPresent: boolean;
  promoTagText: string;
  stockStatus: StockStatus;
  notes: string;
}

export interface AuditRecord {
  id: string;
  createdAt: string;
  storeId: string;
  storeName: string;
  retailer: string;
  planogramId: string;
  planogramName: string;
  clientBrand: string;
  repName: string;
  imageUrl: string;
  summary: string;
  totalCategoryFacings: number;
  clientFacings: number;
  shareOfShelfPct: number;
  targetShareOfShelfPct: number;
  shareOfShelfDeltaPct: number;
  promoCompliance: PromoComplianceStatus;
  promoComplianceReason: string;
  stockoutCount: number;
  lowStockCount: number;
  detectedSkus: DetectedSkuItem[];
  discrepancies: string[];
  competitorHighlights: string[];
}

export interface BrandAlert {
  id: string;
  auditId: string;
  createdAt: string;
  storeId: string;
  storeName: string;
  brand: string;
  skuName: string;
  category: AlertCategory;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  detail: string;
  recommendedAction: string;
  resolvedNote?: string;
}

export interface SamplePhotoPreset {
  id: string;
  label: string;
  storeId: string;
  planogramId: string;
  imageUrl: string;
  caption: string;
}

export interface WorkspacePayload {
  stores: StoreLocation[];
  planograms: Planogram[];
  pricingHistory: HistoricalPriceRecord[];
  audits: AuditRecord[];
  alerts: BrandAlert[];
  samplePresets: SamplePhotoPreset[];
}

export interface LiveMarketSource {
  title: string;
  uri: string;
}

export interface LiveMarketCheckResult {
  query: string;
  summary: string;
  sources: LiveMarketSource[];
  checkedAt: string;
}

