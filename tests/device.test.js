// 平台判定：PC（含触屏、各浏览器、隐私模式精简 UA）与 iPad（各浏览器）必须全部放行；仅手机与安卓平板拦下。
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDevice } from '../client/platform/device.js';

test('PC 各系统与浏览器（无论是否带触屏）全部识别为 pc', () => {
  const winChrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const winEdge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
  const macSafari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const linuxFx = 'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0';
  const cros = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36';

  for (const tp of [0, 1, 5, 10]) {
    assert.equal(detectDevice(winChrome, tp, 'Win32'), 'pc');
    assert.equal(detectDevice(winEdge, tp, 'Win32'), 'pc');
  }
  assert.equal(detectDevice(macSafari, 0, 'MacIntel'), 'pc');
  assert.equal(detectDevice(linuxFx, 0, 'Linux x86_64'), 'pc');
  assert.equal(detectDevice(cros, 10, 'Linux x86_64'), 'pc');
  // 隐私模式精简 UA、非常规桌面系统也不误杀
  assert.equal(detectDevice('Mozilla/5.0', 0, ''), 'pc');
  assert.equal(detectDevice('Mozilla/5.0 (X11; FreeBSD amd64)', 0, ''), 'pc');
  assert.equal(detectDevice('', 0, ''), 'pc');
});

test('iPad 各类网页浏览器全部放行（不出现不适配）', () => {
  const ipadDesktopSafari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const ipadMobileSafari = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1';
  const ipadChrome = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1';
  const ipadEdge = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/130.0.2849.68 Mobile/15E148 Safari/605.1.15';
  const ipadWeChat = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50';

  assert.equal(detectDevice(ipadDesktopSafari, 5, 'MacIntel'), 'ipad');
  assert.equal(detectDevice(ipadMobileSafari, 5, 'iPad'), 'ipad');
  assert.equal(detectDevice(ipadChrome, 5, 'iPad'), 'ipad');
  assert.equal(detectDevice(ipadEdge, 5, 'iPad'), 'ipad');
  assert.equal(detectDevice(ipadWeChat, 5, 'iPad'), 'ipad');
  // 即使某些浏览器隐藏了 maxTouchPoints，Mac 桌面模式 UA 也依然放行
  assert.equal(detectDevice(ipadDesktopSafari, 0, 'MacIntel'), 'pc');
});

test('手机与安卓平板返回 null', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const androidPhone = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
  const androidTab = 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
  const winPhone = 'Mozilla/5.0 (Windows Phone 10.0; Android 6.0.1; Microsoft; Lumia 950)';

  assert.equal(detectDevice(iphone, 5, 'iPhone'), null);
  assert.equal(detectDevice(androidPhone, 5, 'Linux armv8l'), null);
  assert.equal(detectDevice(androidTab, 5, 'Linux armv8l'), null);
  assert.equal(detectDevice(winPhone, 5, ''), null);
});
