import { $, modal } from './ui.js';
import { theme } from './themes.js';
import { effectBuffer } from './effects.js';

const mixer = $('mixer'), music = $('music'), effects = $('effects');
let track = $('bgm'), spare = track.cloneNode();
spare.removeAttribute('id');
track.after(spare);
let sceneMusic='lobby', bookMusic, bookTimer, fading, retry;
const faders = new Map();
let ctx, gain, backing, cue, effectGain, owner, selected = 'lobby', unlocked = false;
const level = input => Number(input.value) / 100;
const cues = new Map();
let ending=false, transition;
// 音频会在浏览器缓存一天，换谱后让旧房间地址也能拿到新版。
const musicURL = name => '/music/'+name+'.mp3?v=2';

async function prepareCue(name) {
  if (cues.has(name)) return;
  cues.set(name,null);
  try {
    const response = await fetch(musicURL(name));
    if (!response.ok) throw Error('音乐暂不可用');
    cues.set(name,await ctx.decodeAudioData(await response.arrayBuffer()));
  } catch {
    // 网络慢时保留交互音效，不补播错过的短乐。下次恢复播放时重试。
    cues.delete(name);
  }
}

export function stopCue() {
  if (!cue) return;
  cue.onended = null;
  cue.envelope.gain.setTargetAtTime(0,ctx.currentTime,.022);
  cue.stop(ctx.currentTime+.12);
  cue = null;
  // 同一帧线索切到结案时，留出替换短乐的时间，避免底乐先抬高一下。
  backing.gain.setTargetAtTime(1,ctx.currentTime+.045,.13);
}

export function playCue(name) {
  stopCue();
  const buffer = cues.get(name);
  if (!buffer || ctx.state!=='running' || !level(music) || document.hidden) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.envelope=ctx.createGain();
  source.envelope.gain.value=name==='finale' ? .8 : 1;
  source.connect(source.envelope).connect(gain);
  source.onended = ()=>{
    if (cue!==source) return;
    cue = null;
    backing.gain.setTargetAtTime(1,ctx.currentTime,name==='finale' ? .38 : .13);
  };
  source.start();
  cue = source;
  backing.gain.cancelScheduledValues(ctx.currentTime);
  backing.gain.setTargetAtTime(.26,ctx.currentTime,.032);
  return buffer.duration;
}

// 结案分镜、印章和短乐共用同一条时间线。翻开汤底不改曲目。
export function beginEnding() {
  clearTimeout(bookTimer);
  bookMusic=null;
  sceneMusic=track.dataset.tune || sceneMusic;
  ending=true;
  if (backing) {
    backing.gain.cancelScheduledValues(ctx.currentTime);
    backing.gain.setTargetAtTime(.28,ctx.currentTime,.22);
  }
}

export function sealEnding() {
  if (!ending || transition) return;
  chime('finale');
  const duration=playCue('finale');
  if (!duration) return finishEnding(true);
  transition=setTimeout(()=>finishEnding(false),Math.max(0,duration-1.3)*1000);
}

export function finishEnding(skip) {
  if (!ending) return;
  clearTimeout(transition);
  transition=null;
  ending=false;
  sceneMusic='credits';
  if (skip) {
    stopCue();
    if (backing) backing.gain.setTargetAtTime(1,ctx.currentTime,.26);
  }
  play();
}

function closeMixer() {
  if (!owner) return;
  mixer.hidePopover?.();
  mixer.hidden = true;
  owner.setAttribute('aria-expanded','false');
  owner = null;
}
mixer.querySelector('button').onclick = ()=>{ owner?.focus(); closeMixer(); };
mixer.addEventListener('toggle',e=>{ if (e.newState==='closed' && !mixer.matches(':popover-open')) closeMixer(); });
modal.addEventListener('close',closeMixer);

function mix(player,amount) {
  if (gain) faders.get(player).gain.setTargetAtTime(amount,ctx.currentTime,.015);
  else player.volume = amount*level(music);
}

// 等新曲真正开始播放再淡出前一首。淡入期间若再换页，只保留最后的请求。
function crossfade() {
  track.removeAttribute('id');
  [track,spare]=[spare,track];
  track.id='bgm';
  const start=performance.now();
  function step(now) {
    const fraction=Math.min(1,Math.max(0,(now-start)/1300));
    mix(track,Math.sin(fraction*Math.PI/2));
    mix(spare,Math.cos(fraction*Math.PI/2));
    if (fraction<1) fading=requestAnimationFrame(step);
    else {
      fading=null;
      spare.pause();
      play();
    }
  }
  fading=requestAnimationFrame(step);
}

function startMusic(player,name) {
  if (player.dataset.tune!==name || player.error) {
    player.dataset.tune=name;
    player.src=musicURL(name);
  }
  if (!player.paused) return;
  player.play().then(()=>{
    if (player===spare && !fading && !player.paused && name===(bookMusic || sceneMusic)) crossfade();
  }).catch(e=>{
    if (e.name==='AbortError' || e.name==='NotAllowedError' || document.hidden || !level(music)) return;
    if (name===(bookMusic || sceneMusic)) {
      clearTimeout(retry);
      retry=setTimeout(play,3500);
    }
  });
}

function play() {
  const volume = level(music);
  clearTimeout(retry);
  if (!unlocked || !volume || document.hidden) {
    if (ending) return finishEnding(true);
    stopCue();
    cancelAnimationFrame(fading);
    fading=null;
    spare.pause();
    return track.pause();
  }
  if (gain) {
    gain.gain.setTargetAtTime(volume,ctx.currentTime,.04);
    prepareCue('critical');
    prepareCue('finale');
  }
  if (fading || ending) return;
  const name=bookMusic || sceneMusic;
  mix(track,1);
  mix(spare,0);
  if (track.paused || !track.dataset.tune || track.dataset.tune===name) {
    spare.pause();
    startMusic(track,name);
  } else {
    startMusic(spare,name);
  }
}

export function soundtrack(room) {
  finishEnding(true);
  stopCue();
  stopSignal();
  closeMixer();
  const name = room && theme(room);
  selected = !name || name==='paper' ? 'lobby' : name;
  clearTimeout(bookTimer);
  bookMusic=null;
  updateScore(room,true);
}

// 只根据公开幕次、已发线索和揭晓状态选择配乐。
export function updateScore(room,force=false) {
  if (ending && room?.revealed) return;
  const tense=room?.pages?.length>=3 || room?.sent.some(c=>c.important);
  const next=room?.revealed ? 'credits' : tense ? 'pursuit' : selected;
  if (!force && next===sceneMusic) return;
  sceneMusic=next;
  if (room?.revealed) {
    clearTimeout(bookTimer);
    bookMusic=null;
  }
  if (!unlocked && window.chrome?.webview) unlock();
  else play();
}

export function scoreBook(name) {
  clearTimeout(bookTimer);
  // 快速翻看、连续打开不同卷宗时不反复起奏。
  bookTimer=setTimeout(()=>{
    bookMusic=name;
    play();
  },name ? 230 : 0);
}

// 操作声和房间事件各占一路，翻页不会截断判定，追上进度会收掉旧判定。
const sounds = new Map(), active = new Map();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function stopSignal(channel='event') {
  const source=active.get(channel);
  if (!source) return;
  source.stop();
  active.delete(channel);
}

export function chime(kind,channel='event') {
  if (!effectGain || ctx.state!=='running' || !level(effects) || document.hidden) return;
  const voice=channel==='ui' && kind!=='send'?'lobby':selected;
  const instant=channel==='event' && reduced.matches;
  const key=voice+':'+kind+':'+instant;
  if (!sounds.has(key)) sounds.set(key,effectBuffer(ctx,kind,voice,instant));
  const source=ctx.createBufferSource();
  source.buffer=sounds.get(key);
  source.connect(effectGain);
  source.onended=()=>{ if (active.get(channel)===source) active.delete(channel); };
  stopSignal(channel);
  active.set(channel,source);
  source.start();
}

// 提交类操作等结果返回再响，阅读按钮和手势共用翻页回调。
const buttons = {
  random:'random',detail:'detail',import:'import',file:'file',settings:'settings',
  invite:'invite',roster:'roster',choose:'choose',chooseQ:'chooseQ',forQ:'forQ',
  notes:'notes',hints:'hints',manual:'manual',preview:'preview',truth:'truth',
  dossier:'dossier',evidence:'evidence',next:'next',back:'back',returnBook:'back',
  catchUp:'catchUp',advance:'confirm',reveal:'reveal',close:'closeRoom',leave:'leaveRoom',
  quit:'warn',exit:'leave',dismiss:'close',max:'max'
};
document.addEventListener('invalid',e=>{
  if (e.target.form?.querySelector(':invalid')===e.target) chime('error','ui');
},true);

function unlock() {
  if (!unlocked) {
    unlocked = true;
    if (window.AudioContext) {
      try {
        ctx = new AudioContext();
        effectGain = ctx.createGain();
        effectGain.gain.value = level(effects);
        effectGain.connect(ctx.destination);
        gain = ctx.createGain();
        gain.gain.value = level(music);
        backing = ctx.createGain();
        backing.connect(gain).connect(ctx.destination);
        for (const player of [track,spare]) {
          const fader=ctx.createGain();
          fader.gain.value=player===track?1:0;
          faders.set(player,fader);
          ctx.createMediaElementSource(player).connect(fader).connect(backing);
        }
      } catch { gain=null; }
    }
  }
  if (ctx?.state==='suspended') ctx.resume().catch(()=>{});
  if (track.paused || (!fading && track.dataset.tune!==(bookMusic || sceneMusic) && spare.paused)) play();
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) { stopSignal(); stopSignal('ui'); }
  play();
});
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && owner) {
    e.preventDefault();
    e.stopPropagation();
    owner.focus();
    closeMixer();
    chime('close','ui');
  } else if (!e.repeat) unlock();
},true);

document.addEventListener('click',e=>{
  unlock();
  if (mixer.contains(e.target)) {
    if (e.target.closest('button')) chime('close','ui');
    return;
  }
  const button = e.target.closest('.volume');
  const wasOpen = button && owner===button;
  closeMixer();
  if (button && !wasOpen) {
    owner = button;
    button.setAttribute('aria-expanded','true');
    (modal.open?modal:document.body).append(mixer);
    mixer.hidden=false;
    mixer.showPopover?.();
    music.focus({preventScroll:true});
  }
  const action=e.target.closest('button')?.dataset.act;
  const summary=e.target.closest('summary');
  if (button) chime(wasOpen?'close':'volume','ui');
  else if (summary) chime(summary.parentElement.open?'fold':'expand','ui');
  else if (buttons[action]) chime(buttons[action],'ui');
},true);

for (const input of [music,effects]) {
  const key = 'soup.volume.'+input.id;
  const saved = localStorage.getItem(key);
  if (saved!==null && /^([0-9]{1,2}|100)$/.test(saved)) input.value=saved;
  const display = () => $(input.id+'Value').value = input.value+'%';
  display();
  input.oninput = ()=>{
    display();
    if (input===music) play();
    else if (effectGain) {
      effectGain.gain.value=level(effects);
      if (!level(effects)) { stopSignal(); stopSignal('ui'); }
    }
    localStorage.setItem(key,input.value);
  };
}
effects.onchange = ()=>chime('demo','ui');
