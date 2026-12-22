/** Build the static site into dist/. It needs no server side code. */
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
await rm(root + 'dist', { recursive: true, force: true });
await mkdir(root + 'dist', { recursive: true });
await build({
  absWorkingDir: root,
  entryPoints: ['web/app.ts'],
  outfile: 'dist/app.js',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  define: { global: 'globalThis' },
  logLevel: 'warning',
});
for (const file of ['index.html', 'style.css']) await copyFile(root + 'web/' + file, root + 'dist/' + file);
console.log('Built dist/');
