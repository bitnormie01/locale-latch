import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Keypair, StrKey } from '@stellar/stellar-sdk';
import type { Deployment } from './types.ts';

export const projectRoot = fileURLToPath(new URL('..', import.meta.url));

export type Role = 'publisher' | 'translator';

/** `testnet.json` is the published sample; `.local/` holds your own, and is git-ignored. */
const samplePath = (root: string) => join(root, 'testnet.json');
const localPath = (root: string) => join(root, '.local', 'deployment.json');
const secretPath = (root: string, role: Role) => join(root, '.local', role + '.secret');

export function parseDeployment(input: unknown): Deployment {
  const value = input as Partial<Deployment> | null;
  const keys = [value?.publisher, value?.translator];
  const tx = value?.transactions;
  const hash = (h: unknown) => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h);
  if (
    !keys.every((key) => typeof key === 'string' && StrKey.isValidEd25519PublicKey(key)) ||
    keys[0] === keys[1] ||
    !tx ||
    !hash(tx.publisher) ||
    !hash(tx.translator) ||
    !(tx.roomChange === null || hash(tx.roomChange))
  ) {
    throw new Error('Invalid deployment file');
  }
  return value as Deployment;
}

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** Your own deployment if `npm run setup` has been run, otherwise the published sample. */
export async function loadDeployment(
  options: { sample?: boolean; root?: string } = {},
): Promise<{ deployment: Deployment; sample: boolean }> {
  const root = options.root ?? projectRoot;
  const own = options.sample ? null : await readIfPresent(localPath(root));
  const text = own ?? (await readFile(samplePath(root), 'utf8'));
  return { deployment: parseDeployment(JSON.parse(text)), sample: own === null };
}

export async function saveDeployment(deployment: Deployment, root = projectRoot): Promise<void> {
  await mkdir(join(root, '.local'), { recursive: true, mode: 0o700 });
  await writeFile(localPath(root), JSON.stringify(parseDeployment(deployment), null, 2) + '\n');
}

export async function saveSecret(role: Role, keypair: Keypair, root = projectRoot): Promise<void> {
  await mkdir(join(root, '.local'), { recursive: true, mode: 0o700 });
  await writeFile(secretPath(root, role), keypair.secret() + '\n', { mode: 0o600 });
}

/** Load one role's Testnet key and require it to match the pinned public key. */
export async function loadSigner(role: Role, publicKey: string, root = projectRoot): Promise<Keypair> {
  const secret = (await readIfPresent(secretPath(root, role)))?.trim();
  if (!secret || !StrKey.isValidEd25519SecretSeed(secret)) {
    throw new Error('No ' + role + ' key in .local/. Run `npm run setup` first.');
  }
  const keypair = Keypair.fromSecret(secret);
  if (keypair.publicKey() !== publicKey) throw new Error('The ' + role + ' key does not match the deployment');
  return keypair;
}
