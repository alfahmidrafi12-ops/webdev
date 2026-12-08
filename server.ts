import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import ownerAccessHandler from './api/owner-access.ts';
import courierCheckHandler from './api/courier-check.ts';
import generateStoreHandler from './api/generate-store.ts';
import enhanceProductHandler from './api/enhance-product.ts';
import emailOtpHandler from './api/email-otp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.all('/api/owner-access', (req, res) => {
    void ownerAccessHandler(req, res);
  });

  app.all('/api/courier-check', (req, res) => {
    void courierCheckHandler(req, res);
  });

  app.all('/api/generate-store', (req, res) => {
    void generateStoreHandler(req, res);
  });

  app.all('/api/enhance-product', (req, res) => {
    void enhanceProductHandler(req, res);
  });

  app.all('/api/email-otp', (req, res) => {
    void emailOtpHandler(req, res);
  });

  app.get('/api/public-host-status', async (req, res) => {
    const rawHost = String(req.query.host || req.headers.host || '').trim();
    const cleanHost = rawHost.replace(/^https?:\/\//, '').split('/')[0];
    if (!cleanHost) {
      res.json({ live: false, isDevPreview: false });
      return;
    }

    const isDevPreview = cleanHost.startsWith('ais-dev-');
    const publicHost = isDevPreview ? cleanHost.replace(/^ais-dev-/, 'ais-pre-') : cleanHost;

    if (!isDevPreview) {
      res.json({ live: true, isDevPreview: false, publicHost });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const probe = await fetch(`https://${publicHost}/`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timer);
      res.json({
        live: probe.status >= 200 && probe.status < 400,
        status: probe.status,
        isDevPreview: true,
        publicHost,
      });
    } catch {
      res.json({
        live: false,
        status: 404,
        isDevPreview: true,
        publicHost,
      });
    }
  });

  // Ensure unmatched /api/* paths always return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(['/', '/store/:slug', '/s/:slug', '/admin/:storeId', '*'], (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crecker Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
