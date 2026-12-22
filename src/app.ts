import { createServer } from 'node:http';
import type { Server, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { parseSelection } from './catalog.ts';
import type { Selection } from './catalog.ts';
import type { Receipt } from './proof.ts';
import { emptyReport } from './report.ts';
import type { Mode, Report } from './report.ts';

export type Options = {
  mode: Mode;
  /** True when reading the published sample accounts instead of your own. */
  sample?: boolean;
  read: (selection: Selection) => Promise<Report>;
  /** Present only in operator mode. */
  publish?: () => Promise<void>;
  receipt?: (report: Report) => Promise<Receipt>;
  receiptHash?: () => Promise<string | null>;
};

const assets = {
  '/': ['../public/index.html', 'text/html; charset=utf-8'],
  '/style.css': ['../public/style.css', 'text/css; charset=utf-8'],
  '/status.mjs': ['../public/status.mjs', 'text/javascript; charset=utf-8'],
  '/view.mjs': ['../public/view.mjs', 'text/javascript; charset=utf-8'],
} as const;

const securityHeaders = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
};

function json(response: ServerResponse, status: number, content: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(content));
}

/** A loopback-only reader. The request can choose a catalogued notice and nothing else. */
export function makeServer(options: Options): Server {
  const server = createServer(async (request, response) => {
    try {
      const address = server.address();
      if (!address || typeof address === 'string' || address.address !== '127.0.0.1') {
        return json(response, 403, { error: 'Loopback required' });
      }
      const host = '127.0.0.1:' + address.port;
      const origin = 'http://' + host;
      // Exact Host and Origin checks stop DNS rebinding and cross-site requests.
      if (request.headers.host !== host) return json(response, 403, { error: 'Host rejected' });
      const url = new URL(request.url ?? '/', origin);
      if (url.origin !== origin) return json(response, 403, { error: 'URL rejected' });

      if (url.pathname === '/operator/publish' && options.publish && options.mode === 'live') {
        const bodyless =
          !request.headers['transfer-encoding'] && (request.headers['content-length'] ?? '0') === '0';
        if (request.method !== 'POST' || request.headers.origin !== origin || url.search || !bodyless) {
          return json(response, 403, { error: 'Operator request rejected' });
        }
        await options.publish();
        return json(response, 202, { status: 'Check Testnet evidence' });
      }
      if (request.method !== 'GET') return json(response, 404, { error: 'Not found' });

      if (Object.hasOwn(assets, url.pathname)) {
        const [file, type] = assets[url.pathname as keyof typeof assets];
        const data = await readFile(new URL(file, import.meta.url));
        response.writeHead(200, { 'Content-Type': type, ...securityHeaders });
        return response.end(data);
      }
      if (url.pathname === '/mode') {
        return json(response, 200, {
          mode: options.mode,
          sample: options.mode === 'live' && !!options.sample,
          operator: options.mode === 'live' && !!options.publish,
          receiptHash: options.mode === 'live' ? ((await options.receiptHash?.()) ?? null) : null,
        });
      }
      if (url.pathname !== '/qr' && url.pathname !== '/check') return json(response, 404, { error: 'Not found' });

      const selection = parseSelection(url.searchParams);
      if (!selection) {
        return json(response, 400, { report: emptyReport(options.mode, 'mismatched'), receipt: null });
      }
      if (url.pathname === '/qr') {
        const target = origin + '/?notice=' + selection.notice + '&locale=es&edition=e1';
        response.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
        return response.end(await QRCode.toBuffer(target, { errorCorrectionLevel: 'M', width: 320 }));
      }

      let report = await options.read(selection);
      const started = performance.now();
      let receipt = options.mode === 'live' && options.receipt ? await options.receipt(report) : null;
      // Time spent verifying the receipt comes out of the observation's lifetime.
      report = { ...report, ttlMs: Math.max(0, report.ttlMs - (performance.now() - started)) };
      if (report.ttlMs <= 0 && report.ledger !== null) {
        report = emptyReport(options.mode, 'unavailable');
        if (receipt) receipt = { ...receipt, paired: false };
      }
      return json(response, 200, { report, receipt });
    } catch {
      if (response.headersSent) return response.end();
      return json(response, 503, { report: emptyReport(options.mode, 'unavailable'), receipt: null });
    }
  });
  return server;
}
