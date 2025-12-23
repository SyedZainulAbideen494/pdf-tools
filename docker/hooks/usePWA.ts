import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{
        outcome: 'accepted' | 'dismissed';
        platform: string;
    }>;
    prompt(): Promise<void>;
}

// Global variable to capture the event immediately
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;

// Capture event as soon as possible
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
        console.log('[PWA Global] beforeinstallprompt captured!');
        e.preventDefault();
        globalDeferredPrompt = e as BeforeInstallPromptEvent;
    });
}

export const usePWA = () => {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
    const [isInstalled, setIsInstalled] = useState(false);
    const [isDismissed, setIsDismissed] = useState(() => {
        return localStorage.getItem('pwa-install-dismissed') === 'true';
    });

    useEffect(() => {
        // Sync with global state in case it updated before mount
        if (globalDeferredPrompt && !deferredPrompt) {
            setDeferredPrompt(globalDeferredPrompt);
        }

        const handleBeforeInstallPrompt = (e: Event) => {
            console.log('[PWA Hook] beforeinstallprompt event fired inside hook.');
            e.preventDefault();
            const event = e as BeforeInstallPromptEvent;
            globalDeferredPrompt = event;
            setDeferredPrompt(event);
        };

        const handleAppInstalled = () => {
            console.log('[PWA Hook] App installed successfully');
            setDeferredPrompt(null);
            setIsInstalled(true);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleAppInstalled);

        // Check if already installed
        if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
            setIsInstalled(true);
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const installApp = async () => {
        if (!deferredPrompt) {
            console.warn('[PWA Hook] No deferred prompt available.');
            return;
        }

        // Show the install prompt
        await deferredPrompt.prompt();

        // Wait for the user to respond to the prompt
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`[PWA Hook] User response to the install prompt: ${outcome}`);

        // We've used the prompt, and can't use it again, throw it away
        setDeferredPrompt(null);
    };

    const dismissInstall = () => {
        setIsDismissed(true);
        localStorage.setItem('pwa-install-dismissed', 'true');
    };

    return {
        isInstallable: !!deferredPrompt && !isInstalled,
        isInstalled,
        installApp,
        dismissInstall,
        canShowBanner: !!deferredPrompt && !isDismissed && !isInstalled
    };
};
