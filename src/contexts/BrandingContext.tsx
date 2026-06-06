import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  BrandingConfig,
  applyBrandingToDocument,
  fetchBranding,
  formatFooterCopyright,
  getBrandingLogoUrl,
  getInitialBranding,
  loadAdSenseScript,
  resolveAdSenseClient,
  setBrandingSnapshot,
} from '../services/brandingService';

interface BrandingContextValue {
  branding: BrandingConfig;
  logoUrl: string;
  isLoading: boolean;
  refreshBranding: () => Promise<BrandingConfig>;
  setBranding: (config: BrandingConfig) => void;
  footerCopyrightText: string;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [branding, setBrandingState] = useState<BrandingConfig>(getInitialBranding);
  const [isLoading, setIsLoading] = useState(true);

  useLayoutEffect(() => {
    setBrandingSnapshot(branding);
    applyBrandingToDocument(branding);
  }, []);

  const applyConfig = useCallback((config: BrandingConfig) => {
    setBrandingState(config);
    setBrandingSnapshot(config);
    applyBrandingToDocument(config);
    const clientId = resolveAdSenseClient(config);
    if (clientId) {
      loadAdSenseScript(clientId);
    }
  }, []);

  const refreshBranding = useCallback(async () => {
    const config = await fetchBranding();
    applyConfig(config);
    return config;
  }, [applyConfig]);

  useEffect(() => {
    let cancelled = false;
    fetchBranding().then((config) => {
      if (!cancelled) {
        applyConfig(config);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [applyConfig]);

  const setBranding = useCallback(
    (config: BrandingConfig) => {
      applyConfig(config);
    },
    [applyConfig]
  );

  const logoUrl = useMemo(() => getBrandingLogoUrl(branding), [branding]);
  const footerCopyrightText = useMemo(
    () => formatFooterCopyright(branding.footerCopyright),
    [branding.footerCopyright]
  );

  const value = useMemo(
    () => ({
      branding,
      logoUrl,
      isLoading,
      refreshBranding,
      setBranding,
      footerCopyrightText,
    }),
    [branding, logoUrl, isLoading, refreshBranding, setBranding, footerCopyrightText]
  );

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) {
    throw new Error('useBranding must be used within BrandingProvider');
  }
  return ctx;
}
