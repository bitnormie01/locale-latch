/** The fictional library notices used by the one-click sample and by `npm run sample`. */
import { publishNotice, publishTranslation, type Signer } from './ledger.ts';
import { fingerprint, sha256, textBytes } from './records.ts';
import type { Route } from './links.ts';
import type { Fetcher } from './horizon.ts';

export const STORY = {
  notice: 'room-change',
  language: 'es',
  source: 'Making workshop, Saturday 10:00, is in Room 2.',
  revised: 'Making workshop, Saturday 10:00, has moved to Room 4.',
  translation: 'El taller de creación del sábado a las 10:00 es en la sala 2.',
};

/** Publisher writes the notice, translator translates it; returns the flyer's scan address. */
export async function runStory(
  publisher: Signer,
  translator: Signer,
  progress: (text: string) => void = () => {},
  fetcher: Fetcher = fetch,
  story: { notice: string; language: string; source: string; translation: string } = STORY,
): Promise<Route> {
  progress('The publisher is signing the notice…');
  await publishNotice(publisher, story.notice, story.source, fetcher);
  progress('The translator is signing the translation…');
  const from = { publisher: publisher.publicKey, notice: story.notice, language: story.language, source: story.source };
  await publishTranslation(translator, from, story.translation, fetcher);
  return {
    page: 'check',
    publisher: publisher.publicKey,
    translator: translator.publicKey,
    notice: story.notice,
    language: story.language,
    flyer: await fingerprint(await sha256(textBytes(story.source)), textBytes(story.translation)),
  };
}
