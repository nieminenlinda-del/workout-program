import { isEncryptedHealthSnapshot, parseHealthSnapshotJson, type EncryptedHealthSnapshot, type HealthSnapshotPlaintext } from './snapshotSchema';

export const HEALTH_SNAPSHOT_PATH = 'health/snapshot.enc.json';
export const HEALTH_PASSPHRASE_KEY = 'linda-lift-health-passphrase';

export class SnapshotDecryptError extends Error {
  readonly kind: 'format' | 'passphrase' | 'plaintext';
  constructor(kind: 'format' | 'passphrase' | 'plaintext', message: string) {
    super(message);
    this.kind = kind;
  }
}

function bytesFromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function utf8Bytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const out = new Uint8Array(encoded.byteLength);
  out.set(encoded);
  return out;
}

async function deriveKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', utf8Bytes(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
}

export async function decryptHealthSnapshot(
  envelope: unknown,
  passphrase: string,
): Promise<HealthSnapshotPlaintext> {
  if (!isEncryptedHealthSnapshot(envelope)) {
    throw new SnapshotDecryptError('format', 'This Health snapshot file is not in the expected encrypted format.');
  }
  const packed: EncryptedHealthSnapshot = envelope;
  try {
    const key = await deriveKey(passphrase, bytesFromBase64(packed.salt), packed.iter);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytesFromBase64(packed.iv) },
      key,
      bytesFromBase64(packed.ct),
    );
    const parsed = parseHealthSnapshotJson(new TextDecoder().decode(plain));
    if (!parsed) {
      throw new SnapshotDecryptError('plaintext', 'The snapshot decrypted, but the contents were not usable.');
    }
    return parsed;
  } catch (err) {
    if (err instanceof SnapshotDecryptError) throw err;
    throw new SnapshotDecryptError('passphrase', 'That passphrase did not unlock the Health snapshot.');
  }
}

export function readStoredPassphrase(): string | null {
  try {
    const value = localStorage.getItem(HEALTH_PASSPHRASE_KEY);
    return value && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export function storePassphrase(passphrase: string): void {
  localStorage.setItem(HEALTH_PASSPHRASE_KEY, passphrase);
}

export function forgetPassphrase(): void {
  localStorage.removeItem(HEALTH_PASSPHRASE_KEY);
}

export function snapshotUrl(base = import.meta.env.BASE_URL, now = Date.now()): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${HEALTH_SNAPSHOT_PATH}?t=${now}`;
}

export async function fetchEncryptedSnapshot(
  fetcher: typeof fetch = fetch,
  base = import.meta.env.BASE_URL,
): Promise<EncryptedHealthSnapshot | null> {
  const response = await fetcher(snapshotUrl(base), {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error('Could not refresh the Health snapshot.');
  }
  const json: unknown = await response.json();
  if (!isEncryptedHealthSnapshot(json)) {
    throw new SnapshotDecryptError('format', 'This Health snapshot file is not in the expected encrypted format.');
  }
  return json;
}
