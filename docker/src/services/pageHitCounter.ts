/**
 * Client for PHP-backed per-page lifetime counters (see api/page_hits.php).
 */
import { getApiPhpUrl } from './apiPhpUrl';

const SAMPLE_BYTES = 512 * 1024;

export function getPageHitsApiUrl(): string {
  return getApiPhpUrl('page_hits.php');
}

export async function computeDocumentFingerprint(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  fileSize: number,
  numPages: number
): Promise<string> {
  const sliceLen = Math.min(arrayBuffer.byteLength, SAMPLE_BYTES);
  const slice = arrayBuffer.slice(0, sliceLen);
  const meta = new TextEncoder().encode(`${fileName}\0${fileSize}\0${numPages}`);
  const payload = new Uint8Array(slice.byteLength + meta.length);
  payload.set(new Uint8Array(slice), 0);
  payload.set(meta, slice.byteLength);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(payload));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload[i]!;
    h = Math.imul(h, 16777619);
  }
  let x = h >>> 0;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    x = Math.imul(x ^ (x >>> 15), x | 1) >>> 0;
    bytes[i] = x & 0xff;
  }
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatHitCountDisplay(raw: string | number): string {
  const s = typeof raw === 'number' ? String(Math.max(0, Math.floor(raw))) : String(raw).replace(/[^\d-]/g, '') || '0';
  try {
    return BigInt(s).toLocaleString();
  } catch {
    const n = Number(s);
    if (!Number.isFinite(n)) return '0';
    if (n >= Number.MAX_SAFE_INTEGER) return s;
    return Math.max(0, Math.floor(n)).toLocaleString();
  }
}

function buildZeroCounts(numPages: number): Record<number, string> {
  const out: Record<number, string> = {};
  for (let i = 1; i <= numPages; i++) {
    out[i] = formatHitCountDisplay(0);
  }
  return out;
}

export async function fetchPageHitCounts(doc: string, numPages: number): Promise<Record<number, string>> {
  const zeros = buildZeroCounts(numPages);
  const url = `${getPageHitsApiUrl()}?action=get&doc=${encodeURIComponent(doc)}&n=${numPages}`;
  let res: Response;
  try {
    res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  } catch {
    return zeros;
  }
  if (!res.ok) return zeros;
  let data: { counts?: Record<string, string> };
  try {
    data = await res.json();
  } catch {
    return zeros;
  }
  const counts = data.counts ?? {};
  const out: Record<number, string> = {};
  for (let i = 1; i <= numPages; i++) {
    const v = counts[String(i)] ?? '0';
    out[i] = formatHitCountDisplay(v);
  }
  return out;
}

export async function incrementPageHit(doc: string, page: number): Promise<string> {
  const res = await fetch(getPageHitsApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ doc, page }),
  });
  if (!res.ok) throw new Error('page_hit_failed');
  const data = (await res.json()) as { ok?: boolean; count?: string };
  if (!data.ok || data.count === undefined) throw new Error('page_hit_bad_response');
  return String(data.count);
}
