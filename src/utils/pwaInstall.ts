export type InstallPlatform = 'android' | 'ios' | 'desktop';

/**
 * Classifies the visitor's device platform for tailored PWA install guidance.
 * Handles modern iPadOS Safari which reports a Macintosh UA with touch points > 1.
 */
export function detectInstallPlatform(
  userAgent: string,
  maxTouchPoints = 0
): InstallPlatform {
  const ua = userAgent.toLowerCase();
  if (/android/.test(ua)) {
    return 'android';
  }
  if (/iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && maxTouchPoints > 1)) {
    return 'ios';
  }
  return 'desktop';
}

/**
 * Detects embedded social/messenger WebViews (WhatsApp, Instagram, Facebook, TikTok, LINE)
 * where Android Chrome's native "Install App" prompt is suppressed until opened in Chrome.
 */
export function isInAppBrowser(userAgent: string): boolean {
  return /\b(fban|fbav|instagram|line\/|micromessenger|tiktok|musical_ly|bytedancewebview|wv\))\b/i.test(
    userAgent
  );
}

/**
 * Checks whether the web app is already running as an installed standalone PWA.
 */
export function isStandaloneDisplayMode(
  matchStandalone: boolean,
  navigatorStandalone?: boolean,
  referrer = ''
): boolean {
  return (
    matchStandalone ||
    navigatorStandalone === true ||
    referrer.startsWith('android-app://')
  );
}
