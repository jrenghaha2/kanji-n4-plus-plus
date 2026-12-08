import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInstallPlatform,
  isInAppBrowser,
  isStandaloneDisplayMode,
} from './pwaInstall';

test('detectInstallPlatform identifies Android, iOS, iPadOS, and Desktop browsers accurately', () => {
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36'
    ),
    'android'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    ),
    'ios'
  );
  // Modern iPadOS reports Macintosh UA with touch points
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      5
    ),
    'ios'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      0
    ),
    'desktop'
  );
});

test('isInAppBrowser detects embedded WebViews without flagging standard Android Chrome', () => {
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (Linux; Android 13; SM-A546E Build/TP1A; wv) AppleWebKit/537.36 Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 310.0'
    ),
    true
  );
  assert.equal(
    isInAppBrowser(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36'
    ),
    false
  );
});

test('isStandaloneDisplayMode suppresses install UI when running as an installed PWA', () => {
  assert.equal(isStandaloneDisplayMode(true, false, ''), true);
  assert.equal(isStandaloneDisplayMode(false, true, ''), true);
  assert.equal(isStandaloneDisplayMode(false, false, 'android-app://com.android.chrome/'), true);
  assert.equal(isStandaloneDisplayMode(false, false, 'https://example.com/'), false);
});
