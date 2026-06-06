import React, { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { useBranding } from '../contexts/BrandingContext';
import {
  AdPlacement,
  CustomAd,
  getAdModeForPlacement,
  getCustomAdUrl,
  pickCustomAd,
  resolveAdSenseClient,
  resolveAdSenseSlot,
} from '../services/brandingService';
import { GoogleAd } from './GoogleAd';

interface AdSlotProps {
  placement: AdPlacement;
  format?: 'auto' | 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
  className?: string;
}

function defaultAdFormat(placement: AdPlacement): AdSlotProps['format'] {
  if (placement === 'sidebar') {
    return 'auto';
  }
  if (placement === 'leftRail' || placement === 'rightRail') {
    return 'vertical';
  }
  return 'horizontal';
}

export const AdSlot: React.FC<AdSlotProps> = ({
  placement,
  format,
  className = '',
}) => {
  const { branding } = useBranding();
  const resolvedFormat = format ?? defaultAdFormat(placement);
  const mode = getAdModeForPlacement(branding, placement);
  const isVerticalRail = placement === 'leftRail' || placement === 'rightRail';
  const [navHash, setNavHash] = useState(() => window.location.hash);
  const [selectedAd, setSelectedAd] = useState<CustomAd | null>(null);

  useEffect(() => {
    const onHashChange = () => setNavHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (mode !== 'custom') {
      setSelectedAd(null);
      return;
    }
    const rotation = branding.ads.customBannerRotation ?? 'random';
    const ad = pickCustomAd(branding.customAds, placement, rotation, branding.updatedAt);
    setSelectedAd(ad);
  }, [
    mode,
    branding.customAds,
    branding.updatedAt,
    branding.ads.customBannerRotation,
    placement,
    navHash,
  ]);

  if (mode === 'none') {
    return null;
  }

  if (mode === 'adsense') {
    const client = resolveAdSenseClient(branding);
    const slot = resolveAdSenseSlot(branding, placement);
    if (!client || !slot) {
      return null;
    }
    return (
      <GoogleAd
        client={client}
        slot={slot}
        format={resolvedFormat}
        className={className}
      />
    );
  }

  if (!selectedAd) {
    return null;
  }

  const mediaUrl = getCustomAdUrl(selectedAd.id, branding.updatedAt);
  const isPdf = selectedAd.mime === 'application/pdf';
  const linkProps = selectedAd.linkUrl
    ? {
        href: selectedAd.linkUrl,
        target: selectedAd.openInNewTab ? '_blank' : undefined,
        rel: selectedAd.openInNewTab ? 'noopener noreferrer' : undefined,
      }
    : null;

  const pdfCard = (
    <div className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
      <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400">
        <FileText size={24} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
          {selectedAd.label || 'PDF Banner'}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Click to view PDF</p>
      </div>
    </div>
  );

  const imageBanner = (
    <img
      src={mediaUrl}
      alt={selectedAd.label || 'Advertisement'}
      className={`max-w-full h-auto rounded-lg mx-auto ${
        isVerticalRail ? 'max-h-[600px] object-contain' : ''
      }`}
      loading="lazy"
    />
  );

  const content = isPdf ? pdfCard : imageBanner;

  return (
    <div className={`ad-container my-4 ${className}`}>
      {linkProps ? (
        <a {...linkProps} className="block hover:opacity-95 transition-opacity">
          {content}
        </a>
      ) : isPdf ? (
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block hover:opacity-95 transition-opacity"
        >
          {content}
        </a>
      ) : (
        content
      )}
    </div>
  );
};
