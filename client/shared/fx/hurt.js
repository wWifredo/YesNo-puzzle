// 扣血：屏幕四周红一闪、整屏晃一下、闷响一声；扣得越多红得越深、晃得越狠、声音越大（全局一个标准）。
// 纯表演：扣了多少由服务器的视图说了算，这里只比较前后两次的生命值。

let audio = null, src = '';

export function hurt(amount, { sound, volume = 0.5 } = {}) {
  if (!(amount > 0)) return;
  let f = document.getElementById('hurtFlash');
  if (!f) { f = document.createElement('div'); f.id = 'hurtFlash'; document.body.append(f); }
  f.style.setProperty('--alpha', Math.min(0.55, 0.2 + amount * 0.07));
  f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  const app = document.getElementById('app');
  if (app) {
    app.style.setProperty('--sh', Math.min(16, 3 + amount * 3) + 'px');
    app.classList.remove('hurt-shake'); void app.offsetWidth; app.classList.add('hurt-shake');
  }
  if (sound?.src) play(sound, Math.min(1, (0.5 + amount * 0.07)) * volume * 2);
}

// 只放最响的那一下（剧本文案里写从哪儿开始、放多久）
function play(sound, vol) {
  try {
    const u = encodeURI(sound.src);
    if (!audio || src !== u) { audio = new Audio(u); src = u; }
    audio.volume = Math.max(0, Math.min(1, vol));
    audio.currentTime = sound.from || 0;
    audio.play().catch(() => {});
    clearTimeout(play.t);
    play.t = setTimeout(() => audio.pause(), (sound.len || 0.8) * 1000);
  } catch {}
}
