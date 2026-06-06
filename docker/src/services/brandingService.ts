import { getApiPhpUrl } from './apiPhpUrl';
import defaultLogo from '../assets/PDFZAF.png';

export interface BrandingAssets {
  logo: boolean;
  favicon: boolean;
  pwa192: boolean;
  pwa512: boolean;
}

export type AdPlacement = 'sidebar' | 'footer' | 'leftRail' | 'rightRail';
export type AdMode = 'none' | 'adsense' | 'custom';
export type CustomBannerRotation = 'random' | 'roundRobin';

export const AD_PLACEMENT_OPTIONS: ReadonlyArray<{
  value: AdPlacement;
  label: string;
  hint: string;
}> = [
  { value: 'sidebar', label: 'Sidebar', hint: 'Bottom of navigation panel' },
  { value: 'footer', label: 'Footer', hint: 'Horizontal strip below tool content' },
  { value: 'leftRail', label: 'Left rail', hint: 'Vertical slot left of tool content (2xl+ screens)' },
  { value: 'rightRail', label: 'Right rail', hint: 'Vertical slot right of tool content (2xl+ screens)' },
];

export interface BrandingSeo {
  siteDescription: string;
  keywords: string;
  robots: string;
  canonicalBase: string;
  googleSiteVerification: string;
  ogSiteName: string;
}

export interface BrandingAds {
  sidebarMode: AdMode;
  footerMode: AdMode;
  leftRailMode: AdMode;
  rightRailMode: AdMode;
  adsenseClient: string;
  adsenseSlotSidebar: string;
  adsenseSlotFooter: string;
  adsenseSlotLeftRail: string;
  adsenseSlotRightRail: string;
  customBannerRotation: CustomBannerRotation;
}

export type CustomAdScheduleStatus = 'active' | 'scheduled' | 'expired' | 'disabled';

export interface CustomAd {
  id: string;
  label: string;
  linkUrl: string;
  openInNewTab: boolean;
  enabled: boolean;
  activeFrom?: string;
  activeTo?: string;
  placements: AdPlacement[];
  filename: string;
  mime: string;
  fileSizeBytes?: number;
}

export const CUSTOM_BANNER_SPEC = {
  imageMaxBytes: 2 * 1024 * 1024,
  pdfMaxBytes: 5 * 1024 * 1024,
  sidebar: { label: 'Sidebar', maxWidthPx: 280, recommended: '280 × 280 px or 280 × 120 px' },
  footer: { label: 'Footer', maxWidthPx: 1024, recommended: '970 × 90 px or 1024 × 120 px' },
  leftRail: { label: 'Left rail', maxWidthPx: 160, recommended: '160 × 600 px or 120 × 600 px (skyscraper)' },
  rightRail: { label: 'Right rail', maxWidthPx: 160, recommended: '160 × 600 px or 120 × 600 px (skyscraper)' },
  imageMaxDimensionPx: 2048,
} as const;

const CUSTOM_AD_ACCEPTED_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
] as const;

export function formatBannerFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return mb < 10 ? `${mb.toFixed(1)} MB` : `${Math.round(mb)} MB`;
}

export function formatCustomBannerMimeShort(mime: string): string {
  if (mime === 'application/pdf') {
    return 'PDF';
  }
  const subtype = mime.split('/')[1] ?? mime;
  if (subtype === 'jpeg') {
    return 'JPG';
  }
  if (subtype === 'svg+xml') {
    return 'SVG';
  }
  return subtype.toUpperCase();
}

export function validateCustomBannerFile(file: File): string | null {
  if (!CUSTOM_AD_ACCEPTED_MIMES.includes(file.type as (typeof CUSTOM_AD_ACCEPTED_MIMES)[number])) {
    return 'Unsupported file type. Use PNG, JPG, WebP, GIF, SVG, or PDF.';
  }
  const isPdf = file.type === 'application/pdf';
  const maxBytes = isPdf ? CUSTOM_BANNER_SPEC.pdfMaxBytes : CUSTOM_BANNER_SPEC.imageMaxBytes;
  if (file.size > maxBytes) {
    const limitLabel = isPdf ? '5 MB' : '2 MB';
    return `${isPdf ? 'PDF' : 'Image'} must be ${limitLabel} or smaller (yours is ${formatBannerFileSize(file.size)}).`;
  }
  return null;
}

export function formatCustomBannerUploadError(
  data: Record<string, unknown>,
  fileSize?: number
): string {
  const err = typeof data.error === 'string' ? data.error : '';
  if (err === 'file_too_large') {
    const maxBytes = typeof data.maxBytes === 'number' ? data.maxBytes : undefined;
    const type = data.type === 'pdf' ? 'pdf' : 'image';
    const limitLabel = maxBytes
      ? formatBannerFileSize(maxBytes)
      : type === 'pdf'
        ? '5 MB'
        : '2 MB';
    const yours =
      fileSize !== undefined ? ` (yours is ${formatBannerFileSize(fileSize)})` : '';
    return `${type === 'pdf' ? 'PDF' : 'Image'} must be ${limitLabel} or smaller${yours}.`;
  }
  if (err === 'invalid_mime') {
    return 'Unsupported file type. Use PNG, JPG, WebP, GIF, SVG, or PDF.';
  }
  if (err === 'upload_failed') {
    return 'Upload failed.';
  }
  return err || 'Upload failed.';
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
  seo: BrandingSeo;
  ads: BrandingAds;
  customAds: CustomAd[];
}

export const DEFAULT_SEO: BrandingSeo = {
  siteDescription: '',
  keywords: '',
  robots: 'index, follow',
  canonicalBase: '',
  googleSiteVerification: '',
  ogSiteName: '',
};

export const DEFAULT_ADS: BrandingAds = {
  sidebarMode: 'none',
  footerMode: 'none',
  leftRailMode: 'none',
  rightRailMode: 'none',
  adsenseClient: '',
  adsenseSlotSidebar: '',
  adsenseSlotFooter: '',
  adsenseSlotLeftRail: '',
  adsenseSlotRightRail: '',
  customBannerRotation: 'random',
};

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
  seo: { ...DEFAULT_SEO },
  ads: { ...DEFAULT_ADS },
  customAds: [],
};

const TOKEN_STORAGE_KEY = 'pdf-tools-branding-token';
const BRANDING_CACHE_KEY = 'pdf-tools-branding-config';
const ADSENSE_SCRIPT_ID = 'pdf-tools-adsense-script';
const CUSTOM_AD_RR_PREFIX = 'pdf-tools-custom-ad-rr';

function isValidCachedBranding(value: unknown): value is Partial<BrandingConfig> {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.appName === 'string' && typeof record.shortName === 'string';
}

export function normalizeBranding(partial: Partial<BrandingConfig>): BrandingConfig {
  return {
    ...DEFAULT_BRANDING,
    ...partial,
    assets: { ...DEFAULT_BRANDING.assets, ...partial.assets },
    seo: { ...DEFAULT_SEO, ...(partial.seo ?? {}) },
    ads: { ...DEFAULT_ADS, ...(partial.ads ?? {}) },
    customAds: Array.isArray(partial.customAds) ? partial.customAds : [],
  };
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
    return normalizeBranding(parsed);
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

export function getCustomAdUrl(id: string, updatedAt: string): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : '1';
  return `${getApiPhpUrl('branding.php')}?custom_ad=${encodeURIComponent(id)}&v=${v}`;
}

export function getUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function sanitizeAdDate(value: string | undefined): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function isCustomAdDateRangeValid(activeFrom: string, activeTo: string): boolean {
  const from = sanitizeAdDate(activeFrom);
  const to = sanitizeAdDate(activeTo);
  if (!from || !to) {
    return true;
  }
  return from <= to;
}

export function getCustomAdScheduleStatus(ad: CustomAd, todayUtc = getUtcDateString()): CustomAdScheduleStatus {
  if (!ad.enabled) {
    return 'disabled';
  }
  const from = sanitizeAdDate(ad.activeFrom);
  const to = sanitizeAdDate(ad.activeTo);
  if (from && todayUtc < from) {
    return 'scheduled';
  }
  if (to && todayUtc > to) {
    return 'expired';
  }
  return 'active';
}

export function isCustomAdScheduleActive(ad: CustomAd, todayUtc = getUtcDateString()): boolean {
  return getCustomAdScheduleStatus(ad, todayUtc) === 'active';
}

export function getEligibleCustomAds(ads: CustomAd[], placement: AdPlacement): CustomAd[] {
  return ads.filter(
    (ad) =>
      ad.enabled &&
      isCustomAdScheduleActive(ad) &&
      Array.isArray(ad.placements) &&
      ad.placements.includes(placement)
  );
}

export function pickRandomCustomAd(ads: CustomAd[], placement: AdPlacement): CustomAd | null {
  const eligible = getEligibleCustomAds(ads, placement);
  if (eligible.length === 0) {
    return null;
  }
  return eligible[Math.floor(Math.random() * eligible.length)] ?? null;
}

export function pickRoundRobinCustomAd(
  ads: CustomAd[],
  placement: AdPlacement,
  brandingUpdatedAt: string
): CustomAd | null {
  const eligible = getEligibleCustomAds(ads, placement);
  if (eligible.length === 0) {
    return null;
  }
  const storageKey = `${CUSTOM_AD_RR_PREFIX}:${placement}:${brandingUpdatedAt || '1'}`;
  let index = 0;
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null && stored !== '') {
      const parsed = parseInt(stored, 10);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        index = parsed;
      }
    }
  } catch {
    /* ignore private mode / quota */
  }
  const ad = eligible[index % eligible.length] ?? null;
  try {
    localStorage.setItem(storageKey, String((index + 1) % eligible.length));
  } catch {
    /* ignore */
  }
  return ad;
}

export function pickCustomAd(
  ads: CustomAd[],
  placement: AdPlacement,
  rotation: CustomBannerRotation,
  brandingUpdatedAt: string
): CustomAd | null {
  if (rotation === 'roundRobin') {
    return pickRoundRobinCustomAd(ads, placement, brandingUpdatedAt);
  }
  return pickRandomCustomAd(ads, placement);
}

export function resolveAdSenseClient(branding: BrandingConfig): string {
  const fromBranding = branding.ads?.adsenseClient?.trim() ?? '';
  if (fromBranding.startsWith('ca-pub-')) {
    return fromBranding;
  }
  const fromEnv = import.meta.env?.VITE_GOOGLE_ADSENSE_CLIENT ?? '';
  return typeof fromEnv === 'string' && fromEnv.startsWith('ca-pub-') ? fromEnv : '';
}

const ADSENSE_SLOT_KEYS: Record<AdPlacement, keyof BrandingAds> = {
  sidebar: 'adsenseSlotSidebar',
  footer: 'adsenseSlotFooter',
  leftRail: 'adsenseSlotLeftRail',
  rightRail: 'adsenseSlotRightRail',
};

const ADSENSE_SLOT_ENV: Record<AdPlacement, string | undefined> = {
  sidebar: import.meta.env?.VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR,
  footer: import.meta.env?.VITE_GOOGLE_ADSENSE_SLOT_FOOTER,
  leftRail: import.meta.env?.VITE_GOOGLE_ADSENSE_SLOT_LEFT_RAIL,
  rightRail: import.meta.env?.VITE_GOOGLE_ADSENSE_SLOT_RIGHT_RAIL,
};

const AD_MODE_KEYS: Record<AdPlacement, keyof BrandingAds> = {
  sidebar: 'sidebarMode',
  footer: 'footerMode',
  leftRail: 'leftRailMode',
  rightRail: 'rightRailMode',
};

export function getAdModeForPlacement(branding: BrandingConfig, placement: AdPlacement): AdMode {
  const mode = branding.ads?.[AD_MODE_KEYS[placement]];
  return mode === 'adsense' || mode === 'custom' ? mode : 'none';
}

export function resolveAdSenseSlot(branding: BrandingConfig, placement: AdPlacement): string {
  const slotKey = ADSENSE_SLOT_KEYS[placement];
  const fromBranding = branding.ads?.[slotKey]?.trim() ?? '';
  if (fromBranding) {
    return fromBranding;
  }
  const envKey = ADSENSE_SLOT_ENV[placement];
  return typeof envKey === 'string' ? envKey : '';
}

export function loadAdSenseScript(clientId: string): void {
  if (!clientId.startsWith('ca-pub-')) {
    return;
  }
  if (document.getElementById(ADSENSE_SCRIPT_ID)) {
    return;
  }
  const script = document.createElement('script');
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  script.crossOrigin = 'anonymous';
  document.head.appendChild(script);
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
      return normalizeBranding(data.branding as Partial<BrandingConfig>);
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
    seo?: BrandingSeo;
    ads?: BrandingAds;
    customAds?: CustomAd[];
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
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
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
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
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
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
}

export async function uploadCustomAd(
  file: File,
  options: {
    label?: string;
    linkUrl?: string;
    openInNewTab?: boolean;
    placements?: AdPlacement[];
    activeFrom?: string;
    activeTo?: string;
  } = {},
  token?: string | null
): Promise<BrandingConfig> {
  const authToken = token ?? getStoredBrandingToken();
  if (!authToken) {
    throw new Error('unauthorized');
  }
  const form = new FormData();
  form.append('action', 'upload_custom_ad');
  form.append('file', file);
  form.append('token', authToken);
  if (options.label) {
    form.append('label', options.label);
  }
  if (options.linkUrl) {
    form.append('linkUrl', options.linkUrl);
  }
  if (options.openInNewTab === false) {
    form.append('openInNewTab', '0');
  }
  if (options.placements?.length) {
    form.append('placements', options.placements.join(','));
  }
  if (options.activeFrom) {
    form.append('activeFrom', options.activeFrom);
  }
  if (options.activeTo) {
    form.append('activeTo', options.activeTo);
  }
  const res = await fetch(getApiPhpUrl('branding.php'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${authToken}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatCustomBannerUploadError(
        typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {},
        file.size
      )
    );
  }
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
}

export async function updateCustomAd(
  ad: Pick<CustomAd, 'id'> & Partial<Omit<CustomAd, 'id' | 'filename' | 'mime'>>,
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
    body: JSON.stringify({ action: 'update_custom_ad', ad, token: authToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data?.error as string) || 'update_failed');
  }
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
}

export async function removeCustomAd(id: string, token?: string | null): Promise<BrandingConfig> {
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
    body: JSON.stringify({ action: 'remove_custom_ad', id, token: authToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data?.error as string) || 'remove_failed');
  }
  return normalizeBranding(data.branding as Partial<BrandingConfig>);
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

  const seo = branding.seo ?? DEFAULT_SEO;

  const setMetaByName = (name: string, content: string, id?: string) => {
    let el = id ? document.getElementById(id) : document.querySelector(`meta[name="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      if (id) {
        el.id = id;
      }
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const setMetaByProperty = (property: string, content: string) => {
    let el = document.querySelector(`meta[property="${property}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('property', property);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  if (seo.siteDescription) {
    setMetaByName('description', seo.siteDescription, 'meta-description');
  }
  if (seo.keywords) {
    setMetaByName('keywords', seo.keywords);
  }
  if (seo.robots) {
    setMetaByName('robots', seo.robots);
  }
  if (seo.ogSiteName) {
    setMetaByProperty('og:site_name', seo.ogSiteName);
  }

  const verificationId = 'meta-google-site-verification';
  let verifyMeta = document.getElementById(verificationId);
  if (seo.googleSiteVerification) {
    if (!verifyMeta) {
      verifyMeta = document.createElement('meta');
      verifyMeta.id = verificationId;
      verifyMeta.setAttribute('name', 'google-site-verification');
      document.head.appendChild(verifyMeta);
    }
    verifyMeta.setAttribute('content', seo.googleSiteVerification);
  } else if (verifyMeta) {
    verifyMeta.remove();
  }

  if (seo.canonicalBase) {
    const canonical = document.getElementById('canonical-url');
    if (canonical) {
      const base = seo.canonicalBase.replace(/\/$/, '');
      const path = window.location.pathname + window.location.hash;
      canonical.setAttribute('href', base + path);
    }
  }

  const jsonLdScript = document.querySelector('script[type="application/ld+json"]');
  if (jsonLdScript) {
    try {
      const jsonLd = JSON.parse(jsonLdScript.innerHTML) as Record<string, unknown>;
      jsonLd.name = branding.appName;
      if (seo.siteDescription) {
        jsonLd.description = seo.siteDescription;
      }
      jsonLdScript.innerHTML = JSON.stringify(jsonLd, null, 2);
    } catch {
      /* ignore invalid JSON-LD */
    }
  }

  const clientId = resolveAdSenseClient(branding);
  if (clientId) {
    loadAdSenseScript(clientId);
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
