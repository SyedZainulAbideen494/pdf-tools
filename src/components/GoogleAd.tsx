import React, { useEffect } from 'react';

interface GoogleAdProps {
    slot: string;
    client?: string;
    format?: 'auto' | 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
    responsive?: 'true' | 'false';
    className?: string;
    style?: React.CSSProperties;
}

declare global {
    interface Window {
        adsbygoogle: unknown[];
    }
}

export const GoogleAd: React.FC<GoogleAdProps> = ({
    slot,
    client,
    format = 'auto',
    responsive = 'true',
    className = '',
    style = { display: 'block' }
}) => {
    const adClient = client ?? import.meta.env?.VITE_GOOGLE_ADSENSE_CLIENT ?? '';

    useEffect(() => {
        if (!adClient || !slot) return;

        try {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (err) {
            console.error('AdSense error:', err);
        }
    }, [adClient, slot]);

    if (!adClient || !slot) return null;

    return (
        <div className={`ad-container my-4 ${className}`} style={{ minHeight: '100px' }}>
            <ins
                className="adsbygoogle"
                style={style}
                data-ad-client={adClient}
                data-ad-slot={slot}
                data-ad-format={format}
                data-full-width-responsive={responsive}
            />
        </div>
    );
};
