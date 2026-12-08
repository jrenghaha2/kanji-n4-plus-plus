import { useCallback, useEffect, useState } from 'react';
import {
  type InstallPlatform,
  detectInstallPlatform,
  isInAppBrowser,
  isStandaloneDisplayMode,
} from '../utils/pwaInstall';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const matchStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
    return isStandaloneDisplayMode(matchStandalone, navStandalone, document.referrer);
  });
  const [installing, setInstalling] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>(() => {
    if (typeof navigator === 'undefined') return 'desktop';
    return detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  });
  const [inAppBrowser, setInAppBrowser] = useState<boolean>(() => {
    if (typeof navigator === 'undefined') return false;
    return isInAppBrowser(navigator.userAgent);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const ua = window.navigator.userAgent;
    setPlatform(detectInstallPlatform(ua, window.navigator.maxTouchPoints ?? 0));
    setInAppBrowser(isInAppBrowser(ua));

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => {
      const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
      setIsInstalled(
        isStandaloneDisplayMode(mediaQuery?.matches ?? false, navStandalone, document.referrer)
      );
    };
    syncStandalone();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstalling(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', syncStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', syncStandalone);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    installing,
    platform,
    isAndroid: platform === 'android',
    isIOS: platform === 'ios',
    inAppBrowser,
    install,
  };
}
