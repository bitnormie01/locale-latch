/** The built page in a real browser, against the in-memory ledger. No network. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import jsQR from 'jsqr';
import { staticServer } from '../../scripts/serve.ts';
import { fakeLedger } from '../fake-ledger.ts';

async function open() {
  const server = staticServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
  const ledger = fakeLedger();
  const context = await browser.newContext();
  await context.route(/stellar\.org/, (route) => {
    const request = route.request();
    const { status, json } = ledger.handle(request.url(), request.postData() ?? undefined);
    return route.fulfill({
      status,
      json,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'Latest-Ledger',
        'Latest-Ledger': String(ledger.latest()),
      },
    });
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const origin = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/';
  const close = async () => {
    await browser.close();
    server.closeAllConnections();
    server.close();
  };
  return { page, origin, errors, close };
}

/** Decode the QR image the way a phone camera would. */
const scan = async (page: import('playwright').Page) => {
  const image = await page.locator('.flyer img').evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(img, 0, 0);
    return { data: [...context.getImageData(0, 0, canvas.width, canvas.height).data], size: canvas.width };
  });
  return jsQR(Uint8ClampedArray.from(image.data), image.size, image.size)?.data;
};

test('publisher, translator, printed flyer, reader, then a change', { timeout: 90_000 }, async () => {
  const { page, origin, errors, close } = await open();
  try {
    await page.goto(origin + '#/publish');
    await page.getByRole('button', { name: 'Use a practice key' }).click();
    await page.getByText('Practice key ready.').waitFor();
    await page.getByLabel('Short name').fill('picnic');
    await page.getByLabel('Notice text').fill('The picnic is on Sunday.');
    await page.getByRole('button', { name: 'Sign and publish' }).click();
    await page.getByRole('link', { name: /#\/translate/ }).click();

    await page.getByText('The picnic is on Sunday.').waitFor();
    await page.getByRole('button', { name: 'Use a practice key' }).click();
    await page.getByText('Practice key ready.').waitFor();
    await page.getByLabel('Your translation').fill('El picnic es el domingo.');
    await page.getByRole('button', { name: 'Sign and publish translation' }).click();

    await page.getByRole('heading', { name: 'Flyer ready to print' }).waitFor();
    await page.locator('.flyer').getByText('El picnic es el domingo.').waitFor();
    const address = await scan(page);
    assert.match(address!, /#\/check\?p=G.+&t=G.+&n=picnic&l=es&f=[a-f0-9]{16}$/);

    await page.goto(address!);
    await page.getByRole('heading', { name: 'Current', exact: true }).waitFor();
    await page.getByLabel('New wording').fill('The picnic moved to Monday.');
    await page.getByRole('button', { name: 'Change the notice on Testnet' }).click();
    await page.getByRole('heading', { name: 'Out of date' }).waitFor();
    await page.getByText('The picnic moved to Monday.', { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('the one-click story ends on a current flyer', { timeout: 60_000 }, async () => {
  const { page, origin, errors, close } = await open();
  try {
    await page.goto(origin);
    await page.getByRole('button', { name: 'Run the sample story' }).click();
    await page.getByRole('heading', { name: 'Current', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Change the notice on Testnet' }).click();
    await page.getByRole('heading', { name: 'Out of date' }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('a broken link says so', async () => {
  const { page, origin, close } = await open();
  try {
    await page.goto(origin + '#/check?p=nonsense');
    await page.getByRole('heading', { name: 'This link is incomplete' }).waitFor();
  } finally {
    await close();
  }
});
