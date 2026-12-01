import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Modality, type LiveServerMessage } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import type { AlertStatus } from './src/shared/types.ts';
import {
  PRICING_HISTORY,
  addAuditWithAlerts,
  getPlanogramById,
  getStoreById,
  getWorkspacePayload,
  updateAlertStatus,
  updatePlanogramSlot,
} from './src/server/data.ts';
import {
  analyzeShelfPhotoWithGemini,
  createGeminiClient,
  verifyLiveRetailPricingWithSearch,
} from './src/server/gemini.ts';

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/workspace', (_req, res) => {
    res.json(getWorkspacePayload());
  });

  app.get('/api/pricing-history', (req, res) => {
    const query = String(req.query.q || '').trim().toLowerCase();
    const retailer = String(req.query.retailer || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();

    const filtered = PRICING_HISTORY.filter((row) => {
      const matchesQuery =
        !query ||
        row.brand.toLowerCase().includes(query) ||
        row.productName.toLowerCase().includes(query) ||
        row.skuCode.toLowerCase().includes(query);
      const matchesRetailer = !retailer || retailer === 'all' || row.retailer.toLowerCase() === retailer;
      const matchesCategory = !category || category === 'all' || row.category.toLowerCase() === category;
      return matchesQuery && matchesRetailer && matchesCategory;
    });

    res.json({ items: filtered });
  });

  app.post('/api/pricing-history/verify', async (req, res) => {
    try {
      const { brand, productName, retailer, historicalMsrp, promoPrice } = req.body as {
        brand?: string;
        productName?: string;
        retailer?: string;
        historicalMsrp?: number | null;
        promoPrice?: number | null;
      };

      if (!brand || !productName) {
        res.status(400).json({ error: 'Brand and productName are required for live pricing verification.' });
        return;
      }

      const result = await verifyLiveRetailPricingWithSearch({
        brand,
        productName,
        retailer: retailer || 'Target',
        historicalMsrp,
        promoPrice,
      });

      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Live retail pricing verification failed.';
      console.error('Error in POST /api/pricing-history/verify:', err);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/audits/analyze', async (req, res) => {
    try {
      const {
        imageBase64,
        mimeType,
        presetImageUrl,
        storeId,
        planogramId,
        clientBrandOverride,
        repName,
        repNotes,
      } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        presetImageUrl?: string;
        storeId?: string;
        planogramId?: string;
        clientBrandOverride?: string;
        repName?: string;
        repNotes?: string;
      };

      const store = getStoreById(storeId || '');
      if (!store) {
        res.status(400).json({ error: 'Selected store was not found.' });
        return;
      }

      const planogram = getPlanogramById(planogramId || '');
      if (!planogram) {
        res.status(400).json({ error: 'Selected planogram was not found.' });
        return;
      }

      let resolvedBase64 = imageBase64 || '';
      let resolvedMimeType = mimeType || 'image/jpeg';
      let displayImageUrl = presetImageUrl || '';

      if (!resolvedBase64 && presetImageUrl) {
        const cleanRelative = presetImageUrl.replace(/^\/+/, '');
        const candidatePaths = [
          path.resolve(process.cwd(), cleanRelative),
          path.resolve(process.cwd(), 'dist', cleanRelative),
        ];
        const existingPath = candidatePaths.find((p) => fs.existsSync(p));
        if (!existingPath) {
          res.status(404).json({ error: `Preset image not found at ${presetImageUrl}.` });
          return;
        }
        resolvedBase64 = fs.readFileSync(existingPath).toString('base64');
        resolvedMimeType = existingPath.endsWith('.png') ? 'image/png' : 'image/jpeg';
      }

      if (!resolvedBase64) {
        res.status(400).json({ error: 'A shelf photo or sample preset image is required for analysis.' });
        return;
      }

      if (resolvedBase64.startsWith('data:')) {
        const commaIdx = resolvedBase64.indexOf(',');
        const header = resolvedBase64.slice(0, commaIdx);
        const mimeMatch = header.match(/data:([^;]+);/);
        if (mimeMatch) {
          resolvedMimeType = mimeMatch[1];
        }
        resolvedBase64 = resolvedBase64.slice(commaIdx + 1);
      }

      if (!displayImageUrl) {
        displayImageUrl = `data:${resolvedMimeType};base64,${resolvedBase64}`;
      }

      const pricingContext = PRICING_HISTORY.filter(
        (p) => p.category === planogram.category || p.retailer === store.retailer
      );

      const { audit, alerts } = await analyzeShelfPhotoWithGemini({
        imageBase64: resolvedBase64,
        mimeType: resolvedMimeType,
        imageUrl: displayImageUrl,
        store,
        planogram,
        clientBrandOverride,
        repName: repName || 'Field Rep',
        repNotes,
        pricingContext,
      });

      addAuditWithAlerts(audit, alerts);
      res.status(201).json({ audit, alerts });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Shelf analysis failed.';
      console.error('Error in POST /api/audits/analyze:', err);
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/alerts/:id', (req, res) => {
    const { id } = req.params;
    const { status, resolvedNote } = req.body as { status?: AlertStatus; resolvedNote?: string };
    if (!status || !['open', 'acknowledged', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid alert status.' });
      return;
    }
    const updated = updateAlertStatus(id, status, resolvedNote);
    if (!updated) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    res.json({ alert: updated });
  });

  app.patch('/api/planograms/:planogramId/slots/:skuCode', (req, res) => {
    const { planogramId, skuCode } = req.params;
    const { expectedFacings, expectedPromoPrice, expectedMsrp } = req.body as {
      expectedFacings?: number;
      expectedPromoPrice?: number | null;
      expectedMsrp?: number;
    };

    const updated = updatePlanogramSlot(planogramId, skuCode, {
      expectedFacings,
      expectedPromoPrice,
      expectedMsrp,
    });

    if (!updated) {
      res.status(404).json({ error: 'Planogram or SKU slot not found.' });
      return;
    }

    res.json({ planogram: updated });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/api/live-voice' });

  wss.on('connection', async (clientWs, req) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof createGeminiClient>['live']['connect']>> | null =
      null;

    try {
      const url = new URL(req.url || '/api/live-voice', `http://${req.headers.host || 'localhost'}`);
      const storeId = url.searchParams.get('storeId') || '';
      const planogramId = url.searchParams.get('planogramId') || '';

      const workspace = getWorkspacePayload();
      const selectedStore = getStoreById(storeId) || workspace.stores[0];
      const selectedPlanogram = getPlanogramById(planogramId) || workspace.planograms[0];
      const openAlerts = workspace.alerts.filter((a) => a.status !== 'resolved');
      const relevantPricing = workspace.pricingHistory.filter(
        (p) => p.category === selectedPlanogram?.category || p.retailer === selectedStore?.retailer
      );

      const ai = createGeminiClient();
      const systemInstruction = `You are ShelfScope Voice Copilot, a concise, hands-free retail field merchandising advisor speaking with a field rep inside ${selectedStore?.name} (${selectedStore?.retailer}, ${selectedStore?.city}).
Current Planogram Focus: ${selectedPlanogram?.name} (Client Brand: ${selectedPlanogram?.clientBrand}, Target Share-of-Shelf: ${selectedPlanogram?.targetShareOfShelfPct}%).
Active Promotion: ${selectedPlanogram?.activePromotionName} — ${selectedPlanogram?.activePromotionMechanic}. Expected Signage: ${selectedPlanogram?.expectedSignageText}.

Planogram Slots:
${JSON.stringify(selectedPlanogram?.slots ?? [], null, 2)}

Historical Pricing Reference:
${JSON.stringify(relevantPricing, null, 2)}

Open Brand Manager Alerts (${openAlerts.length}):
${JSON.stringify(openAlerts.slice(0, 6), null, 2)}

Keep spoken replies crisp, direct, and actionable (2-3 sentences unless asked for a full breakdown). Quote exact dollar prices, facing counts, and shelf tiers accurately.`;

      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ ready: true }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== clientWs.OPEN) return;
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onerror: (err: unknown) => {
            console.error('Gemini Live error:', err);
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(
                JSON.stringify({
                  error: err instanceof Error ? err.message : 'Live voice session error.',
                })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      clientWs.on('message', (raw) => {
        if (!liveSession) return;
        try {
          const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
          if (msg.audio) {
            liveSession.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.text) {
            liveSession.sendRealtimeInput({ text: msg.text });
          }
        } catch (err) {
          console.warn('Invalid client WS payload:', err);
        }
      });

      clientWs.on('close', () => {
        try {
          liveSession?.close();
        } catch {
          // ignore close errors
        }
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to start live voice session.';
      console.error('Failed to initialize Gemini Live WebSocket:', err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: message }));
        clientWs.close();
      }
    }
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`ShelfScope server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
