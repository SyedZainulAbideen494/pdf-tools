import React, { useEffect } from 'react';

interface GoogleAdProps {
    slot: string;
    format?: 'auto' | 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
    responsive?: 'true' | 'false';
    className?: string;
    style?: React.CSSProperties;
}

declare global {
    interface Window {
        adsbygoogle: any[];
    }
}

export const GoogleAd: React.FC<GoogleAdProps> = ({
    slot,
    format = 'auto',
    responsive = 'true',
    className = '',
    style = { display: 'block' }
}) => {
    const adClient = import.meta.env?.VITE_GOOGLE_ADSENSE_CLIENT;

    useEffect(() => {
        if (!adClient) return;

        try {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (err) {
            console.error('AdSense error:', err);
        }
    }, [adClient]);

    if (!adClient) return null;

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
