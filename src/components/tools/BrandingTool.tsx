import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Save, RotateCcw, Upload, Palette, Image, Shield, LayoutList, ArrowRightLeft } from 'lucide-react';
import { useBranding } from '../../contexts/BrandingContext';
import {
  authenticateBranding,
  getBrandingAssetUrl,
  getStoredBrandingToken,
  resetBranding,
  saveBrandingFields,
  setStoredBrandingToken,
  uploadBrandingAsset,
  formatFooterCopyright,
  BrandingConfig,
} from '../../services/brandingService';
import {
  buildConvertTabsState,
  buildMenuToolsState,
  CONVERT_TAB_DEFINITIONS,
  MENU_TOOL_GROUPS,
} from '../../config/menuVisibility';

interface BrandingToolProps {
  onSelectTool?: (tool: import('../../types').ToolType) => void;
}

type SettingsTab = 'appearance' | 'menu';
const BRANDING_SETTINGS_TAB_KEY = 'pdf-tools-branding-settings-tab';

function getStoredSettingsTab(): SettingsTab {
  try {
    const stored = localStorage.getItem(BRANDING_SETTINGS_TAB_KEY);
    if (stored === 'appearance' || stored === 'menu') {
      return stored;
    }
  } catch {
    /* ignore */
  }
  return 'appearance';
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
        setAuthError('Cannot reach the PHP API. Ensure XAMPP Apache is running, then restart npm run dev.');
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
    async (asset: keyof BrandingConfig['assets'], file: File) => {
      setError('');
      setMessage('');
      try {
        const updated = await uploadBrandingAsset(asset, file);
        setBranding(updated);
        setMessage(`${asset} uploaded successfully.`);
      } catch (err) {
        const code = err instanceof Error ? err.message : 'upload_failed';
        if (code === 'unauthorized') {
          setError('Session expired. Click Lock menu and sign in again.');
          setAuthenticated(false);
          setStoredBrandingToken(null);
        } else {
          setError(code === 'upload_failed' ? 'Upload failed.' : code);
        }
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

  const assetPreview = (asset: keyof BrandingConfig['assets'], label: string) => {
    const hasAsset = branding.assets[asset];
    const url = hasAsset && branding.updatedAt ? getBrandingAssetUrl(asset, branding.updatedAt) : null;
    return (
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
          {hasAsset && url && (
            <img src={url} alt={label} className="h-8 w-auto max-w-[80px] object-contain rounded" />
          )}
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
          <Upload size={14} />
          Upload
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,.ico"
            className="hidden"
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
              Controls logo, favicon, footer, page titles, PDF producer, PWA manifest, and menu visibility.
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

        <div className="flex gap-2 border-b border-slate-200 dark:border-slate-700 pb-1">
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

        {settingsTab === 'appearance' ? (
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
              {assetPreview('logo', 'Logo')}
              {assetPreview('favicon', 'Favicon')}
              {assetPreview('pwa192', 'PWA icon 192×192')}
              {assetPreview('pwa512', 'PWA icon 512×512')}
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
        ) : (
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
      </div>
    </div>
  );
};
