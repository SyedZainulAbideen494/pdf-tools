/**
 * Sidebar / tool menu lifetime open counts (api/menu_hits.php).
 */
import { ToolType } from '../types';
import { getApiPhpUrl } from './apiPhpUrl';

export function getMenuHitsApiUrl(): string {
  return getApiPhpUrl('menu_hits.php');
}

export function formatMenuHitDisplay(raw: string | number): string {
  const s =
    typeof raw === 'number' ? String(Math.max(0, Math.floor(raw))) : String(raw).replace(/[^\d-]/g, '') || '0';
  try {
    return BigInt(s).toLocaleString();
  } catch {
    const n = Number(s);
    if (!Number.isFinite(n)) return '0';
    if (n >= Number.MAX_SAFE_INTEGER) return s;
    return Math.max(0, Math.floor(n)).toLocaleString();
  }
}

function allToolKeys(): string[] {
  return Object.values(ToolType) as string[];
}

function zeroMap(): Record<string, string> {
  const m: Record<string, string> = {};
  for (const k of allToolKeys()) {
    m[k] = formatMenuHitDisplay(0);
  }
  return m;
}

export async function fetchMenuHitCounts(): Promise<Record<string, string>> {
  const base = zeroMap();
  const url = `${getMenuHitsApiUrl()}?action=get`;
  try {
    const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return base;
    let data: { hits?: Record<string, string> };
    try {
      data = await res.json();
    } catch {
      return base;
    }
    const rawHits = data.hits;
    const hits =
      rawHits && typeof rawHits === 'object' && !Array.isArray(rawHits)
        ? (rawHits as Record<string, string>)
        : {};
    const out = { ...base };
    for (const [k, v] of Object.entries(hits)) {
      if (k in out) {
        out[k] = formatMenuHitDisplay(v);
      }
    }
    return out;
  } catch {
    return base;
  }
}

export async function incrementMenuHit(tool: ToolType): Promise<string> {
  const res = await fetch(getMenuHitsApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ tool }),
  });
  if (!res.ok) throw new Error('menu_hit_failed');
  const data = (await res.json()) as { ok?: boolean; count?: string };
  if (!data.ok || data.count === undefined) throw new Error('menu_hit_bad_response');
  return String(data.count);
}
