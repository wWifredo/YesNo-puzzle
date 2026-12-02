/* 工坊自己的窗口（WebView2）里：在退出按钮旁边加「最大化 / 还原」。浏览器里打开时什么都不做。
   双击窗口顶部也能最大化 / 还原（窗口本身就支持）。 */
(function () {
  const wv = window.chrome && window.chrome.webview;
  const toggle = () => { try { wv.postMessage('max'); } catch (_) {} };
  window.WinCtl = { inApp: !!wv, toggleMax: toggle };
  if (!wv) return;
  const css = `.wmax { display: inline-grid; place-items: center; width: 38px; height: 38px; padding: 0; border: 0; border-radius: 999px; cursor: pointer; color: #13201a;
  background: rgba(255,255,255,.82); box-shadow: 0 12px 26px -14px rgba(96,120,210,.7), inset 0 0 0 1px rgba(255,255,255,.9); transition: transform .2s cubic-bezier(.3,1.7,.5,1), background .2s; }
.wmax:hover { background: #fff; transform: translateY(-2px); } .wmax:active { transform: scale(.92); }
.wmax svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; }
.wmax.is-float { position: fixed; z-index: 60; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const mk = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'wmax'; b.title = '最大化 / 还原'; b.setAttribute('aria-label', '最大化或还原窗口');
    b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/></svg>'; b.addEventListener('click', e => { e.stopPropagation(); toggle(); }); return b; };
  const place = () => {
    if (document.querySelector('.wmax')) return;
    const q = document.getElementById('quit'), b = mk();
    if (q && getComputedStyle(q).position === 'fixed') { const r = q.getBoundingClientRect(); b.classList.add('is-float'); b.style.top = r.top + (r.height - 38) / 2 + 'px'; b.style.right = (innerWidth - r.left + 8) + 'px'; document.body.append(b); }
    else if (q) { q.parentNode.insertBefore(b, q); b.style.marginLeft = getComputedStyle(q).marginLeft === '0px' ? '' : 'auto'; b.style.marginRight = '8px'; q.style.marginLeft = '0'; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(place, 50)); else setTimeout(place, 50);
  addEventListener('resize', () => { const b = document.querySelector('.wmax.is-float'), q = document.getElementById('quit'); if (b && q && getComputedStyle(q).position === 'fixed') { const r = q.getBoundingClientRect(); b.style.right = (innerWidth - r.left + 8) + 'px'; } });
})();
