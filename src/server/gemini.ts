import { GoogleGenAI, Type } from '@google/genai';
import type {
  AlertCategory,
  AlertSeverity,
  AuditRecord,
  BrandAlert,
  DetectedSkuItem,
  HistoricalPriceRecord,
  LiveMarketCheckResult,
  LiveMarketSource,
  Planogram,
  PromoComplianceStatus,
  StockStatus,
  StoreLocation,
} from '../shared/types.ts';

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface RawGeminiAuditOutput {
  summary: string;
  totalCategoryFacings: number;
  clientFacings: number;
  shareOfShelfPct: number;
  promoCompliance: PromoComplianceStatus;
  promoComplianceReason: string;
  detectedSkus: Array<{
    brand: string;
    productName: string;
    isClientBrand: boolean;
    shelfTier: string;
    observedFacings: number;
    expectedFacings: number | null;
    observedPrice: number | null;
    historicalMsrp: number | null;
    promoTagPresent: boolean;
    promoTagText: string;
    stockStatus: StockStatus;
    notes: string;
  }>;
  discrepancies: string[];
  competitorHighlights: string[];
  alerts: Array<{
    brand: string;
    skuName: string;
    category: AlertCategory;
    severity: AlertSeverity;
    title: string;
    detail: string;
    recommendedAction: string;
  }>;
}

export async function analyzeShelfPhotoWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  imageUrl: string;
  store: StoreLocation;
  planogram: Planogram;
  clientBrandOverride?: string;
  repName: string;
  repNotes?: string;
  pricingContext: HistoricalPriceRecord[];
}): Promise<{ audit: AuditRecord; alerts: BrandAlert[] }> {
  const ai = createGeminiClient();
  const clientBrand = (params.clientBrandOverride || params.planogram.clientBrand).trim();

  const promptText = `You are an expert retail merchandising and competitive shelf auditor.
Analyze this field representative photograph of a retail display or competitor packaging for:
- Store: ${params.store.name} (${params.store.retailer}, ${params.store.city})
- Planogram: ${params.planogram.name} (${params.planogram.category})
- Target Client Brand to audit against competitors: "${clientBrand}"
- Target Share-of-Shelf %: ${params.planogram.targetShareOfShelfPct}%
- Active Promotion: ${params.planogram.activePromotionName} — Mechanic: ${params.planogram.activePromotionMechanic}
- Expected Promotional Signage: ${params.planogram.expectedSignageText}
${params.repNotes ? `- Field Rep Notes: ${params.repNotes}` : ''}

REFERENCE PLANOGRAM SLOTS (Expected Brand / SKU / Shelf Tier / Target Facings / MSRP / Promo Price):
${JSON.stringify(params.planogram.slots, null, 2)}

HISTORICAL PRICING DATABASE RECORDS (Use these to compute MSRP comparisons & competitor price undercuts):
${JSON.stringify(params.pricingContext, null, 2)}

INSTRUCTIONS:
1. Carefully inspect every visible shelf tier, product carton/can/bottle, price rail tag, promotional hanger/signage, and empty shelf gap or "OUT OF STOCK" placard in the photograph.
2. Count exact horizontal product facings visible for each brand/SKU. Calculate totalCategoryFacings and clientFacings (facings belonging to "${clientBrand}" — if "${clientBrand}" has 0 facings visible, return 0 accurately).
3. Calculate shareOfShelfPct = (clientFacings / max(totalCategoryFacings, 1)) * 100 rounded to 1 decimal place.
4. Read every visible price tag or promo sign (e.g., "$2.49", "2 FOR $4.00", "ON SALE! $3.49", "$1.99"). Verify promotional compliance against the active promotion mechanic and historical pricing database.
5. Flag any empty shelf space, depleted row, or out-of-stock tag as stockStatus: "stockout" or "low_stock".
6. Generate concise, actionable alerts for the Brand Manager whenever there is a stockout, missing promo signage, competitor price undercut, or share-of-shelf deficit.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.imageBase64,
          },
        },
        { text: promptText },
      ],
    },
    config: {
      systemInstruction:
        'You are a precise retail shelf audit computer vision system. Only report SKUs, prices, signage, and gaps genuinely observable in the photo, cross-referenced with the provided planogram and historical pricing records.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-3 sentence executive summary of share-of-shelf, pricing compliance, and stockout findings.',
          },
          totalCategoryFacings: {
            type: Type.INTEGER,
            description: 'Total visible product facings across all brands in the display.',
          },
          clientFacings: {
            type: Type.INTEGER,
            description: 'Visible facings belonging to the target client brand.',
          },
          shareOfShelfPct: {
            type: Type.NUMBER,
            description: 'Percentage of category facings held by the target client brand (0-100).',
          },
          promoCompliance: {
            type: Type.STRING,
            description: 'One of: compliant, partial, non_compliant.',
          },
          promoComplianceReason: {
            type: Type.STRING,
            description: 'Detailed reason comparing observed signage/prices vs active promotion rules.',
          },
          detectedSkus: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                brand: { type: Type.STRING },
                productName: { type: Type.STRING },
                isClientBrand: { type: Type.BOOLEAN },
                shelfTier: { type: Type.STRING },
                observedFacings: { type: Type.INTEGER },
                expectedFacings: { type: Type.INTEGER, nullable: true },
                observedPrice: { type: Type.NUMBER, nullable: true },
                historicalMsrp: { type: Type.NUMBER, nullable: true },
                promoTagPresent: { type: Type.BOOLEAN },
                promoTagText: { type: Type.STRING },
                stockStatus: {
                  type: Type.STRING,
                  description: 'One of: in_stock, low_stock, stockout.',
                },
                notes: { type: Type.STRING },
              },
              required: [
                'brand',
                'productName',
                'isClientBrand',
                'shelfTier',
                'observedFacings',
                'promoTagPresent',
                'promoTagText',
                'stockStatus',
                'notes',
              ],
            },
          },
          discrepancies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          competitorHighlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          alerts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                brand: { type: Type.STRING },
                skuName: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description: 'One of: stockout, promo_compliance, price_undercut, share_of_shelf.',
                },
                severity: {
                  type: Type.STRING,
                  description: 'One of: critical, warning, info.',
                },
                title: { type: Type.STRING },
                detail: { type: Type.STRING },
                recommendedAction: { type: Type.STRING },
              },
              required: ['brand', 'skuName', 'category', 'severity', 'title', 'detail', 'recommendedAction'],
            },
          },
        },
        required: [
          'summary',
          'totalCategoryFacings',
          'clientFacings',
          'shareOfShelfPct',
          'promoCompliance',
          'promoComplianceReason',
          'detectedSkus',
          'discrepancies',
          'competitorHighlights',
          'alerts',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response while analyzing the shelf image.');
  }

  const parsed = JSON.parse(rawText) as RawGeminiAuditOutput;
  const nowIso = new Date().toISOString();
  const auditId = `aud-${Date.now().toString().slice(-6)}`;

  const totalFacings = Math.max(parsed.totalCategoryFacings || 0, 0);
  const clientFacings = Math.max(parsed.clientFacings || 0, 0);
  const computedSos =
    totalFacings > 0
      ? Number(((clientFacings / totalFacings) * 100).toFixed(1))
      : Number((parsed.shareOfShelfPct || 0).toFixed(1));

  const validCompliance: PromoComplianceStatus =
    parsed.promoCompliance === 'compliant' ||
    parsed.promoCompliance === 'partial' ||
    parsed.promoCompliance === 'non_compliant'
      ? parsed.promoCompliance
      : 'partial';

  const detectedSkus: DetectedSkuItem[] = (parsed.detectedSkus || []).map((sku) => {
    const stockStatus: StockStatus =
      sku.stockStatus === 'stockout' || sku.stockStatus === 'low_stock' || sku.stockStatus === 'in_stock'
        ? sku.stockStatus
        : 'in_stock';
    const priceVariancePct =
      typeof sku.observedPrice === 'number' && typeof sku.historicalMsrp === 'number' && sku.historicalMsrp > 0
        ? Number((((sku.observedPrice - sku.historicalMsrp) / sku.historicalMsrp) * 100).toFixed(1))
        : null;

    return {
      brand: sku.brand,
      productName: sku.productName,
      isClientBrand: Boolean(sku.isClientBrand),
      shelfTier: sku.shelfTier || 'Middle',
      observedFacings: Math.max(0, sku.observedFacings || 0),
      expectedFacings: typeof sku.expectedFacings === 'number' ? sku.expectedFacings : null,
      observedPrice: typeof sku.observedPrice === 'number' ? sku.observedPrice : null,
      historicalMsrp: typeof sku.historicalMsrp === 'number' ? sku.historicalMsrp : null,
      priceVariancePct,
      promoTagPresent: Boolean(sku.promoTagPresent),
      promoTagText: sku.promoTagText || 'No promo signage',
      stockStatus,
      notes: sku.notes || '',
    };
  });

  const stockoutCount = detectedSkus.filter((s) => s.stockStatus === 'stockout').length;
  const lowStockCount = detectedSkus.filter((s) => s.stockStatus === 'low_stock').length;

  const audit: AuditRecord = {
    id: auditId,
    createdAt: nowIso,
    storeId: params.store.id,
    storeName: params.store.name,
    retailer: params.store.retailer,
    planogramId: params.planogram.id,
    planogramName: params.planogram.name,
    clientBrand,
    repName: params.repName || 'Field Rep',
    imageUrl: params.imageUrl,
    summary: parsed.summary,
    totalCategoryFacings: totalFacings,
    clientFacings,
    shareOfShelfPct: computedSos,
    targetShareOfShelfPct: params.planogram.targetShareOfShelfPct,
    shareOfShelfDeltaPct: Number((computedSos - params.planogram.targetShareOfShelfPct).toFixed(1)),
    promoCompliance: validCompliance,
    promoComplianceReason: parsed.promoComplianceReason,
    stockoutCount,
    lowStockCount,
    detectedSkus,
    discrepancies: parsed.discrepancies || [],
    competitorHighlights: parsed.competitorHighlights || [],
  };

  const alerts: BrandAlert[] = (parsed.alerts || []).map((al, idx) => {
    const validCategory: AlertCategory =
      al.category === 'stockout' ||
      al.category === 'promo_compliance' ||
      al.category === 'price_undercut' ||
      al.category === 'share_of_shelf'
        ? al.category
        : 'promo_compliance';
    const validSeverity: AlertSeverity =
      al.severity === 'critical' || al.severity === 'warning' || al.severity === 'info'
        ? al.severity
        : 'warning';

    return {
      id: `alt-${Date.now().toString().slice(-5)}-${idx + 1}`,
      auditId,
      createdAt: nowIso,
      storeId: params.store.id,
      storeName: params.store.name,
      brand: al.brand || clientBrand,
      skuName: al.skuName || params.planogram.name,
      category: validCategory,
      severity: validSeverity,
      status: 'open',
      title: al.title,
      detail: al.detail,
      recommendedAction: al.recommendedAction,
    };
  });

  return { audit, alerts };
}

export async function verifyLiveRetailPricingWithSearch(params: {
  brand: string;
  productName: string;
  retailer: string;
  historicalMsrp?: number | null;
  promoPrice?: number | null;
}): Promise<LiveMarketCheckResult> {
  const ai = createGeminiClient();
  const queryDescription = `${params.brand} ${params.productName} current retail price and active promotions at ${params.retailer}`;

  const prompt = `Search current online retail pricing and active promotional offers for "${params.brand} ${params.productName}" at "${params.retailer}" (and comparable major US grocers if ${params.retailer} is unavailable).
Compare what you find against our internal historical database:
- Historical Regular MSRP: ${params.historicalMsrp !== null && params.historicalMsrp !== undefined ? `$${params.historicalMsrp.toFixed(2)}` : 'N/A'}
- Recorded Promo Price: ${params.promoPrice !== null && params.promoPrice !== undefined ? `$${params.promoPrice.toFixed(2)}` : 'None'}

Provide a concise, factual 3-4 sentence pricing benchmark note summarizing current unit/pack prices found, any active multi-buy or digital coupon promotions, and whether the historical database price aligns with current market pricing.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: LiveMarketSource[] = [];
  const seenUris = new Set<string>();

  for (const chunk of chunks) {
    const web = chunk.web;
    if (web?.uri && !seenUris.has(web.uri)) {
      seenUris.add(web.uri);
      sources.push({
        title: web.title || web.uri,
        uri: web.uri,
      });
    }
  }

  return {
    query: queryDescription,
    summary: (response.text ?? '').trim() || 'No live retail pricing summary returned.',
    sources,
    checkedAt: new Date().toISOString(),
  };
}

