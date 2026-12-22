/** Serve dist/ on this computer only. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

export function staticServer() {
  return createServer(async (request, response) => {
    const found = files[new URL(request.url ?? '/', 'http://localhost').pathname];
    if (!found) return response.writeHead(404).end('Not found');
    try {
      const body = await readFile(new URL('../dist/' + found[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': found[1], 'Cache-Control': 'no-store' }).end(body);
    } catch {
      response.writeHead(500).end('Run npm run build first');
    }
  });
}

if (process.argv[1]?.endsWith('serve.ts')) {
  const port = Number(process.env.PORT || 8787);
  staticServer().listen(port, '127.0.0.1', () => console.log('Locale Latch is running at http://127.0.0.1:' + port));
}
