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

interface PwaWindow extends Window {
  __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
  __pwaInstalled?: boolean;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window === 'undefined') return null;
    return (window as PwaWindow).__deferredPwaPrompt ?? null;
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if ((window as PwaWindow).__pwaInstalled) return true;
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
    const win = window as PwaWindow;

    const ua = window.navigator.userAgent;
    setPlatform(detectInstallPlatform(ua, window.navigator.maxTouchPoints ?? 0));
    setInAppBrowser(isInAppBrowser(ua));

    if (win.__deferredPwaPrompt) {
      setDeferredPrompt(win.__deferredPwaPrompt);
    }

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => {
      const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
      setIsInstalled(
        Boolean(win.__pwaInstalled) ||
          isStandaloneDisplayMode(mediaQuery?.matches ?? false, navStandalone, document.referrer)
      );
    };
    syncStandalone();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      win.__deferredPwaPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handlePromptReady = () => {
      if (win.__deferredPwaPrompt) {
        setDeferredPrompt(win.__deferredPwaPrompt);
      }
    };

    const handleAppInstalled = () => {
      win.__deferredPwaPrompt = null;
      win.__pwaInstalled = true;
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstalling(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('pwa-prompt-ready', handlePromptReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', syncStandalone);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-prompt-ready', handlePromptReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', syncStandalone);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const win = typeof window !== 'undefined' ? (window as PwaWindow) : null;
    const promptEvent = deferredPrompt ?? win?.__deferredPwaPrompt ?? null;
    if (!promptEvent) return 'unavailable';

    setInstalling(true);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // A BeforeInstallPromptEvent can only be prompted once in Chromium; clear it after use.
      if (win) win.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        if (win) win.__pwaInstalled = true;
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      if (win) win.__deferredPwaPrompt = null;
      setDeferredPrompt(null);
      return 'unavailable';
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
