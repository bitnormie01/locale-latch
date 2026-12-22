/** Publish a fresh sample on Testnet and write its public references to sample.json. */
import { mkdir, writeFile } from 'node:fs/promises';
import { Keypair } from '@stellar/stellar-sdk';
import { fundWithFriendbot, keySigner, publishNotice } from '../src/ledger.ts';
import { lastChange } from '../src/horizon.ts';
import { STORY, runStory } from '../src/story.ts';

const garden = {
  notice: 'garden-chat',
  language: 'es',
  source: 'Garden chat meets in the courtyard on Sundays at 11:00.',
  translation: 'La charla de jardinería es en el patio los domingos a las 11:00.',
};

const publisherKey = Keypair.random();
const translatorKey = Keypair.random();
await mkdir(new URL('../.local/', import.meta.url), { recursive: true });
await writeFile(new URL('../.local/sample-keys.json', import.meta.url), JSON.stringify({ publisher: publisherKey.secret(), translator: translatorKey.secret() }) + '\n', { mode: 0o600 });
for (const key of [publisherKey, translatorKey]) await fundWithFriendbot(key.publicKey());
const publisher = keySigner(publisherKey);
const translator = keySigner(translatorKey);

const flyers = [];
for (const [label, story] of [['Garden Chat', garden], ['Making Workshop', STORY]] as const) {
  const route = await runStory(publisher, translator, console.log, fetch, story);
  flyers.unshift({ label, notice: story.notice, language: story.language, flyer: route.flyer!, expected: story === STORY ? 'source-changed' : 'current' });
}
const roomChange = await publishNotice(publisher, STORY.notice, STORY.revised);

const written = async (account: string, prefix: string) => (await lastChange(account, prefix))!.hash;
const sample = {
  publisher: publisher.publicKey,
  translator: translator.publicKey,
  flyers,
  transactions: {
    gardenNotice: await written(publisher.publicKey, 'll2:s:garden-chat:'),
    gardenTranslation: await written(translator.publicKey, 'll2:t:garden-chat:'),
    workshopTranslation: await written(translator.publicKey, 'll2:t:room-change:'),
    workshopMoved: roomChange,
  },
};
await writeFile(new URL('../sample.json', import.meta.url), JSON.stringify(sample, null, 2) + '\n');
console.log(sample);
