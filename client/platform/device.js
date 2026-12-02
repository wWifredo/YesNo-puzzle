// 平台差异只写在这里：只支持 PC 和 iPad，其余设备显示“暂不适配”；iPad 竖着时提示转成横屏。
// 返回 { ok, kind: 'pc' | 'ipad' }；不支持时自己把页面换成提示，调用方不用再判断。

export function checkDevice() {
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch);
  const phone = /iPhone|iPod|Android.*Mobile|Mobile.*Firefox|Windows Phone/.test(ua);
  const androidTablet = /Android/.test(ua) && !/Mobile/.test(ua);
  // 带触屏的 Windows 笔记本、一体机也是 PC：触控只用来认 iPad（新 iPad 的 Safari 自称 Macintosh）
  const pc = !ipad && !phone && !androidTablet && /Windows|Macintosh|Linux|CrOS/.test(ua);
  const kind = ipad ? 'ipad' : pc ? 'pc' : null;
  document.documentElement.dataset.device = kind || 'other';
  if (!kind) {
    document.body.innerHTML = '<div class="unsupported"><div class="u-box"><div class="u-t">暂不适配</div><div class="u-s">PC · iPad</div></div></div>';
    return { ok: false };
  }
  if (ipad) {
    const tip = document.createElement('div');
    tip.className = 'rotate-tip';
    tip.innerHTML = '<div class="r-ico">⟲</div><div>请把 iPad 横过来</div>';
    document.body.append(tip);
  }
  return { ok: true, kind };
}
