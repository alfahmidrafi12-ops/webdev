import type { IncomingMessage, ServerResponse } from 'http';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const rawUrl = req.url || '';
    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const rawHost = String(parsedUrl.searchParams.get('host') || req.headers.host || '').trim();
    const cleanHost = rawHost.replace(/^https?:\/\//, '').split('/')[0];

    if (!cleanHost) {
      res.statusCode = 200;
      res.end(JSON.stringify({ live: false, isDevPreview: false }));
      return;
    }

    const isDevPreview = cleanHost.startsWith('ais-dev-');
    const publicHost = isDevPreview ? cleanHost.replace(/^ais-dev-/, 'ais-pre-') : cleanHost;

    if (!isDevPreview) {
      res.statusCode = 200;
      res.end(JSON.stringify({ live: true, isDevPreview: false, publicHost }));
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const probe = await fetch(`https://${publicHost}/`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        live: probe.status >= 200 && probe.status < 400,
        status: probe.status,
        isDevPreview: true,
        publicHost,
      })
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ live: false, status: 404, isDevPreview: false }));
  }
}
