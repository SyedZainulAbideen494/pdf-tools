import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Save, RotateCcw, Upload, Palette, Image, Shield, LayoutList, ArrowRightLeft, Search, Megaphone, Trash2 } from 'lucide-react';
import { useBranding } from '../../contexts/BrandingContext';
import {
  authenticateBranding,
  getBrandingAssetUrl,
  getCustomAdUrl,
  getStoredBrandingToken,
  resetBranding,
  saveBrandingFields,
  setStoredBrandingToken,
  uploadBrandingAsset,
  uploadCustomAd,
  updateCustomAd,
  removeCustomAd,
  formatFooterCopyright,
  AD_PLACEMENT_OPTIONS,
  CUSTOM_BANNER_SPEC,
  formatBannerFileSize,
  formatCustomBannerMimeShort,
  validateCustomBannerFile,
  getCustomAdScheduleStatus,
  isCustomAdDateRangeValid,
  isCustomAdScheduleActive,
  CustomAdScheduleStatus,
  BrandingConfig,
  AdMode,
  AdPlacement,
  CustomAd,
  DEFAULT_SEO,
  DEFAULT_ADS,
  CustomBannerRotation,
} from '../../services/brandingService';
import {
  buildConvertTabsState,
  buildMenuToolsState,
  CONVERT_TAB_DEFINITIONS,
  MENU_TOOL_GROUPS,
} from '../../config/menuVisibility';
import {
  BRANDING_ASSET_KEYS,
  BRANDING_ASSET_LABELS,
  formatBrandingAssetTarget,
  processBrandingAssetFile,
  processBrandingAssetsFromMasterFile,
  type BrandingAssetKey,
} from '../../services/brandingAssetProcess';

interface BrandingToolProps {
  onSelectTool?: (tool: import('../../types').ToolType) => void;
}

type SettingsTab = 'appearance' | 'menu' | 'seo' | 'advertising';
const BRANDING_SETTINGS_TAB_KEY = 'pdf-tools-branding-settings-tab';
const BRANDING_AUTO_CONVERT_KEY = 'pdf-tools-branding-auto-convert-assets';
const AD_MODE_OPTIONS: { value: AdMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'adsense', label: 'Google AdSense' },
  { value: 'custom', label: 'Custom banners' },
];
const BANNER_ROTATION_OPTIONS: { value: CustomBannerRotation; label: string; hint: string }[] = [
  { value: 'random', label: 'Random', hint: 'Different banner on each tool/page visit' },
  { value: 'roundRobin', label: 'Round-robin', hint: 'Cycles through enabled banners in upload order' },
];
const SCHEDULE_STATUS_STYLES: Record<CustomAdScheduleStatus, string> = {
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  scheduled: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  expired: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  disabled: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
};
const SCHEDULE_STATUS_LABELS: Record<CustomAdScheduleStatus, string> = {
  active: 'Active',
  scheduled: 'Scheduled',
  expired: 'Expired',
  disabled: 'Disabled',
};
const ROBOTS_OPTIONS = [
  'index, follow',
  'noindex, follow',
  'index, nofollow',
  'noindex, nofollow',
  'noindex, nofollow, noarchive',
];

function getStoredSettingsTab(): SettingsTab {
  try {
    const stored = localStorage.getItem(BRANDING_SETTINGS_TAB_KEY);
    if (stored === 'appearance' || stored === 'menu' || stored === 'seo' || stored === 'advertising') {
      return stored;
    }
  } catch {
    /* ignore */
  }
  return 'appearance';
}

function getStoredAutoConvertAssets(): boolean {
  try {
    const stored = localStorage.getItem(BRANDING_AUTO_CONVERT_KEY);
    if (stored === '0' || stored === 'false') {
      return false;
    }
    if (stored === '1' || stored === 'true') {
      return true;
    }
  } catch {
    /* ignore */
  }
  return true;
}

function handleAuthError(err: unknown, setError: (msg: string) => void, setAuthenticated: (v: boolean) => void): boolean {
  const code = err instanceof Error ? err.message : 'save_failed';
  if (code === 'unauthorized') {
    setError('Session expired. Click Lock menu and sign in again.');
    setAuthenticated(false);
    setStoredBrandingToken(null);
    return true;
  }
  return false;
}

export const BrandingTool: React.FC<BrandingToolProps> = () => {
  const { branding, logoUrl, setBranding, refreshBranding } = useBranding();
  const [authenticated, setAuthenticated] = useState(() => !!getStoredBrandingToken());
  const [adminKey, setAdminKey] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    appName: branding.appName,
    shortName: branding.shortName,
    subtitle: branding.subtitle,
    footerTagline: branding.footerTagline,
    footerCopyright: branding.footerCopyright,
    pdfProducer: branding.pdfProducer,
    themeColor: branding.themeColor,
  });

  const [settingsTab, setSettingsTabInternal] = useState<SettingsTab>(getStoredSettingsTab);
  const setSettingsTab = (tab: SettingsTab) => {
    setSettingsTabInternal(tab);
    try {
      localStorage.setItem(BRANDING_SETTINGS_TAB_KEY, tab);
    } catch {
      /* ignore */
    }
  };
  const [menuTools, setMenuTools] = useState<Record<string, boolean>>(() => buildMenuToolsState(branding));
  const [convertTabs, setConvertTabs] = useState<Record<string, boolean>>(() => buildConvertTabsState(branding));
  const [menuSaveLoading, setMenuSaveLoading] = useState(false);
  const [seoForm, setSeoForm] = useState({ ...DEFAULT_SEO, ...branding.seo });
  const [adsForm, setAdsForm] = useState({ ...DEFAULT_ADS, ...branding.ads });
  const [seoSaveLoading, setSeoSaveLoading] = useState(false);
  const [adsSaveLoading, setAdsSaveLoading] = useState(false);
  const [adUploadLoading, setAdUploadLoading] = useState(false);
  const [newAdLabel, setNewAdLabel] = useState('');
  const [newAdLink, setNewAdLink] = useState('');
  const [newAdActiveFrom, setNewAdActiveFrom] = useState('');
  const [newAdActiveTo, setNewAdActiveTo] = useState('');
  const [newAdPlacements, setNewAdPlacements] = useState<AdPlacement[]>(['sidebar', 'footer']);
  const [autoConvertAssets, setAutoConvertAssets] = useState(getStoredAutoConvertAssets);
  const [assetUploadLoading, setAssetUploadLoading] = useState<BrandingAssetKey | null>(null);
  const [masterUploadLoading, setMasterUploadLoading] = useState(false);

  useEffect(() => {
    setForm({
      appName: branding.appName,
      shortName: branding.shortName,
      subtitle: branding.subtitle,
      footerTagline: branding.footerTagline,
      footerCopyright: branding.footerCopyright,
      pdfProducer: branding.pdfProducer,
      themeColor: branding.themeColor,
    });
    setMenuTools(buildMenuToolsState(branding));
    setConvertTabs(buildConvertTabsState(branding));
    setSeoForm({ ...DEFAULT_SEO, ...branding.seo });
    setAdsForm({ ...DEFAULT_ADS, ...branding.ads });
  }, [branding]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await authenticateBranding(adminKey);
      setAuthenticated(true);
      setAdminKey('');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'auth_failed';
      if (code === 'rate_limited') {
        setAuthError('Too many attempts. Please wait a minute and try again.');
      } else if (code === 'admin_key_not_configured') {
        setAuthError('Branding admin key is not configured on the server.');
      } else if (code === 'network_error') {
        setAuthError(
          'Cannot reach the PHP API. Start XAMPP Apache, then use http://localhost:3000 (npm run dev) or http://localhost/pdf-tools/ (XAMPP). Restart npm run dev after starting Apache.'
        );
      } else if (code === 'invalid_key') {
        setAuthError('Invalid admin key.');
      } else {
        setAuthError(`Authentication failed (${code}). Check XAMPP Apache and your .env key.`);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setStoredBrandingToken(null);
    setAuthenticated(false);
  };

  const handleSaveMenu = async () => {
    setMenuSaveLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await saveBrandingFields({
        ...form,
        enabledMenuTools: menuTools,
        enabledConvertTabs: convertTabs,
      });
      setBranding(updated);
      setMessage('Menu visibility saved successfully.');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'save_failed';
      if (code === 'unauthorized') {
        setError('Session expired. Click Lock menu and sign in again.');
        setAuthenticated(false);
        setStoredBrandingToken(null);
      } else {
        setError(code === 'save_failed' ? 'Save failed.' : code);
      }
    } finally {
      setMenuSaveLoading(false);
    }
  };

  const toggleAllMenuTools = (enabled: boolean) => {
    setMenuTools((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        next[key] = enabled;
      }
      return next;
    });
  };

  const toggleAllConvertTabs = (enabled: boolean) => {
    setConvertTabs((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        next[key] = enabled;
      }
      return next;
    });
  };

  const handleSave = async () => {
    setSaveLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await saveBrandingFields(form);
      setBranding(updated);
      setMessage('Branding saved successfully.');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'save_failed';
      if (code === 'unauthorized') {
        setError('Session expired. Click Lock menu and sign in again.');
        setAuthenticated(false);
        setStoredBrandingToken(null);
      } else {
        setError(code === 'save_failed' ? 'Save failed.' : code);
      }
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSaveSeo = async () => {
    setSeoSaveLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await saveBrandingFields({ ...form, seo: seoForm });
      setBranding(updated);
      setMessage('SEO settings saved successfully.');
    } catch (err) {
      if (!handleAuthError(err, setError, setAuthenticated)) {
        setError(err instanceof Error ? err.message : 'Save failed.');
      }
    } finally {
      setSeoSaveLoading(false);
    }
  };

  const handleSaveAds = async () => {
    setAdsSaveLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await saveBrandingFields({ ...form, ads: adsForm });
      setBranding(updated);
      setMessage('Advertising settings saved successfully.');
    } catch (err) {
      if (!handleAuthError(err, setError, setAuthenticated)) {
        setError(err instanceof Error ? err.message : 'Save failed.');
      }
    } finally {
      setAdsSaveLoading(false);
    }
  };

  const handleUploadCustomAd = async (file: File) => {
    const validationError = validateCustomBannerFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!isCustomAdDateRangeValid(newAdActiveFrom, newAdActiveTo)) {
      setError('Active from date must be on or before active to date.');
      return;
    }
    const prevSidebarMode = adsForm.sidebarMode;
    const prevFooterMode = adsForm.footerMode;
    const prevLeftRailMode = adsForm.leftRailMode;
    const prevRightRailMode = adsForm.rightRailMode;
    setAdUploadLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await uploadCustomAd(file, {
        label: newAdLabel || 'Banner',
        linkUrl: newAdLink,
        placements: newAdPlacements,
        activeFrom: newAdActiveFrom || undefined,
        activeTo: newAdActiveTo || undefined,
      });
      setBranding(updated);
      setAdsForm({ ...DEFAULT_ADS, ...updated.ads });
      setNewAdLabel('');
      setNewAdLink('');
      setNewAdActiveFrom('');
      setNewAdActiveTo('');
      const autoEnabled =
        (updated.ads.sidebarMode === 'custom' && prevSidebarMode === 'none') ||
        (updated.ads.footerMode === 'custom' && prevFooterMode === 'none') ||
        (updated.ads.leftRailMode === 'custom' && prevLeftRailMode === 'none') ||
        (updated.ads.rightRailMode === 'custom' && prevRightRailMode === 'none');
      setMessage(
        autoEnabled
          ? 'Custom banner uploaded. Matching display modes were set to Custom banners automatically.'
          : 'Custom banner uploaded successfully.'
      );
    } catch (err) {
      if (!handleAuthError(err, setError, setAuthenticated)) {
        setError(err instanceof Error ? err.message : 'Upload failed.');
      }
    } finally {
      setAdUploadLoading(false);
    }
  };

  const handleUpdateCustomAd = async (ad: CustomAd) => {
    if (!isCustomAdDateRangeValid(ad.activeFrom ?? '', ad.activeTo ?? '')) {
      setError('Active from date must be on or before active to date.');
      return;
    }
    setError('');
    setMessage('');
    try {
      const updated = await updateCustomAd(ad);
      setBranding(updated);
      setMessage('Banner updated.');
    } catch (err) {
      if (!handleAuthError(err, setError, setAuthenticated)) {
        setError(err instanceof Error ? err.message : 'Update failed.');
      }
    }
  };

  const handleRemoveCustomAd = async (id: string) => {
    if (!window.confirm('Remove this banner?')) {
      return;
    }
    setError('');
    setMessage('');
    try {
      const updated = await removeCustomAd(id);
      setBranding(updated);
      setMessage('Banner removed.');
    } catch (err) {
      if (!handleAuthError(err, setError, setAuthenticated)) {
        setError(err instanceof Error ? err.message : 'Remove failed.');
      }
    }
  };

  const toggleNewAdPlacement = (placement: AdPlacement) => {
    setNewAdPlacements((prev) =>
      prev.includes(placement) ? prev.filter((p) => p !== placement) : [...prev, placement]
    );
  };

  const handleReset = async () => {
    if (!window.confirm('Reset all branding to defaults? This removes custom uploads.')) {
      return;
    }
    setSaveLoading(true);
    setError('');
    setMessage('');
    try {
      const updated = await resetBranding();
      setBranding(updated);
      setMessage('Branding reset to defaults.');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'reset_failed';
      if (code === 'unauthorized') {
        setError('Session expired. Click Lock menu and sign in again.');
        setAuthenticated(false);
        setStoredBrandingToken(null);
      } else {
        setError(code === 'reset_failed' ? 'Reset failed.' : code);
      }
    } finally {
      setSaveLoading(false);
    }
  };

  const handleUpload = useCallback(
    async (asset: BrandingAssetKey, file: File) => {
      setError('');
      setMessage('');
      setAssetUploadLoading(asset);
      const label = BRANDING_ASSET_LABELS[asset];
      try {
        const fileToUpload = autoConvertAssets ? await processBrandingAssetFile(asset, file) : file;
        const updated = await uploadBrandingAsset(asset, fileToUpload);
        setBranding(updated);
        setMessage(
          autoConvertAssets
            ? `${label} uploaded and converted to ${formatBrandingAssetTarget(asset)}.`
            : `${label} uploaded successfully.`
        );
      } catch (err) {
        const code = err instanceof Error ? err.message : 'upload_failed';
        if (code === 'unauthorized') {
          setError('Session expired. Click Lock menu and sign in again.');
          setAuthenticated(false);
          setStoredBrandingToken(null);
        } else {
          setError(code === 'upload_failed' ? 'Upload failed.' : code);
        }
      } finally {
        setAssetUploadLoading(null);
      }
    },
    [autoConvertAssets, setBranding]
  );

  const handleMasterUpload = useCallback(
    async (file: File) => {
      setError('');
      setMessage('');
      setMasterUploadLoading(true);
      try {
        const files = await processBrandingAssetsFromMasterFile(file);
        for (const asset of BRANDING_ASSET_KEYS) {
          setAssetUploadLoading(asset);
          const updated = await uploadBrandingAsset(asset, files[asset]);
          setBranding(updated);
        }
        setMessage(
          'All assets generated from your image. You can still replace any asset individually below.'
        );
      } catch (err) {
        const code = err instanceof Error ? err.message : 'upload_failed';
        if (code === 'unauthorized') {
          setError('Session expired. Click Lock menu and sign in again.');
          setAuthenticated(false);
          setStoredBrandingToken(null);
        } else {
          setError(code === 'upload_failed' ? 'Upload failed.' : code);
        }
      } finally {
        setMasterUploadLoading(false);
        setAssetUploadLoading(null);
      }
    },
    [setBranding]
  );

  if (!authenticated) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 min-h-0 overflow-y-auto">
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400">
              <Lock size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Branding Admin</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Enter your admin key to continue</p>
            </div>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label htmlFor="admin-key" className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Admin Key
              </label>
              <input
                id="admin-key"
                type="password"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Enter branding admin key"
                autoComplete="off"
                required
              />
            </div>
            {authError && (
              <p className="text-sm text-rose-600 dark:text-rose-400 font-medium">{authError}</p>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors disabled:opacity-50"
            >
              {authLoading ? 'Unlocking…' : 'Unlock Branding Menu'}
            </button>
          </form>
          <p className="mt-6 text-[10px] text-slate-400 leading-relaxed">
            Configure <code className="bg-slate-100 dark:bg-slate-900 px-1 rounded">BRANDING_ADMIN_KEY</code> in the project <code className="bg-slate-100 dark:bg-slate-900 px-1 rounded">.env</code> file (must match exactly) or use <code className="bg-slate-100 dark:bg-slate-900 px-1 rounded">data/branding_secret.php</code>.
          </p>
        </div>
      </div>
    );
  }

  const hasSidebarBanners = branding.customAds.some(
    (ad) => ad.enabled && isCustomAdScheduleActive(ad) && ad.placements.includes('sidebar')
  );
  const hasFooterBanners = branding.customAds.some(
    (ad) => ad.enabled && isCustomAdScheduleActive(ad) && ad.placements.includes('footer')
  );
  const hasLeftRailBanners = branding.customAds.some(
    (ad) => ad.enabled && isCustomAdScheduleActive(ad) && ad.placements.includes('leftRail')
  );
  const hasRightRailBanners = branding.customAds.some(
    (ad) => ad.enabled && isCustomAdScheduleActive(ad) && ad.placements.includes('rightRail')
  );
  const bannersHidden =
    (hasSidebarBanners && adsForm.sidebarMode !== 'custom') ||
    (hasFooterBanners && adsForm.footerMode !== 'custom') ||
    (hasLeftRailBanners && adsForm.leftRailMode !== 'custom') ||
    (hasRightRailBanners && adsForm.rightRailMode !== 'custom');

  const assetPreview = (asset: BrandingAssetKey, label: string) => {
    const hasAsset = branding.assets[asset];
    const url = hasAsset && branding.updatedAt ? getBrandingAssetUrl(asset, branding.updatedAt) : null;
    const isLoading = assetUploadLoading === asset;
    return (
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
          {hasAsset && url && (
            <img src={url} alt={label} className="h-8 w-auto max-w-[80px] object-contain rounded" />
          )}
        </div>
        <label
          className={`flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 ${
            isLoading ? 'opacity-50 cursor-wait' : 'cursor-pointer hover:underline'
          }`}
        >
          <Upload size={14} />
          {isLoading ? 'Converting…' : 'Upload'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
            className="hidden"
            disabled={isLoading || masterUploadLoading || assetUploadLoading !== null}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleUpload(asset, file);
              }
              e.target.value = '';
            }}
          />
        </label>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 min-h-0">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Palette size={24} className="text-indigo-600" />
              Branding Settings
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Controls logo, favicon, footer, SEO, advertising, page titles, PDF producer, PWA manifest, and menu visibility.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-bold text-slate-500 hover:text-rose-500 uppercase tracking-wider"
          >
            Lock menu
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-700 pb-1">
          <button
            type="button"
            onClick={() => setSettingsTab('appearance')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-bold transition-colors ${
              settingsTab === 'appearance'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-b-0 border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Palette size={16} />
            Appearance
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('menu')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-bold transition-colors ${
              settingsTab === 'menu'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-b-0 border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <LayoutList size={16} />
            Menu visibility
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('seo')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-bold transition-colors ${
              settingsTab === 'seo'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-b-0 border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Search size={16} />
            SEO
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('advertising')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-bold transition-colors ${
              settingsTab === 'advertising'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-b-0 border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Megaphone size={16} />
            Advertising
          </button>
        </div>

        {message && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 text-sm font-medium">
            {error}
          </div>
        )}

        {settingsTab === 'appearance' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-400">Text &amp; Colors</h2>
            {(
              [
                ['appName', 'App name (page titles, PWA)'],
                ['shortName', 'Short name (PWA, sidebar)'],
                ['subtitle', 'Subtitle (header)'],
                ['footerTagline', 'Footer tagline'],
                ['footerCopyright', 'Footer copyright (use {{year}})'],
                ['pdfProducer', 'PDF metadata producer/creator'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-bold text-slate-500 mb-1">{label}</label>
                <input
                  type="text"
                  value={form[key]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Theme color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.themeColor}
                  onChange={(e) => setForm((f) => ({ ...f, themeColor: e.target.value }))}
                  className="h-10 w-14 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={form.themeColor}
                  onChange={(e) => setForm((f) => ({ ...f, themeColor: e.target.value }))}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saveLoading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
              >
                <Save size={16} />
                Save text
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={saveLoading}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50"
              >
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <Image size={14} /> Assets
              </h2>
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 space-y-3">
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Upload one image for all assets
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Generates logo, favicon, and PWA icons automatically. Replace any asset individually below if needed.
                  </p>
                </div>
                <label
                  className={`inline-flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 ${
                    masterUploadLoading || assetUploadLoading !== null
                      ? 'opacity-50 cursor-wait'
                      : 'cursor-pointer hover:underline'
                  }`}
                >
                  <Upload size={14} />
                  {masterUploadLoading ? 'Generating all assets…' : 'Upload master image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
                    className="hidden"
                    disabled={masterUploadLoading || assetUploadLoading !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleMasterUpload(file);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoConvertAssets}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAutoConvertAssets(checked);
                      try {
                        localStorage.setItem(BRANDING_AUTO_CONVERT_KEY, checked ? '1' : '0');
                      } catch {
                        /* ignore */
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      Automatically resize and convert uploads to recommended size and format
                    </span>
                    <span className="block mt-1 text-slate-500 dark:text-slate-500">
                      Logo: {formatBrandingAssetTarget('logo')} · Favicon:{' '}
                      {formatBrandingAssetTarget('favicon')} · PWA:{' '}
                      {formatBrandingAssetTarget('pwa192')}, {formatBrandingAssetTarget('pwa512')}
                    </span>
                  </span>
                </label>
              </div>
              {assetPreview('logo', BRANDING_ASSET_LABELS.logo)}
              {assetPreview('favicon', BRANDING_ASSET_LABELS.favicon)}
              {assetPreview('pwa192', BRANDING_ASSET_LABELS.pwa192)}
              {assetPreview('pwa512', BRANDING_ASSET_LABELS.pwa512)}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-4">Live preview</h2>
              <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                <img src={logoUrl} alt="Logo preview" className="h-10 w-auto object-contain" />
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">{form.shortName || branding.shortName}</p>
                  <p className="text-xs text-slate-500">{form.subtitle || branding.subtitle}</p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-1">
                <p className="text-[10px] font-bold uppercase text-slate-400">{form.footerTagline}</p>
                <p className="text-[10px] text-slate-500">
                  {formatFooterCopyright(form.footerCopyright || branding.footerCopyright)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-xs">
              <Shield size={16} className="shrink-0 mt-0.5" />
              <p>
                Help/About page body text still uses i18n strings and is not changed here. Page titles, footer, logo, favicon, PDF producer, and PWA name/icons are updated.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void refreshBranding()}
              className="w-full py-2 text-xs font-bold text-slate-500 hover:text-indigo-600 uppercase tracking-wider"
            >
              Refresh from server
            </button>
          </div>
        </div>
        )}

        {settingsTab === 'menu' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <LayoutList size={14} /> Sidebar menu items
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Disabled items are hidden from the sidebar and home page. Direct URLs are blocked.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleAllMenuTools(true)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  Enable all
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllMenuTools(false)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  Disable all
                </button>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-6">
              {MENU_TOOL_GROUPS.map((group) => (
                <div key={group.category} className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{group.category}</h3>
                  <ul className="space-y-1">
                    {group.tools.map((tool) => (
                      <li key={tool.id}>
                        <label className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={menuTools[tool.id] !== false}
                            onChange={(e) =>
                              setMenuTools((prev) => ({ ...prev, [tool.id]: e.target.checked }))
                            }
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{tool.label}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <ArrowRightLeft size={14} /> Convert tool tabs
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Control which tabs appear inside the Convert tool. Disabled tabs cannot be opened via URL or home shortcuts.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleAllConvertTabs(true)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  Enable all
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllConvertTabs(false)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  Disable all
                </button>
              </div>
            </div>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-1">
              {CONVERT_TAB_DEFINITIONS.map((tab) => (
                <li key={tab.id}>
                  <label className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={convertTabs[tab.id] !== false}
                      onChange={(e) =>
                        setConvertTabs((prev) => ({ ...prev, [tab.id]: e.target.checked }))
                      }
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{tab.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={handleSaveMenu}
            disabled={menuSaveLoading}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
          >
            <Save size={16} />
            Save menu visibility
          </button>
        </div>
        )}

        {settingsTab === 'seo' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4 max-w-2xl">
          <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
            <Search size={14} /> Search engine optimization
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Site-wide meta tags and verification. Per-tool descriptions still apply when set in the app.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Site description</label>
            <textarea
              value={seoForm.siteDescription}
              onChange={(e) => setSeoForm((f) => ({ ...f, siteDescription: e.target.value }))}
              rows={3}
              maxLength={300}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
              placeholder="Default meta description for search engines"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Keywords</label>
            <textarea
              value={seoForm.keywords}
              onChange={(e) => setSeoForm((f) => ({ ...f, keywords: e.target.value }))}
              rows={2}
              maxLength={500}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
              placeholder="pdf, merge, split, compress"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Robots directive</label>
            <select
              value={seoForm.robots}
              onChange={(e) => setSeoForm((f) => ({ ...f, robots: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
            >
              {ROBOTS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Canonical base URL</label>
            <input
              type="url"
              value={seoForm.canonicalBase}
              onChange={(e) => setSeoForm((f) => ({ ...f, canonicalBase: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
              placeholder="https://example.com/pdf-tools"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Google Search Console verification</label>
            <input
              type="text"
              value={seoForm.googleSiteVerification}
              onChange={(e) => setSeoForm((f) => ({ ...f, googleSiteVerification: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
              placeholder="verification code"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">Open Graph site name</label>
            <input
              type="text"
              value={seoForm.ogSiteName}
              onChange={(e) => setSeoForm((f) => ({ ...f, ogSiteName: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
              placeholder={form.appName}
            />
          </div>
          <button
            type="button"
            onClick={handleSaveSeo}
            disabled={seoSaveLoading}
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
          >
            <Save size={16} />
            Save SEO settings
          </button>
        </div>
        )}

        {settingsTab === 'advertising' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Megaphone size={14} /> Google AdSense
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure AdSense without rebuilding. Empty fields fall back to <code className="bg-slate-100 dark:bg-slate-900 px-1 rounded">.env</code> values if set.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">AdSense client ID</label>
              <input
                type="text"
                value={adsForm.adsenseClient}
                onChange={(e) => setAdsForm((f) => ({ ...f, adsenseClient: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                placeholder="ca-pub-XXXXXXXXXXXXXXXX"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Sidebar ad slot</label>
                <input
                  type="text"
                  value={adsForm.adsenseSlotSidebar}
                  onChange={(e) => setAdsForm((f) => ({ ...f, adsenseSlotSidebar: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                  placeholder="1234567890"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Footer ad slot</label>
                <input
                  type="text"
                  value={adsForm.adsenseSlotFooter}
                  onChange={(e) => setAdsForm((f) => ({ ...f, adsenseSlotFooter: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                  placeholder="1234567890"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Left rail ad slot</label>
                <input
                  type="text"
                  value={adsForm.adsenseSlotLeftRail}
                  onChange={(e) => setAdsForm((f) => ({ ...f, adsenseSlotLeftRail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                  placeholder="1234567890"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Right rail ad slot</label>
                <input
                  type="text"
                  value={adsForm.adsenseSlotRightRail}
                  onChange={(e) => setAdsForm((f) => ({ ...f, adsenseSlotRightRail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                  placeholder="1234567890"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Sidebar display mode</label>
                <select
                  value={adsForm.sidebarMode}
                  onChange={(e) => setAdsForm((f) => ({ ...f, sidebarMode: e.target.value as AdMode }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {AD_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Footer display mode</label>
                <select
                  value={adsForm.footerMode}
                  onChange={(e) => setAdsForm((f) => ({ ...f, footerMode: e.target.value as AdMode }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {AD_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Left rail display mode</label>
                <select
                  value={adsForm.leftRailMode}
                  onChange={(e) => setAdsForm((f) => ({ ...f, leftRailMode: e.target.value as AdMode }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {AD_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Right rail display mode</label>
                <select
                  value={adsForm.rightRailMode}
                  onChange={(e) => setAdsForm((f) => ({ ...f, rightRailMode: e.target.value as AdMode }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {AD_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
            {bannersHidden && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-xs">
                Banners will not appear until each assigned slot&apos;s display mode is set to <strong>Custom banners</strong> above,
                then click <strong>Save advertising settings</strong>.
              </div>
            )}
            <button
              type="button"
              onClick={handleSaveAds}
              disabled={adsSaveLoading}
              className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
            >
              <Save size={16} />
              Save advertising settings
            </button>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-400">Custom banners</h2>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {branding.customAds.length} banner{branding.customAds.length === 1 ? '' : 's'} uploaded
              </span>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-800 dark:text-indigo-200 text-xs">
              Vertical <strong>Left rail</strong> and <strong>Right rail</strong> slots appear beside tool content on every page at{' '}
              <strong>2xl+ screen widths</strong> (1536px+). Upload skyscraper banners (160×600 recommended) and assign placements below.
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload any number of PNG, JPG, WebP, GIF, SVG, or PDF banners. When a slot uses Custom banners mode,
              enabled banners for that slot rotate on each tool/page visit — randomly or in round-robin order (upload order).
              Save rotation mode with Save advertising settings above.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Banner rotation</label>
              <select
                value={adsForm.customBannerRotation}
                onChange={(e) =>
                  setAdsForm((f) => ({
                    ...f,
                    customBannerRotation: e.target.value as typeof f.customBannerRotation,
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                {BANNER_ROTATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.hint}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4 text-xs text-slate-600 dark:text-slate-400 space-y-2">
              <p className="font-bold text-slate-700 dark:text-slate-300">Recommended display sizes</p>
              <ul className="list-disc list-inside space-y-1">
                <li>
                  <strong>{CUSTOM_BANNER_SPEC.sidebar.label}:</strong>{' '}
                  {CUSTOM_BANNER_SPEC.sidebar.recommended}
                </li>
                <li>
                  <strong>{CUSTOM_BANNER_SPEC.footer.label}:</strong>{' '}
                  {CUSTOM_BANNER_SPEC.footer.recommended}
                </li>
                <li>
                  <strong>{CUSTOM_BANNER_SPEC.leftRail.label}:</strong>{' '}
                  {CUSTOM_BANNER_SPEC.leftRail.recommended}
                </li>
                <li>
                  <strong>{CUSTOM_BANNER_SPEC.rightRail.label}:</strong>{' '}
                  {CUSTOM_BANNER_SPEC.rightRail.recommended}
                </li>
              </ul>
              <p className="font-bold text-slate-700 dark:text-slate-300 pt-1">File size limits</p>
              <ul className="list-disc list-inside space-y-1">
                <li>
                  Images (PNG, JPG, WebP, GIF, SVG): up to{' '}
                  {formatBannerFileSize(CUSTOM_BANNER_SPEC.imageMaxBytes)}
                </li>
                <li>PDF: up to {formatBannerFileSize(CUSTOM_BANNER_SPEC.pdfMaxBytes)}</li>
              </ul>
              <p className="text-slate-500 dark:text-slate-500">
                Prefer WebP or JPG, compress before upload, and avoid images wider than{' '}
                {CUSTOM_BANNER_SPEC.imageMaxDimensionPx} px for faster page loads.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Label</label>
                <input
                  type="text"
                  value={newAdLabel}
                  onChange={(e) => setNewAdLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                  placeholder="Promo banner"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Link URL (optional)</label>
                <input
                  type="url"
                  value={newAdLink}
                  onChange={(e) => setNewAdLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                  placeholder="https://example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Active from (UTC, optional)</label>
                <input
                  type="date"
                  value={newAdActiveFrom}
                  onChange={(e) => setNewAdActiveFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Active to (UTC, optional)</label>
                <input
                  type="date"
                  value={newAdActiveTo}
                  onChange={(e) => setNewAdActiveTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Leave dates blank for no start or end limit. Scheduling uses the UTC calendar day.
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {AD_PLACEMENT_OPTIONS.map((opt) => (
                <label key={opt.value} className="flex items-start gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAdPlacements.includes(opt.value)}
                    onChange={() => toggleNewAdPlacement(opt.value)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-indigo-600 shrink-0"
                  />
                  <span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{opt.label}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{opt.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer px-4 py-2 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 text-sm font-bold hover:bg-indigo-50 dark:hover:bg-indigo-900/20">
              <Upload size={16} />
              {adUploadLoading ? 'Uploading…' : 'Upload banner'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf"
                className="hidden"
                disabled={adUploadLoading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleUploadCustomAd(file);
                  }
                  e.target.value = '';
                }}
              />
            </label>

            {branding.customAds.length > 0 && (
              <ul className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-700 max-h-96 overflow-y-auto">
                {branding.customAds.map((ad) => (
                  <li
                    key={ad.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50"
                  >
                    {ad.mime !== 'application/pdf' ? (
                      <img
                        src={getCustomAdUrl(ad.id, branding.updatedAt)}
                        alt={ad.label}
                        className="h-16 w-auto max-w-[120px] object-contain rounded"
                      />
                    ) : (
                      <div className="h-16 w-16 flex items-center justify-center rounded bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 text-xs font-bold">
                        PDF
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={ad.label}
                          onChange={(e) => {
                            const label = e.target.value;
                            setBranding({
                              ...branding,
                              customAds: branding.customAds.map((a) =>
                                a.id === ad.id ? { ...a, label } : a
                              ),
                            });
                          }}
                          onBlur={() => {
                            const current = branding.customAds.find((a) => a.id === ad.id);
                            if (current) {
                              void handleUpdateCustomAd(current);
                            }
                          }}
                          className="flex-1 min-w-[120px] px-2 py-1 rounded border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm"
                        />
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide shrink-0 ${
                            SCHEDULE_STATUS_STYLES[getCustomAdScheduleStatus(ad)]
                          }`}
                        >
                          {SCHEDULE_STATUS_LABELS[getCustomAdScheduleStatus(ad)]}
                        </span>
                      </div>
                      {ad.fileSizeBytes != null && (
                        <p className="text-xs text-slate-500">
                          {formatBannerFileSize(ad.fileSizeBytes)} · {formatCustomBannerMimeShort(ad.mime)}
                        </p>
                      )}
                      <input
                        type="url"
                        value={ad.linkUrl}
                        placeholder="Link URL"
                        onChange={(e) => {
                          const linkUrl = e.target.value;
                          setBranding({
                            ...branding,
                            customAds: branding.customAds.map((a) =>
                              a.id === ad.id ? { ...a, linkUrl } : a
                            ),
                          });
                        }}
                        onBlur={() => {
                          const current = branding.customAds.find((a) => a.id === ad.id);
                          if (current) {
                            void handleUpdateCustomAd(current);
                          }
                        }}
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Active from (UTC)</label>
                          <input
                            type="date"
                            value={ad.activeFrom ?? ''}
                            onChange={(e) => {
                              const activeFrom = e.target.value;
                              setBranding({
                                ...branding,
                                customAds: branding.customAds.map((a) =>
                                  a.id === ad.id ? { ...a, activeFrom } : a
                                ),
                              });
                            }}
                            onBlur={() => {
                              const current = branding.customAds.find((a) => a.id === ad.id);
                              if (current) {
                                void handleUpdateCustomAd(current);
                              }
                            }}
                            className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Active to (UTC)</label>
                          <input
                            type="date"
                            value={ad.activeTo ?? ''}
                            onChange={(e) => {
                              const activeTo = e.target.value;
                              setBranding({
                                ...branding,
                                customAds: branding.customAds.map((a) =>
                                  a.id === ad.id ? { ...a, activeTo } : a
                                ),
                              });
                            }}
                            onBlur={() => {
                              const current = branding.customAds.find((a) => a.id === ad.id);
                              if (current) {
                                void handleUpdateCustomAd(current);
                              }
                            }}
                            className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {AD_PLACEMENT_OPTIONS.map((opt) => (
                          <label key={opt.value} className="flex items-start gap-1.5 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ad.placements.includes(opt.value)}
                              onChange={(e) => {
                                const placements = e.target.checked
                                  ? [...ad.placements.filter((x) => x !== opt.value), opt.value]
                                  : ad.placements.filter((x) => x !== opt.value);
                                const updated = { ...ad, placements };
                                void handleUpdateCustomAd(updated);
                              }}
                              className="w-3 h-3 mt-0.5 rounded shrink-0"
                            />
                            <span>
                              <span className="font-semibold">{opt.label}</span>
                              <span className="block text-[10px] text-slate-500 dark:text-slate-400">{opt.hint}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-3 items-center">
                        <label className="flex items-center gap-1 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ad.enabled}
                            onChange={(e) => {
                              void handleUpdateCustomAd({ ...ad, enabled: e.target.checked });
                            }}
                            className="w-3 h-3 rounded"
                          />
                          Enabled
                        </label>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCustomAd(ad.id)}
                      className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg shrink-0"
                      title="Remove banner"
                    >
                      <Trash2 size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
