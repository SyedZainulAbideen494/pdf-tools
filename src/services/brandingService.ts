import { getApiPhpUrl } from './apiPhpUrl';
import defaultLogo from '../assets/PDFZAF.png';

export interface BrandingAssets {
  logo: boolean;
  favicon: boolean;
  pwa192: boolean;
  pwa512: boolean;
}

export interface BrandingConfig {
  appName: string;
  shortName: string;
  subtitle: string;
  footerTagline: string;
  footerCopyright: string;
  pdfProducer: string;
  themeColor: string;
  assets: BrandingAssets;
  updatedAt: string;
  /** ToolType id → enabled. Omitted or true = enabled. */
  enabledMenuTools?: Record<string, boolean>;
  /** Convert tab id → enabled. Omitted or true = enabled. */
  enabledConvertTabs?: Record<string, boolean>;
}

export const DEFAULT_BRANDING: BrandingConfig = {
  appName: 'PDFZaf - PDF Tools',
  shortName: 'PDFZaf',
  subtitle: 'PDF Tools',
  footerTagline: '100% Client-Side Privacy',
  footerCopyright: '© {{year}} PDFZaf - PDF Tools • Built for Privacy',
  pdfProducer: 'PDFZaf - PDF Tools',
  themeColor: '#4f46e5',
  assets: { logo: false, favicon: false, pwa192: false, pwa512: false },
  updatedAt: '',
};

const TOKEN_STORAGE_KEY = 'pdf-tools-branding-token';
const BRANDING_CACHE_KEY = 'pdf-tools-branding-config';

function isValidCachedBranding(value: unknown): value is Partial<BrandingConfig> {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.appName === 'string' && typeof record.shortName === 'string';
}

export function loadCachedBranding(): BrandingConfig | null {
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidCachedBranding(parsed)) {
      return null;
    }
    return { ...DEFAULT_BRANDING, ...parsed };
  } catch {
    return null;
  }
}

export function cacheBranding(config: BrandingConfig): void {
  try {
    localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(config));
  } catch {
    /* ignore quota / private mode */
  }
}

export function getInitialBranding(): BrandingConfig {
  return loadCachedBranding() ?? DEFAULT_BRANDING;
}

export function getBrandingAssetUrl(asset: keyof BrandingAssets, updatedAt: string): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : '1';
  return `${getApiPhpUrl('branding.php')}?asset=${asset}&v=${v}`;
}

export function getBrandingLogoUrl(branding: BrandingConfig): string {
  if (branding.assets.logo && branding.updatedAt) {
    return getBrandingAssetUrl('logo', branding.updatedAt);
  }
  return defaultLogo;
}

export function getBrandingFaviconUrl(branding: BrandingConfig): string | null {
  if (branding.assets.favicon && branding.updatedAt) {
    return getBrandingAssetUrl('favicon', branding.updatedAt);
  }
  return null;
}

export function formatFooterCopyright(template: string, year?: number): string {
  const y = year ?? new Date().getFullYear();
  return template.replace(/\{\{year\}\}/g, String(y));
}

export async function fetchBranding(): Promise<BrandingConfig> {
  try {
    const res = await fetch(getApiPhpUrl('branding.php'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return DEFAULT_BRANDING;
    }
    const data = await res.json();
    if (data?.branding && typeof data.branding === 'object') {
      return { ...DEFAULT_BRANDING, ...data.branding };
    }
    return DEFAULT_BRANDING;
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function getStoredBrandingToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredBrandingToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    /* ignore */
  }
}

export async function authenticateBranding(key: string): Promise<{ token: string; expiresIn: number }> {
  let res: Response;
  try {
    res = await fetch(getApiPhpUrl('branding.php'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'auth', key }),
    });
  } catch {
    throw new Error('network_error');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data?.error as string) || 'auth_failed';
    throw new Error(err);
  }
  if (!data?.token) {
    throw new Error('auth_failed');
  }
  setStoredBrandingToken(data.token);
  return { token: data.token, expiresIn: data.expiresIn ?? 3600 };
}

export async function saveBrandingFields(
  fields: Pick<
    BrandingConfig,
    | 'appName'
    | 'shortName'
    | 'subtitle'
    | 'footerTagline'
    | 'footerCopyright'
    | 'pdfProducer'
    | 'themeColor'
  > & {
    enabledMenuTools?: Record<string, boolean>;
    enabledConvertTabs?: Record<string, boolean>;
  },
  token?: string | null
): Promise<BrandingConfig> {
  const authToken = token ?? getStoredBrandingToken();
  if (!authToken) {
    throw new Error('unauthorized');
  }
  const res = await fetch(getApiPhpUrl('branding.php'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ action: 'save', fields, token: authToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data?.error as string) || 'save_failed');
  }
  return { ...DEFAULT_BRANDING, ...data.branding };
}

export async function resetBranding(token?: string | null): Promise<BrandingConfig> {
  const authToken = token ?? getStoredBrandingToken();
  if (!authToken) {
    throw new Error('unauthorized');
  }
  const res = await fetch(getApiPhpUrl('branding.php'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ action: 'reset', token: authToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data?.error as string) || 'reset_failed');
  }
  return { ...DEFAULT_BRANDING, ...data.branding };
}

export async function uploadBrandingAsset(
  asset: keyof BrandingAssets,
  file: File,
  token?: string | null
): Promise<BrandingConfig> {
  const authToken = token ?? getStoredBrandingToken();
  if (!authToken) {
    throw new Error('unauthorized');
  }
  const form = new FormData();
  form.append('asset', asset);
  form.append('file', file);
  form.append('token', authToken);
  const res = await fetch(getApiPhpUrl('branding.php'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
    },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data?.error as string) || 'upload_failed');
  }
  return { ...DEFAULT_BRANDING, ...data.branding };
}

export function applyBrandingToDocument(branding: BrandingConfig): void {
  const themeMeta = document.getElementById('meta-theme-color');
  if (themeMeta) {
    themeMeta.setAttribute('content', branding.themeColor);
  } else {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', branding.themeColor);
  }

  const faviconUrl = getBrandingFaviconUrl(branding);
  const logoUrl = branding.assets.logo ? getBrandingAssetUrl('logo', branding.updatedAt) : null;

  const updateLink = (rel: string, href: string, type?: string) => {
    let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
    if (type) {
      link.type = type;
    }
  };

  if (faviconUrl) {
    updateLink('shortcut icon', faviconUrl, 'image/x-icon');
    updateLink('icon', faviconUrl, 'image/x-icon');
  }

  if (logoUrl) {
    updateLink('apple-touch-icon', logoUrl);
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage) {
      ogImage.setAttribute('content', logoUrl);
    }
    const twitterImage = document.querySelector('meta[property="twitter:image"]');
    if (twitterImage) {
      twitterImage.setAttribute('content', logoUrl);
    }
  }

  const authorMeta = document.querySelector('meta[name="author"]');
  if (authorMeta) {
    authorMeta.setAttribute('content', branding.appName);
  }

  const manifestLink = document.getElementById('pwa-manifest-link') as HTMLLinkElement | null;
  if (manifestLink) {
    const base = manifestLink.getAttribute('href')?.split('?')[0] || './api/pwa_manifest.php';
    manifestLink.href = `${base}?v=${encodeURIComponent(branding.updatedAt || '1')}`;
  }
}

/** Module-level snapshot for pdfService (non-React callers). */
let brandingSnapshot: BrandingConfig = getInitialBranding();

export function getBrandingSnapshot(): BrandingConfig {
  return brandingSnapshot;
}

export function setBrandingSnapshot(config: BrandingConfig): void {
  brandingSnapshot = config;
  cacheBranding(config);
}

export function getDefaultPdfProducer(): string {
  return brandingSnapshot.pdfProducer || DEFAULT_BRANDING.pdfProducer;
}
