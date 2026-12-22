import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Server } from 'node:http';
import { makeServer } from './app.ts';
import { loadDeployment, loadSigner, projectRoot } from './deployment.ts';
import { fixtureReader } from './fixture.ts';
import { readSnapshot } from './horizon.ts';
import { readReceipt } from './proof.ts';
import { setRoomNotice } from './publish.ts';
import { emptyReport, toReport } from './report.ts';
import { testnetWriter } from './testnet.ts';

const flags = ['--fixture', '--sample', '--operator'];

export async function makeMain(args: string[], root = projectRoot): Promise<Server> {
  if (args.length > 1 || args.some((arg) => !flags.includes(arg))) {
    throw new Error('Use at most one of ' + flags.join(', '));
  }
  if (args[0] === '--fixture') {
    return makeServer({ mode: 'fixture', read: (selection) => fixtureReader(selection, true) });
  }

  // Which accounts to read is decided once, so the page's label stays true. The
  // file is re-read per request so a new room-change hash needs no restart.
  const { deployment, sample } = await loadDeployment({ sample: args[0] === '--sample', root });
  const load = () => loadDeployment({ sample, root });

  let publish: (() => Promise<void>) | undefined;
  if (args[0] === '--operator') {
    if (sample) throw new Error('Operator mode needs your own accounts. Run `npm run setup` first.');
    // Only the publisher key is ever loaded into the serving process.
    const signer = await loadSigner('publisher', deployment.publisher, root);
    let busy = false;
    publish = async () => {
      if (busy) return;
      busy = true;
      try {
        await setRoomNotice(testnetWriter(), (await load()).deployment, signer, 'r2', root);
      } catch (error) {
        console.error('Publish failed: ' + (error as Error).message);
        throw error;
      } finally {
        busy = false;
      }
    };
  }

  return makeServer({
    mode: 'live',
    sample,
    publish,
    read: async (selection) => {
      try {
        const { deployment } = await load();
        return toReport(await readSnapshot(deployment), deployment, 'live', selection, Date.now());
      } catch {
        return emptyReport('live', 'unavailable');
      }
    },
    receipt: async (report) => readReceipt((await load()).deployment, report),
    receiptHash: async () => (await load()).deployment.transactions.roomChange,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const port = Number(process.env.PORT || 8787);
  makeMain(args)
    .then((server) => {
      server.on('error', (error) => {
        console.error('Could not listen on port ' + port + ': ' + error.message);
        process.exitCode = 1;
      });
      server.listen(port, '127.0.0.1', () => console.log('Locale Latch is running at http://127.0.0.1:' + port));
    })
    .catch((error: Error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
