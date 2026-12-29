/**
 * Optional LAN collaboration primitives (invite codes, AES-GCM framing,
 * presence records, and CRDT LWW merge helpers for offline-first rooms).
 */

export interface PeerPresence {
  peerId: string;
  displayName: string;
  color: string;
  cursor?: { x: number; y: number };
  selectedNodeId?: string;
  lastSeenAt: string;
}

export interface CollabInvite {
  roomId: string;
  hostAddress: string;
  port: number;
  keyBase64: string;
  code: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function createLanInvite(hostAddress = '127.0.0.1', port = 14820): CollabInvite {
  const roomBytes = new Uint8Array(6);
  const keyBytes = new Uint8Array(32);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(roomBytes);
    globalThis.crypto.getRandomValues(keyBytes);
  }
  const roomId = Array.from(roomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const keyBase64 = bytesToBase64(keyBytes);
  const payload = `${roomId}|${hostAddress}|${port}|${keyBase64}`;
  const code = `DL-${btoa(payload).replace(/=+$/g, '')}`;
  return { roomId, hostAddress, port, keyBase64, code };
}

export function parseLanInvite(code: string): CollabInvite | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith('DL-')) return null;
    const raw = atob(trimmed.slice(3));
    const [roomId, hostAddress, portStr, keyBase64] = raw.split('|');
    const port = Number(portStr);
    if (!roomId || !hostAddress || !Number.isFinite(port) || !keyBase64) return null;
    return { roomId, hostAddress, port, keyBase64, code: trimmed };
  } catch {
    return null;
  }
}

export async function encryptCollabPayload(keyBase64: string, plaintext: string): Promise<string> {
  const rawKey = base64ToBytes(keyBase64);
  const keyBuffer = rawKey.buffer.slice(
    rawKey.byteOffset,
    rawKey.byteOffset + rawKey.byteLength
  ) as ArrayBuffer;
  const key = await crypto.subtle.importKey('raw', keyBuffer, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(plaintext);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
  const combined = new Uint8Array(iv.length + cipher.length);
  combined.set(iv, 0);
  combined.set(cipher, iv.length);
  return bytesToBase64(combined);
}

export async function decryptCollabPayload(keyBase64: string, encoded: string): Promise<string> {
  const rawKey = base64ToBytes(keyBase64);
  const keyBuffer = rawKey.buffer.slice(
    rawKey.byteOffset,
    rawKey.byteOffset + rawKey.byteLength
  ) as ArrayBuffer;
  const key = await crypto.subtle.importKey('raw', keyBuffer, 'AES-GCM', false, ['decrypt']);
  const combined = base64ToBytes(encoded);
  const iv = combined.slice(0, 12);
  const cipher = combined.slice(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

export interface LwwRecord<T> {
  value: T;
  timestamp: number;
  peerId: string;
}

export function mergeLwwMap<T>(
  local: Record<string, LwwRecord<T>>,
  remote: Record<string, LwwRecord<T>>
): Record<string, LwwRecord<T>> {
  const merged: Record<string, LwwRecord<T>> = { ...local };
  for (const [key, r] of Object.entries(remote)) {
    const l = merged[key];
    if (
      !l ||
      r.timestamp > l.timestamp ||
      (r.timestamp === l.timestamp && r.peerId.localeCompare(l.peerId) > 0)
    ) {
      merged[key] = r;
    }
  }
  return merged;
}
