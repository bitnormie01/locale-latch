/** `npm run change` moves the workshop to Room 4; `npm run restore` moves it back. */
import { loadDeployment, loadSigner } from '../src/deployment.ts';
import { setRoomNotice } from '../src/publish.ts';
import { testnetWriter } from '../src/testnet.ts';

async function run(command: string | undefined): Promise<void> {
  if (command !== 'change' && command !== 'restore') throw new Error('Use `change` or `restore`');
  const { deployment, sample } = await loadDeployment();
  if (sample) throw new Error('This needs your own accounts. Run `npm run setup` first.');
  const publisher = await loadSigner('publisher', deployment.publisher);
  const result = await setRoomNotice(testnetWriter(), deployment, publisher, command === 'change' ? 'r2' : 'r1');
  if (!result) {
    console.log('The publisher account already holds that wording; nothing sent.');
    return;
  }
  console.log('Published at ledger ' + result.ledger);
  console.log('https://stellar.expert/explorer/testnet/tx/' + result.hash);
}

run(process.argv[2]).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
