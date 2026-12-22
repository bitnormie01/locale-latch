/**
 * One-command Testnet setup: two throwaway accounts, funded by Friendbot, each
 * publishing its own notice entries. Nothing here touches mainnet.
 */
import { Keypair } from '@stellar/stellar-sdk';
import { saveDeployment, saveSecret } from '../src/deployment.ts';
import { readSnapshot } from '../src/horizon.ts';
import { publishNotices } from '../src/publish.ts';
import { toReport } from '../src/report.ts';
import { fundWithFriendbot, testnetWriter } from '../src/testnet.ts';

const explorer = 'https://stellar.expert/explorer/testnet';

async function setup(): Promise<void> {
  const publisher = Keypair.random();
  const translator = Keypair.random();
  console.log('Funding two new Testnet accounts with Friendbot...');
  await Promise.all([fundWithFriendbot(publisher.publicKey()), fundWithFriendbot(translator.publicKey())]);
  await saveSecret('publisher', publisher);
  await saveSecret('translator', translator);

  console.log('Publishing the source notices and the Spanish editions...');
  const deployment = await publishNotices(testnetWriter(), publisher, translator);
  await saveDeployment(deployment);

  console.log('\nPublisher   ' + explorer + '/account/' + deployment.publisher);
  console.log('  wrote     ' + explorer + '/tx/' + deployment.transactions.publisher);
  console.log('Translator  ' + explorer + '/account/' + deployment.translator);
  console.log('  wrote     ' + explorer + '/tx/' + deployment.transactions.translator);

  const selection = { notice: 'room-change', locale: 'es', edition: 'e1' } as const;
  for (let attempt = 1; ; attempt++) {
    try {
      const report = toReport(await readSnapshot(deployment), deployment, 'live', selection, Date.now());
      console.log('\nRead back at ledger ' + report.ledger + ':');
      for (const card of report.cards) console.log('  ' + card.title + ': ' + card.state);
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
  console.log('\nSaved to .local/ (git-ignored). Next: npm start -- --operator');
}

setup().catch((error: Error) => {
  console.error('Setup failed: ' + error.message);
  process.exitCode = 1;
});
