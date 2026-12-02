// 平台差异只写在这里：PC 和 iPad（无论哪种浏览器、是否带触屏）一律放行；仅手机与安卓平板显示“暂不适配”；iPad 竖着时提示转成横屏。
// 返回 { ok, kind: 'pc' | 'ipad' }；不支持时自己把页面换成提示，调用方不用再判断。

export function detectDevice(
  ua = navigator.userAgent,
  touchPoints = navigator.maxTouchPoints || 0,
  platform = navigator.platform || '',
) {
  const touch = touchPoints > 1;
  const ipad = /iPad/i.test(ua) || (!/iPhone|iPod/i.test(ua) && (/Macintosh/i.test(ua) || platform === 'MacIntel') && touch);
  const phone = !ipad && /iPhone|iPod|Android.*Mobile|Mobile.*Firefox|Windows Phone/i.test(ua);
  const androidTablet = !ipad && /Android/i.test(ua) && !/Mobile/i.test(ua);
  if (ipad) return 'ipad';
  if (phone || androidTablet) return null;
  return 'pc';
}

export function checkDevice() {
  const kind = detectDevice();
  document.documentElement.dataset.device = kind || 'other';
  if (!kind) {
    document.body.innerHTML = '<div class="unsupported"><div class="u-box"><div class="u-t">暂不适配</div><div class="u-s">PC · iPad</div></div></div>';
    return { ok: false };
  }
  if (kind === 'ipad') {
    const tip = document.createElement('div');
    tip.className = 'rotate-tip';
    tip.innerHTML = '<div class="r-ico">⟲</div><div>请把 iPad 横过来</div>';
    document.body.append(tip);
  }
  return { ok: true, kind };
}
