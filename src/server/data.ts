import fs from 'node:fs';
import path from 'node:path';
import type {
  AlertStatus,
  AuditRecord,
  BrandAlert,
  HistoricalPriceRecord,
  Planogram,
  SamplePhotoPreset,
  StoreLocation,
  WorkspacePayload,
} from '../shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'shelfscope_state.json');

export const STORES: StoreLocation[] = [
  {
    id: 'store-target-1420',
    name: 'Target #1420',
    retailer: 'Target',
    city: 'Seattle, WA',
    region: 'Pacific Northwest',
    storeCode: 'TGT-1420',
    format: 'SuperTarget Endcap + Inline',
  },
  {
    id: 'store-wf-088',
    name: 'Whole Foods #088',
    retailer: 'Whole Foods Market',
    city: 'Austin, TX',
    region: 'Southwest',
    storeCode: 'WFM-088',
    format: 'Refrigerated Cooler Aisle',
  },
  {
    id: 'store-kroger-412',
    name: 'Kroger #412',
    retailer: 'Kroger',
    city: 'Columbus, OH',
    region: 'Midwest',
    storeCode: 'KRG-412',
    format: 'Center-Store Promotional Endcap',
  },
  {
    id: 'store-safeway-209',
    name: 'Safeway #209',
    retailer: 'Safeway',
    city: 'San Francisco, CA',
    region: 'Northern California',
    storeCode: 'SFW-209',
    format: 'Grab-and-Go Cooler',
  },
];

export const INITIAL_PLANOGRAMS: Planogram[] = [
  {
    id: 'plg-prebiotic-sodas',
    name: 'Functional & Prebiotic Beverages (4-ft Endcap)',
    category: 'Functional Sparkling Beverages',
    clientBrand: 'Olipop',
    targetShareOfShelfPct: 34,
    activePromotionName: 'Q4 Prebiotic Feature',
    activePromotionMechanic: '$2.49 Single Can Feature (Reg $2.79)',
    expectedSignageText: '2 FOR $4.00 or $2.49 Feature Shelf Talker',
    effectiveWindow: 'Nov 15 – Dec 15, 2026',
    slots: [
      {
        skuCode: 'OLI-VC-12',
        brand: 'Olipop',
        productName: 'Vintage Cola 12oz',
        isClientBrand: true,
        shelfTier: 'Eye-Level',
        expectedFacings: 3,
        expectedMsrp: 2.79,
        expectedPromoPrice: 2.49,
      },
      {
        skuCode: 'OLI-SL-12',
        brand: 'Olipop',
        productName: 'Strawberry Lemon 12oz',
        isClientBrand: true,
        shelfTier: 'Eye-Level',
        expectedFacings: 3,
        expectedMsrp: 2.79,
        expectedPromoPrice: 2.49,
      },
      {
        skuCode: 'OLI-RB-12',
        brand: 'Olipop',
        productName: 'Classic Root Beer 12oz',
        isClientBrand: true,
        shelfTier: 'Top',
        expectedFacings: 2,
        expectedMsrp: 2.79,
        expectedPromoPrice: 2.49,
      },
      {
        skuCode: 'POP-SV-12',
        brand: 'Poppi',
        productName: 'Strawberry Lemon / Grape 12oz',
        isClientBrand: false,
        shelfTier: 'Eye-Level',
        expectedFacings: 4,
        expectedMsrp: 2.49,
        expectedPromoPrice: 1.99,
      },
      {
        skuCode: 'REC-MX-12',
        brand: 'Recess',
        productName: 'Mood Botanical Sparkling 12oz',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 3,
        expectedMsrp: 3.49,
        expectedPromoPrice: 2.99,
      },
      {
        skuCode: 'KIN-EU-12',
        brand: 'Kin Euphorics',
        productName: 'Kin Spritz / Lightwave 8oz',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 2,
        expectedMsrp: 3.99,
        expectedPromoPrice: 2.49,
      },
      {
        skuCode: 'HOP-BT-16',
        brand: 'Hoplark',
        productName: 'Botanical Sparkling Tea 16oz',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 3,
        expectedMsrp: 2.79,
        expectedPromoPrice: 2.49,
      },
    ],
  },
  {
    id: 'plg-rtd-coffee',
    name: 'RTD Cold Brew & Refrigerated Coffee (Cooler Doors 4-5)',
    category: 'Ready-to-Drink Coffee',
    clientBrand: 'Chameleon Cold-Brew',
    targetShareOfShelfPct: 28,
    activePromotionName: 'Winter Morning Cold Brew Promo',
    activePromotionMechanic: 'ON SALE $3.49 (Reg $4.29)',
    expectedSignageText: 'ON SALE! $3.49 shelf blade',
    effectiveWindow: 'Nov 20 – Dec 20, 2026',
    slots: [
      {
        skuCode: 'CHM-CON-32',
        brand: 'Chameleon Cold-Brew',
        productName: 'Organic Cold-Brew Concentrate',
        isClientBrand: true,
        shelfTier: 'Eye-Level',
        expectedFacings: 4,
        expectedMsrp: 4.29,
        expectedPromoPrice: 3.49,
      },
      {
        skuCode: 'CHM-RTD-10',
        brand: 'Chameleon Cold-Brew',
        productName: 'Oat Milk Cold-Brew Latte',
        isClientBrand: true,
        shelfTier: 'Middle',
        expectedFacings: 3,
        expectedMsrp: 4.29,
        expectedPromoPrice: 3.49,
      },
      {
        skuCode: 'RIS-OM-7',
        brand: 'Rise Brewing Co.',
        productName: 'Nitro Oat Milk Mocha 7oz',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 4,
        expectedMsrp: 3.49,
        expectedPromoPrice: 2.99,
      },
      {
        skuCode: 'STM-CB-10',
        brand: 'Stumptown',
        productName: 'Original Cold Brew Stubby',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 3,
        expectedMsrp: 4.29,
        expectedPromoPrice: 2.99,
      },
      {
        skuCode: 'CAL-CB-10',
        brand: 'Califia Farms',
        productName: 'Single-Serve Cold Brew 10.5oz',
        isClientBrand: false,
        shelfTier: 'Eye-Level',
        expectedFacings: 2,
        expectedMsrp: 3.99,
        expectedPromoPrice: 3.49,
      },
      {
        skuCode: 'BIZ-OG-10',
        brand: 'Bizzy Organic',
        productName: 'Espresso Cold Brew',
        isClientBrand: false,
        shelfTier: 'Top',
        expectedFacings: 2,
        expectedMsrp: 3.99,
        expectedPromoPrice: 3.49,
      },
    ],
  },
  {
    id: 'plg-multipack-endcap',
    name: 'Sparkling Multipack Promotional Endcap',
    category: 'Multipack Sparkling Soda',
    clientBrand: 'Fizz & Go',
    targetShareOfShelfPct: 45,
    activePromotionName: 'Holiday Multipack Stacker',
    activePromotionMechanic: '2 FOR $4.00 When You Buy Two',
    expectedSignageText: 'SAVE! 2 FOR $4.00 WHEN YOU BUY TWO',
    effectiveWindow: 'Nov 25 – Dec 31, 2026',
    slots: [
      {
        skuCode: 'FNG-ZS-8PK',
        brand: 'Fizz & Go',
        productName: 'Zero Sugar Cherry 8-Pack',
        isClientBrand: true,
        shelfTier: 'Endcap',
        expectedFacings: 4,
        expectedMsrp: 5.49,
        expectedPromoPrice: 4.0,
      },
      {
        skuCode: 'SPK-RL-8PK',
        brand: 'Sparkle Spritz',
        productName: 'Raspberry Lime 8-Pack',
        isClientBrand: false,
        shelfTier: 'Endcap',
        expectedFacings: 3,
        expectedMsrp: 4.99,
        expectedPromoPrice: 4.0,
      },
      {
        skuCode: 'SPK-MP-8PK',
        brand: 'Sparkle Spritz',
        productName: 'Mango Peach 8-Pack',
        isClientBrand: false,
        shelfTier: 'Endcap',
        expectedFacings: 2,
        expectedMsrp: 4.99,
        expectedPromoPrice: 4.0,
      },
    ],
  },
];

export const PRICING_HISTORY: HistoricalPriceRecord[] = [
  {
    id: 'prc-1',
    skuCode: 'OLI-VC-12',
    brand: 'Olipop',
    productName: 'Vintage Cola 12oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.79,
    promoPrice: 2.49,
    competitorAvgPrice: 2.35,
    lastUpdated: '2026-11-28',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -10.8,
  },
  {
    id: 'prc-2',
    skuCode: 'OLI-SL-12',
    brand: 'Olipop',
    productName: 'Strawberry Lemon 12oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.79,
    promoPrice: 2.49,
    competitorAvgPrice: 2.35,
    lastUpdated: '2026-11-28',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -10.8,
  },
  {
    id: 'prc-3',
    skuCode: 'POP-SV-12',
    brand: 'Poppi',
    productName: 'Prebiotic Soda 12oz (All Flavors)',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.49,
    promoPrice: 1.99,
    competitorAvgPrice: 2.69,
    lastUpdated: '2026-11-29',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -20.1,
  },
  {
    id: 'prc-4',
    skuCode: 'REC-MX-12',
    brand: 'Recess',
    productName: 'Mood Botanical Sparkling 12oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 3.49,
    promoPrice: 2.99,
    competitorAvgPrice: 2.65,
    lastUpdated: '2026-11-27',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -14.3,
  },
  {
    id: 'prc-5',
    skuCode: 'KIN-EU-12',
    brand: 'Kin Euphorics',
    productName: 'Kin Spritz 8oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 3.99,
    promoPrice: 2.49,
    competitorAvgPrice: 2.89,
    lastUpdated: '2026-11-26',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -37.6,
  },
  {
    id: 'prc-6',
    skuCode: 'HOP-BT-16',
    brand: 'Hoplark',
    productName: 'Botanical Sparkling Tea 16oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.79,
    promoPrice: 2.49,
    competitorAvgPrice: 2.55,
    lastUpdated: '2026-11-25',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -10.8,
  },
  {
    id: 'prc-7',
    skuCode: 'CHM-CON-32',
    brand: 'Chameleon Cold-Brew',
    productName: 'Organic Cold-Brew Concentrate',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 4.29,
    promoPrice: 3.49,
    competitorAvgPrice: 3.85,
    lastUpdated: '2026-11-29',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -18.6,
  },
  {
    id: 'prc-8',
    skuCode: 'CHM-RTD-10',
    brand: 'Chameleon Cold-Brew',
    productName: 'Cold-Brew Latte 10oz',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 4.29,
    promoPrice: 3.49,
    competitorAvgPrice: 3.69,
    lastUpdated: '2026-11-29',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -18.6,
  },
  {
    id: 'prc-9',
    skuCode: 'RIS-OM-7',
    brand: 'Rise Brewing Co.',
    productName: 'Nitro Oat Milk Mocha 7oz',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 3.49,
    promoPrice: 2.99,
    competitorAvgPrice: 3.79,
    lastUpdated: '2026-11-28',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -14.3,
  },
  {
    id: 'prc-10',
    skuCode: 'STM-CB-10',
    brand: 'Stumptown',
    productName: 'Original Cold Brew 10.5oz',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 4.29,
    promoPrice: 2.99,
    competitorAvgPrice: 3.79,
    lastUpdated: '2026-11-28',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -30.3,
  },
  {
    id: 'prc-11',
    skuCode: 'CAL-CB-10',
    brand: 'Califia Farms',
    productName: 'Single-Serve Cold Brew 10.5oz',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 3.99,
    promoPrice: 3.49,
    competitorAvgPrice: 3.79,
    lastUpdated: '2026-11-27',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -12.5,
  },
  {
    id: 'prc-12',
    skuCode: 'BIZ-OG-10',
    brand: 'Bizzy Organic',
    productName: 'Espresso Cold Brew 10oz',
    category: 'Ready-to-Drink Coffee',
    retailer: 'Whole Foods Market',
    regularMsrp: 3.99,
    promoPrice: 3.49,
    competitorAvgPrice: 3.79,
    lastUpdated: '2026-11-26',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -12.5,
  },
  {
    id: 'prc-13',
    skuCode: 'FNG-ZS-8PK',
    brand: 'Fizz & Go',
    productName: 'Zero Sugar Cherry 8-Pack',
    category: 'Multipack Sparkling Soda',
    retailer: 'Kroger',
    regularMsrp: 5.49,
    promoPrice: 4.0,
    competitorAvgPrice: 4.49,
    lastUpdated: '2026-11-29',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -27.1,
  },
  {
    id: 'prc-14',
    skuCode: 'SPK-RL-8PK',
    brand: 'Sparkle Spritz',
    productName: 'Raspberry Lime 8-Pack',
    category: 'Multipack Sparkling Soda',
    retailer: 'Kroger',
    regularMsrp: 4.99,
    promoPrice: 4.0,
    competitorAvgPrice: 4.75,
    lastUpdated: '2026-11-29',
    weekLabel: '2026-W48',
    promoActive: true,
    priceDeltaPct: -19.8,
  },
  {
    id: 'prc-15',
    skuCode: 'OLI-VC-12-W46',
    brand: 'Olipop',
    productName: 'Vintage Cola 12oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.79,
    promoPrice: null,
    competitorAvgPrice: 2.49,
    lastUpdated: '2026-11-14',
    weekLabel: '2026-W46',
    promoActive: false,
    priceDeltaPct: 0,
  },
  {
    id: 'prc-16',
    skuCode: 'POP-SV-12-W46',
    brand: 'Poppi',
    productName: 'Prebiotic Soda 12oz',
    category: 'Functional Sparkling Beverages',
    retailer: 'Target',
    regularMsrp: 2.49,
    promoPrice: 2.29,
    competitorAvgPrice: 2.79,
    lastUpdated: '2026-11-14',
    weekLabel: '2026-W46',
    promoActive: true,
    priceDeltaPct: -8.0,
  },
];

export const SAMPLE_PRESETS: SamplePhotoPreset[] = [
  {
    id: 'preset-beverage-endcap',
    label: 'Target #1420 — Prebiotic Beverage Endcap',
    storeId: 'store-target-1420',
    planogramId: 'plg-prebiotic-sodas',
    imageUrl: '/src/assets/images/shelf_beverage_endcap_1796084418082.jpg',
    caption: '3-tier functional soda bay with Poppi 2-for-$4 hanger and mid-shelf stockout tag',
  },
  {
    id: 'preset-coffee-cooler',
    label: 'Whole Foods #088 — Cold Brew Cooler Aisle',
    storeId: 'store-wf-088',
    planogramId: 'plg-rtd-coffee',
    imageUrl: '/src/assets/images/shelf_rtd_coffee_aisle_1796084419037.jpg',
    caption: 'Refrigerated RTD coffee cooler with sale tags and bottom-tier depletion',
  },
  {
    id: 'preset-competitor-multipack',
    label: 'Kroger #412 — Competitor Multipack Stacker',
    storeId: 'store-kroger-412',
    planogramId: 'plg-multipack-endcap',
    imageUrl: '/src/assets/images/competitor_packaging_promo_1796084419151.jpg',
    caption: 'Cardboard endcap display featuring 2 FOR $4.00 promotional header card',
  },
];

export const INITIAL_AUDITS: AuditRecord[] = [
  {
    id: 'aud-1042',
    createdAt: '2026-11-29T14:22:00-08:00',
    storeId: 'store-target-1420',
    storeName: 'Target #1420',
    retailer: 'Target',
    planogramId: 'plg-prebiotic-sodas',
    planogramName: 'Functional & Prebiotic Beverages (4-ft Endcap)',
    clientBrand: 'Olipop',
    repName: 'Marcus Vance',
    imageUrl: '/src/assets/images/shelf_beverage_endcap_1796084418082.jpg',
    summary:
      'Olipop holds 34.4% share-of-shelf across 3 tiers (11 of 32 facings), matching the 34% planogram target. However, Poppi secured an eye-level 2-for-$4.00 feature hanger while a 2-facing Poppi Berry slot on Middle tier shows an explicit "Temporarily Out of Stock $1.99" tag.',
    totalCategoryFacings: 32,
    clientFacings: 11,
    shareOfShelfPct: 34.4,
    targetShareOfShelfPct: 34.0,
    shareOfShelfDeltaPct: 0.4,
    promoCompliance: 'partial',
    promoComplianceReason:
      'Olipop shelf rails display $2.49 feature pricing per Q4 mechanic, but expected promotional blade signage is absent while Poppi holds the center 2-for-$4.00 hanger.',
    stockoutCount: 1,
    lowStockCount: 1,
    detectedSkus: [
      {
        brand: 'Olipop',
        productName: 'Vintage Cola 12oz',
        isClientBrand: true,
        shelfTier: 'Middle',
        observedFacings: 2,
        expectedFacings: 3,
        observedPrice: 2.49,
        historicalMsrp: 2.79,
        priceVariancePct: -10.8,
        promoTagPresent: false,
        promoTagText: '$2.49 shelf rail',
        stockStatus: 'in_stock',
        notes: '1 facing below planogram allocation on Middle shelf.',
      },
      {
        brand: 'Olipop',
        productName: 'Strawberry Lemon 12oz',
        isClientBrand: true,
        shelfTier: 'Middle',
        observedFacings: 4,
        expectedFacings: 3,
        observedPrice: 2.49,
        historicalMsrp: 2.79,
        priceVariancePct: -10.8,
        promoTagPresent: false,
        promoTagText: '$2.49 shelf rail',
        stockStatus: 'in_stock',
        notes: 'Strong eye-level presence across Middle and Bottom tiers.',
      },
      {
        brand: 'Olipop',
        productName: 'Root Beer / Cherry Cola 12oz',
        isClientBrand: true,
        shelfTier: 'Top',
        observedFacings: 5,
        expectedFacings: 2,
        observedPrice: 2.49,
        historicalMsrp: 2.79,
        priceVariancePct: -10.8,
        promoTagPresent: false,
        promoTagText: '$1.99 / $2.49 adjacent rail',
        stockStatus: 'in_stock',
        notes: 'Expanded onto Top and Bottom tiers.',
      },
      {
        brand: 'Poppi',
        productName: 'Prebiotic Soda Assorted 12oz',
        isClientBrand: false,
        shelfTier: 'Middle',
        observedFacings: 8,
        expectedFacings: 4,
        observedPrice: 1.99,
        historicalMsrp: 2.49,
        priceVariancePct: -20.1,
        promoTagPresent: true,
        promoTagText: 'poppi 2 FOR $4.00 PREBIOTIC FAVORITES!',
        stockStatus: 'stockout',
        notes: 'Explicit TEMPORARILY OUT OF STOCK $1.99 tag in 2-facing middle bay.',
      },
      {
        brand: 'Recess',
        productName: 'Mood Botanical 12oz',
        isClientBrand: false,
        shelfTier: 'Top',
        observedFacings: 7,
        expectedFacings: 3,
        observedPrice: 2.99,
        historicalMsrp: 3.49,
        priceVariancePct: -14.3,
        promoTagPresent: false,
        promoTagText: '$2.99 rail',
        stockStatus: 'in_stock',
        notes: 'Double-stacked on Top and Bottom right bays.',
      },
      {
        brand: 'Kin Euphorics',
        productName: 'Kin Spritz 8oz',
        isClientBrand: false,
        shelfTier: 'Top',
        observedFacings: 4,
        expectedFacings: 2,
        observedPrice: 2.49,
        historicalMsrp: 3.99,
        priceVariancePct: -37.6,
        promoTagPresent: false,
        promoTagText: '$2.49 clearance/promo',
        stockStatus: 'low_stock',
        notes: 'Front-faced with shallow backstock.',
      },
    ],
    discrepancies: [
      'Olipop promotional shelf-talker blade missing on Eye-Level shelf despite $2.49 promo pricing.',
      'Poppi occupies 8 facings (double its 4-facing planogram cap) plus central 2-for-$4.00 overhang sign.',
      'Middle-right bay shows explicit "TEMPORARILY OUT OF STOCK $1.99" placard.',
    ],
    competitorHighlights: [
      'Poppi running aggressive $1.99 / 2-for-$4.00 undercut vs Olipop $2.49 (-20.1% price index).',
      'Kin Euphorics discounted 37.6% below $3.99 MSRP to $2.49 on top/bottom right edges.',
    ],
  },
  {
    id: 'aud-1039',
    createdAt: '2026-11-28T10:15:00-08:00',
    storeId: 'store-wf-088',
    storeName: 'Whole Foods #088',
    retailer: 'Whole Foods Market',
    planogramId: 'plg-rtd-coffee',
    planogramName: 'RTD Cold Brew & Refrigerated Coffee (Cooler Doors 4-5)',
    clientBrand: 'Chameleon Cold-Brew',
    repName: 'Elena Rostova',
    imageUrl: '/src/assets/images/shelf_rtd_coffee_aisle_1796084419037.jpg',
    summary:
      'Chameleon Cold-Brew maintains 29.5% share-of-shelf across cooler shelves, beating the 28% planogram target. However, Shelf 3 and Shelf 4 show severe empty voids on the left side, and Chameleon shelf tags show $4.29 regular price instead of the active $3.49 sale tag.',
    totalCategoryFacings: 44,
    clientFacings: 13,
    shareOfShelfPct: 29.5,
    targetShareOfShelfPct: 28.0,
    shareOfShelfDeltaPct: 1.5,
    promoCompliance: 'non_compliant',
    promoComplianceReason:
      'Expected "ON SALE! $3.49" promotional tags are displayed on Califia Farms and Bizzy, while Chameleon Cold-Brew remains priced at $4.29 MSRP without sale signage.',
    stockoutCount: 2,
    lowStockCount: 1,
    detectedSkus: [
      {
        brand: 'Chameleon Cold-Brew',
        productName: 'Organic Cold-Brew Concentrate',
        isClientBrand: true,
        shelfTier: 'Eye-Level',
        observedFacings: 13,
        expectedFacings: 7,
        observedPrice: 4.29,
        historicalMsrp: 4.29,
        priceVariancePct: 0,
        promoTagPresent: false,
        promoTagText: '$4.29 regular tag (promo missing)',
        stockStatus: 'low_stock',
        notes: 'Present across 4 tiers, but missing $3.49 Winter Morning promo tag.',
      },
      {
        brand: 'Rise Brewing Co.',
        productName: 'Nitro Oat Milk Mocha 7oz',
        isClientBrand: false,
        shelfTier: 'Top',
        observedFacings: 8,
        expectedFacings: 4,
        observedPrice: 2.99,
        historicalMsrp: 3.49,
        priceVariancePct: -14.3,
        promoTagPresent: true,
        promoTagText: 'SALE! $2.99 (was $3.49)',
        stockStatus: 'in_stock',
        notes: 'Full double-tier block on upper left cooler.',
      },
      {
        brand: 'Stumptown',
        productName: 'Original Cold Brew',
        isClientBrand: false,
        shelfTier: 'Top',
        observedFacings: 6,
        expectedFacings: 3,
        observedPrice: 2.99,
        historicalMsrp: 4.29,
        priceVariancePct: -30.3,
        promoTagPresent: true,
        promoTagText: 'SALE! $2.99 (was $4.29)',
        stockStatus: 'stockout',
        notes: 'Shelf 3 and Shelf 4 left bays depleted.',
      },
      {
        brand: 'Califia Farms',
        productName: 'Single-Serve Cold Brew',
        isClientBrand: false,
        shelfTier: 'Eye-Level',
        observedFacings: 4,
        expectedFacings: 2,
        observedPrice: 3.49,
        historicalMsrp: 3.99,
        priceVariancePct: -12.5,
        promoTagPresent: true,
        promoTagText: 'ON SALE! $3.49',
        stockStatus: 'in_stock',
        notes: 'Compliant promo signage installed.',
      },
    ],
    discrepancies: [
      'Chameleon Cold-Brew priced at $4.29 MSRP instead of contracted $3.49 promo price.',
      'Large empty cooler voids on Shelf 3 left and Shelf 4 right reducing overall category fullness.',
    ],
    competitorHighlights: [
      'Stumptown and Rise Brewing Co. both running $2.99 red SALE! blades, undercutting Chameleon by $1.30/unit.',
    ],
  },
];

export const INITIAL_ALERTS: BrandAlert[] = [
  {
    id: 'alt-901',
    auditId: 'aud-1042',
    createdAt: '2026-11-29T14:23:00-08:00',
    storeId: 'store-target-1420',
    storeName: 'Target #1420',
    brand: 'Olipop',
    skuName: 'Prebiotic Soda Endcap Signage',
    category: 'promo_compliance',
    severity: 'warning',
    status: 'open',
    title: 'Missing Q4 promo blade; competitor holds 2-for-$4.00 overhang',
    detail:
      'Target #1420 applied the $2.49 rail price for Olipop but omitted the promotional blade, while Poppi installed an eye-level 2-for-$4.00 overhang sign (-20.1% vs MSRP).',
    recommendedAction: 'Dispatch DSD merchandiser to install Q4 Olipop promo blade and audit Poppi facing cap.',
  },
  {
    id: 'alt-902',
    auditId: 'aud-1042',
    createdAt: '2026-11-29T14:23:00-08:00',
    storeId: 'store-target-1420',
    storeName: 'Target #1420',
    brand: 'Poppi',
    skuName: 'Prebiotic Soda 12oz (Middle Bay)',
    category: 'stockout',
    severity: 'info',
    status: 'open',
    title: 'Competitor stockout opportunity on Eye-Level bay ($1.99)',
    detail:
      'Middle-right bay displays "TEMPORARILY OUT OF STOCK $1.99" placard across 2 facings during active 2-for-$4.00 promo.',
    recommendedAction: 'Negotiate temporary fill-in facings with beverage buyer for Olipop Vintage Cola.',
  },
  {
    id: 'alt-903',
    auditId: 'aud-1039',
    createdAt: '2026-11-28T10:16:00-08:00',
    storeId: 'store-wf-088',
    storeName: 'Whole Foods #088',
    brand: 'Chameleon Cold-Brew',
    skuName: 'Organic Cold-Brew Concentrate',
    category: 'promo_compliance',
    severity: 'critical',
    status: 'open',
    title: 'Contracted $3.49 promo tag missing (ringing at $4.29 MSRP)',
    detail:
      'Whole Foods #088 shows regular $4.29 shelf pricing on Chameleon while competitors Stumptown and Rise display red $2.99 SALE! blades.',
    recommendedAction: 'Alert Whole Foods Southwest category coordinator to activate $3.49 POS scan and hang tags.',
  },
  {
    id: 'alt-904',
    auditId: 'aud-1039',
    createdAt: '2026-11-28T10:16:00-08:00',
    storeId: 'store-wf-088',
    storeName: 'Whole Foods #088',
    brand: 'Chameleon Cold-Brew',
    skuName: 'Cooler Shelf 3 & 4 Replenishment',
    category: 'stockout',
    severity: 'critical',
    status: 'acknowledged',
    title: 'Severe cooler void on Shelf 3 & 4 (2 depleted bays)',
    detail:
      'Two full shelf sections in Doors 4-5 are out of stock during weekend peak.',
    recommendedAction: 'Trigger emergency backroom pull and increase Friday DSD case drop by +4 cases.',
  },
];

interface PersistedState {
  planograms: Planogram[];
  audits: AuditRecord[];
  alerts: BrandAlert[];
}

function loadPersistedState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        planograms: Array.isArray(parsed.planograms) && parsed.planograms.length > 0 ? parsed.planograms : INITIAL_PLANOGRAMS,
        audits: Array.isArray(parsed.audits) && parsed.audits.length > 0 ? parsed.audits : INITIAL_AUDITS,
        alerts: Array.isArray(parsed.alerts) && parsed.alerts.length > 0 ? parsed.alerts : INITIAL_ALERTS,
      };
    }
  } catch (err) {
    console.warn('Could not read persisted state, using defaults:', err);
  }
  return {
    planograms: [...INITIAL_PLANOGRAMS],
    audits: [...INITIAL_AUDITS],
    alerts: [...INITIAL_ALERTS],
  };
}

const state: PersistedState = loadPersistedState();

function savePersistedState(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Unable to write state file:', err);
  }
}

export function getWorkspacePayload(): WorkspacePayload {
  return {
    stores: STORES,
    planograms: state.planograms,
    pricingHistory: PRICING_HISTORY,
    audits: state.audits,
    alerts: state.alerts,
    samplePresets: SAMPLE_PRESETS,
  };
}

export function getPlanogramById(id: string): Planogram | undefined {
  return state.planograms.find((p) => p.id === id);
}

export function getStoreById(id: string): StoreLocation | undefined {
  return STORES.find((s) => s.id === id);
}

export function addAuditWithAlerts(audit: AuditRecord, newAlerts: BrandAlert[]): void {
  state.audits.unshift(audit);
  if (newAlerts.length > 0) {
    state.alerts.unshift(...newAlerts);
  }
  savePersistedState();
}

export function updateAlertStatus(
  alertId: string,
  status: AlertStatus,
  resolvedNote?: string
): BrandAlert | null {
  const target = state.alerts.find((a) => a.id === alertId);
  if (!target) {
    return null;
  }
  target.status = status;
  if (resolvedNote !== undefined) {
    target.resolvedNote = resolvedNote;
  }
  savePersistedState();
  return target;
}

export function updatePlanogramSlot(
  planogramId: string,
  skuCode: string,
  updates: { expectedFacings?: number; expectedPromoPrice?: number | null; expectedMsrp?: number }
): Planogram | null {
  const planogram = state.planograms.find((p) => p.id === planogramId);
  if (!planogram) {
    return null;
  }
  const slot = planogram.slots.find((s) => s.skuCode === skuCode);
  if (!slot) {
    return null;
  }
  if (typeof updates.expectedFacings === 'number' && updates.expectedFacings >= 0) {
    slot.expectedFacings = updates.expectedFacings;
  }
  if (updates.expectedPromoPrice !== undefined) {
    slot.expectedPromoPrice = updates.expectedPromoPrice;
  }
  if (typeof updates.expectedMsrp === 'number' && updates.expectedMsrp > 0) {
    slot.expectedMsrp = updates.expectedMsrp;
  }
  savePersistedState();
  return planogram;
}
