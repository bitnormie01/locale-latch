import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { makeServer } from '../src/app.ts';
import { makeMain } from '../src/main.ts';
import { emptyReport } from '../src/report.ts';

test('only a same-origin empty POST can reach the publisher', async () => {
  let published = 0;
  const server = makeServer({
    mode: 'live',
    read: async () => emptyReport('live', 'unavailable'),
    publish: async () => {
      published++;
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const origin = 'http://127.0.0.1:' + port;
  const post = (headers: Record<string, string>, path = '/operator/publish') =>
    new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port, path, method: 'POST', headers }, (response) => {
        response.resume();
        resolve(response.statusCode!);
      })
        .on('error', reject)
        .end();
    });
  try {
    assert.equal(await post({}), 403);
    assert.equal(await post({ origin: 'https://example.com' }), 403);
    assert.equal(await post({ origin, host: 'attacker.example' }), 403);
    assert.equal(await post({ origin }, '/operator/publish?x=1'), 403);
    assert.equal(published, 0);
    assert.equal(await post({ origin }), 202);
    assert.equal(published, 1);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('unknown or combined flags are refused before anything starts', async () => {
  await assert.rejects(makeMain(['--mainnet']));
  await assert.rejects(makeMain(['--fixture', '--operator']));
  const fixture = await makeMain(['--fixture']);
  assert.equal(fixture.listening, false);
});

test('operator mode refuses the published sample accounts', async () => {
  // A directory holding only the sample stands in for a fresh clone.
  const { mkdtemp, copyFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { projectRoot } = await import('../src/deployment.ts');
  const root = await mkdtemp(join(tmpdir(), 'locale-latch-'));
  try {
    await copyFile(join(projectRoot, 'testnet.json'), join(root, 'testnet.json'));
    await assert.rejects(makeMain(['--operator'], root), /npm run setup/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
