// 桌面容器（WebView2 无边框窗口）右上角窗口控制：纯图标（返回开始页 / 最大化还原 / 关闭）。
// 普通浏览器与 iPad 不加载任何元素。

export function setupWindow() {
  const wv = window.chrome && window.chrome.webview;
  if (!wv || document.getElementById('winCtl')) return;
  document.body.classList.add('in-webview');
  const bar = document.createElement('div');
  bar.id = 'winCtl';
  const mk = (cls, label, svg, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = svg;
    b.addEventListener('click', e => { e.stopPropagation(); fn(); });
    return b;
  };
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    bar.append(mk('wc-home', '返回开始页',
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5 8 3l5.5 4.5"/><path d="M4.5 6.5V13h7V6.5"/></svg>',
      () => { location.href = '/start'; }));
  }
  bar.append(
    mk('wc-max', '最大化 / 还原',
      '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="2"/></svg>',
      () => { try { wv.postMessage('max'); } catch (_) {} }),
    mk('wc-close', '关闭',
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
      () => { try { wv.postMessage('quit'); } catch (_) {} }),
  );
  document.body.append(bar);
}
