const $ = id => document.getElementById(id);
const app = $('app'), modal = $('dialog');
const esc = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const paths = {
  check:'M4 13l5 5L21 5',aside:'M3 7h8q4 0 4 4v5h6m-4-4 4 4-4 4',
  plus:'M12 4v16M4 12h16', x:'M5 5l14 14M19 5L5 19', max:'M4 4h16v16H4z',
  dice:'M5 3h14l2 2v14l-2 2H5l-2-2V5z M8 8h.2M16 16h.2M12 12h.2M8 16h.2M16 8h.2',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  book:'M4 4h14a2 2 0 0 1 2 2v15H5a2 2 0 0 1-2-2V5zM3 17h17M8 4v13M12 9h4',
  stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  link:'M9 15l6-6M9 6l2-2a6 6 0 0 1 8 8l-2 2M15 18l-2 2a6 6 0 0 1-8-8l2-2',
  arrow:'M3 12h17m-7-7 7 7-7 7',send:'M3 3l19 9L3 21l3-9zM6 12h15',
  people:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 21v-2a7 6 0 0 1 14 0v2M17 5a4 4 0 0 1 0 7M19 15q3 1 3 6',
  bulb:'M9 18c0-4-5-5-4-10a7 7 0 0 1 14 0c1 5-4 6-4 10zM10 22h4M12 17v-5l3-3m-3 3L9 9',
  star:'M12 2l3 7 7 .5-5.5 5L18 22l-6-4-6 4 1.5-7.5-5.5-5L9 9z',
  chat:'M4 3h16q2 0 2 3v10q0 2-2 2H9l-6 4V6q0-3 1-3zM8 10h.1M12 10h.1M16 10h.1',
  copy:'M9 9h12v12H9zM4 15H3V3h12v1', back:'M20 12H4l7 7m-7-7 7-7',
  bolt:'M14 2L4 14h7l-1 8 10-13h-7z', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2'
};
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const btn = (action,label,cls='',attrs='') => `<button type="button" class="${cls}" data-act="${action}" ${attrs}>${label}</button>`;
const face = (n=3) => `<span class="face face${n}" aria-hidden="true"></span>`;
const art = n => `<div class="art cover${n}" aria-hidden="true"></div>`;
const brand = `<div class="brand">${face()}<div>龟探社<small>YES / NO PUZZLE</small></div></div>`;
const answers = ['是','否','无关'];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !reducedMotion.matches && !document.hidden;
let host = false, token, state = {}, room, view = '', tab = 'hints', focusQ, syncing, busy, toastTimer;
let invite = location.hash.slice(1);
history.replaceState(null,'', location.pathname);
function toast(text) {
  if (modal.open) modal.append($('toast'));
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').textContent = '',3000);
}
function dialog(title,body) {
  $('scene')?.remove();
  document.body.append($('toast'));
  modal.innerHTML = `<div class="dialog-head"><h2>${title}</h2>${btn('dismiss',icon('x'),'plain','aria-label="关闭"')}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener('close',()=>document.body.append($('toast')));
function header(actions='') {
  return `<header><div class="wrap bar">${brand}${actions}
    ${host ? `<span class="role">主持人</span>${window.chrome?.webview ? btn('max',icon('max'),'plain win','aria-label="最大化或还原"')+btn('quit',icon('x'),'plain win','aria-label="退出客户端"'):''}` : ''}
    </div></header>`;
}
async function api(cmd,body={}) {
  let res;
  try {
    res = await fetch('/api/'+cmd, {method:'POST', signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token || '')}, body:JSON.stringify(body)});
  } catch { throw new Error('连接中断，请检查主持端或穿透地址'); }
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('无法连接房间，请检查穿透服务');
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), {status:res.status});
  return data;
}
function joinPage() {
  view = 'join';
  app.innerHTML = `<main class="join wrap">
    <section class="join-art">${brand}<div class="flash"></div></section>
    <form id="join" class="fields">
      <div class="kicker">PLAYER PASS &nbsp; / &nbsp; 玩家通行证</div>
      <h1>加入推理局<span>！</span></h1>
      <label>你的昵称<input id="name" autocomplete="nickname" required maxlength="16" placeholder="取一个侦探代号" value="${esc(localStorage.getItem('name') || '')}"></label>
      <label>邀请码<input id="code" required autocomplete="off" autocapitalize="characters" maxlength="10" placeholder="输入 10 位邀请码" value="${esc(invite)}"></label>
      <button class="yellow wide">进入房间 ${icon('arrow')}</button>
      <small>请向主持人索取本局邀请链接或邀请码</small>
    </form></main>`;
}
function library() {
  view = 'library';
  app.innerHTML = header((room ? btn('back',icon('back')+'返回本局','plain') : '')+btn('settings',icon('link')+'联机设置','plain'))+
  `<main class="wrap library"><section class="hero panel">
    <div class="hero-art"></div><div class="flash"></div>
    <div class="hero-copy"><div class="ribbon">${icon('bolt')} 海龟汤推理社</div>
    <h1>今晚，喝哪碗汤<span>？</span></h1>
    <div class="actions">${btn('import',icon('plus')+'导入题包','dark')}${btn('random',icon('dice')+'随机抽题','light')}</div></div>
  </section>
  <div class="library-head"><h2>${icon('stack')} 我的汤库 <small>${state.library.length}</small></h2>
    <label class="search">${icon('search')}<input id="search" type="search" placeholder="搜索汤名、分类或难度" aria-label="搜索汤题"></label>
  </div><section id="shelf"></section></main>`;
  $('search').oninput = shelf;
  shelf();
}
function shelf() {
  const query = $('search').value.trim().toLowerCase();
  $('shelf').innerHTML = state.library.map((p,i) =>
    [p.title,p.tag,p.difficulty].some(s => s.toLowerCase().includes(query)) ?
    btn('detail',`<div class="frame">${art(p.cover)}<b class="no">NO. ${String(i+1).padStart(2,'0')}</b>${p.minutes?`<b class="duration">约 ${esc(p.minutes)} 分钟</b>`:''}</div>
    <div class="caption"><div><strong>${esc(p.title)}</strong>
    <div class="meta"><i class="level l${['入门','进阶','烧脑'].indexOf(p.difficulty)}"></i>${esc(p.difficulty)}<em></em>${esc(p.tag)}</div></div>
    <span class="go">${icon('arrow')}</span></div>`,'card panel',`data-index="${i}"`):'').join('') ||
    '<p>没有匹配的汤题，试试别的关键词。</p>';
}
function manual(p) {
  return `<div class="manual"><h3>人物关系</h3><p>${esc(p.cast)}</p><h3>时间线</h3><p>${esc(p.timeline)}</p>
    ${p.chapters.map((c,i)=>`<details><summary>第 ${i+1} 幕 · ${esc(c.title)}</summary>
    <p>${esc(c.page)}</p><p class="ruling">${esc(c.guide)}</p>
    ${p.clues.filter(k=>k.act===i+1).map(k=>`<p><b>${esc(k.point)}</b><br>可提示「${esc(k.text)}」</p>`).join('')}</details>`).join('')}
    <details><summary>完整汤底</summary><p>${esc(p.truth)}</p></details></div>`;
}
function detail(index) {
  const p = state.library[index];
  dialog(esc(p.title), `<div class="strip">${art(p.cover)}</div><div class="copy">
    <b>汤面 · ${esc(p.tag)} / ${esc(p.difficulty)}</b><p>${esc(p.surface)}</p>
    ${p.chapters ? `<details><summary>主持人手册 · ${p.chapters.length} 幕 / ${p.clues.length} 个推理点</summary>${manual(p)}</details>` :
    `<details><summary>主持人预览 · 汤底与 ${p.clues.length} 条线索</summary>
    <p>${esc(p.truth)}</p>${p.clues.map((c,i)=>`<p>${i+1}. ${esc(c.text)}</p>`).join('')}</details>`}
    ${btn('start',(room?'带原班玩家开下一局':'创建房间')+icon('arrow'),'yellow wide',`data-index="${index}"`)}
    </div>`);
}
function settings() {
  dialog('联机设置',`<form id="settings" class="fields">
    <p>把内网穿透的 HTTP 服务指向下面的玩家端口。主持人窗口不用映射。</p>
    <label>本机穿透目标<input readonly value="127.0.0.1:${state.port}"></label>
    <label>公网地址<input id="address" placeholder="https://你的穿透域名" maxlength="255" value="${esc(state.address)}"></label>
    <small>建议使用 HTTPS。留空时只生成在本机有效的试玩链接。</small>
    <button class="yellow">${room?'保存并查看邀请':'保存设置'}</button></form>`);
}
function inviteDialog() {
  dialog('邀请玩家',`<div class="copy invite">
    <p>${state.address ? '玩家扫码或打开链接即可加入' : '当前为本机试玩，跨设备加入请先配置公网地址。'}</p>
    <img src="${state.qr}" alt="玩家加入二维码"><div>邀请码</div>
    ${btn('code',room.code+icon('copy'),'plain code')}
    <input aria-label="邀请链接" readonly value="${esc(state.invite)}">
    <div class="actions">${btn('settings',icon('link')+'联机设置','light')}${btn('copy',icon('copy')+'复制链接','yellow')}</div></div>`);
}


const story = () => state.library.find(p => p.title === room.title);
function dossier() {
  dialog(esc(room.title), `<div class="copy"><h3>汤面</h3><p>${esc(room.surface)}</p>${room.pages.map((c,i)=>
    `<h3>第 ${i+1} 幕 · ${esc(c.title)}</h3><p>${esc(c.page)}</p>`).join('')}${btn('dismiss','继续推理','yellow wide')}</div>`);
}
function scene(opening) {
  if (!canAnimate() || host || modal.open || room.revealed ||
      document.activeElement.matches('input,textarea') || document.querySelector('.side.expanded')) return false;
  const chapter = room.pages?.at(-1);
  const label = chapter ? '第 '+room.pages.length+' 幕' : '案件开启';
  $('scene')?.remove();
  const el = document.createElement('div');
  el.id = 'scene';
  el.className = opening ? 'opening' : 'chapter';
  el.setAttribute('aria-hidden','true');
  el.innerHTML = `<div class="splash">
    <div class="shot">${art(room.cover)}</div>
    <div class="splash-copy"><span>${icon('bolt')}${label}</span>
      <strong>${esc(opening ? room.title : chapter.title)}</strong>
      <small>${opening ? esc(chapter?.title || room.tag) : '新材料已收入卷宗'}</small>
    </div></div>`;
  app.append(el);
  setTimeout(()=>el.remove(), opening ? 1900 : 1550);
  return true;
}
for (const event of ['pointerdown','keydown','wheel','visibilitychange']) {
  document.addEventListener(event,()=>$('scene')?.remove(),{passive:true});
}

function collect(from, tabId) {
  if (!canAnimate() || modal.open || !from?.animate) return;
  const target = $(tabId), to = target.getBoundingClientRect();
  const hit = () => target.animate([
    {transform:'scale(1)'},{transform:'scale(1.08)',background:'#ffe36e'},{transform:'scale(1)'}
  ],{duration:320});
  const box = from.getBoundingClientRect(), log = $('log').getBoundingClientRect();
  if (box.bottom < log.top || box.top > log.bottom) return hit();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  const dx = to.x + to.width/2 - x, dy = to.y + to.height/2 - y;
  const chip = document.createElement('span');
  chip.className = 'collect';
  chip.innerHTML = icon(tabId === 'notes' ? 'star' : 'bulb');
  app.append(chip);
  const flight = chip.animate([
    {transform:`translate(${x}px,${y}px) scale(.5) rotate(-35deg)`},
    {transform:`translate(${x+dx*.38+30}px,${Math.max(24,y+dy*.38-68)}px) scale(1.2) rotate(12deg)`,offset:.38},
    {transform:`translate(${x+dx}px,${y+dy}px) scale(.4) rotate(35deg)`}
  ],{duration:590,easing:'cubic-bezier(.24,.55,.42,1)'});
  flight.onfinish = () => {
    chip.remove();
    if (target.isConnected && canAnimate()) hit();
  };
}

function roomPage() {
  view = 'room';
  tab = 'hints';
  focusQ = null;
  const controls = host ? btn('invite', icon('people')+'邀请玩家','yellow small') + btn('close','结束房间','plain danger') :
    `<span class="player-name">${esc(room.me)}</span>`+btn('leave','离开','plain');
  app.innerHTML = header(controls) + `<main class="wrap table">
    <aside class="case panel"><div class="strip">${art(room.cover)}</div>
      <div class="case-copy"><div class="kicker">汤面 &nbsp; / &nbsp; ${esc(room.tag)}</div>
      <h2>${esc(room.title)}</h2><div id="act"></div><p>${esc(room.surface)}</p>
      <div id="evidence"></div>
      <div id="truth"></div>
      <details class="players"><summary id="count"></summary><p id="roster"></p></details>
      </div></aside>
    <section class="chat panel">
      <div class="chat-head"><h2>${icon('chat')} 推理现场</h2><small id="stats"></small></div>
      <div id="log" role="log" aria-live="polite"></div>
      <div id="bottom"></div>
    </section>
    <aside class="side panel"><div class="tabs">${btn('hints',icon('bulb')+'线索 <b id="num"></b>','plain','id="hints"')}${btn('notes',icon('book')+'笔记本','plain','id="notes"')}</div>
      <div id="clues"></div>
      <div id="pad" hidden><label>私人笔记 · 仅保存在此设备<textarea id="note" placeholder="记录推理，或点问题旁的星号摘录问答…" maxlength="12000"></textarea></label>
        <div id="saved"></div></div>
    </aside></main>`;
  $('note').value = host ? room.note : localStorage.getItem(noteKey()) || '';
  $('note').oninput = saveNote;
  update();
}
const noteKey = () => 'note:'+room.id+':'+room.me;
let noteTimer;
function saveNote() {
  if (host) {
    const id = room.id, text = $('note').value, saved = $('saved');
    saved.textContent = '保存中…';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(async()=>{
      try {
        await api('note',{id,text});
        saved.textContent = '已保存到本局存档';
      } catch { saved.textContent = '未能保存，请复制笔记'; }
    },250);
    return;
  }
  try {
    localStorage.setItem(noteKey(),$('note').value);
    $('saved').textContent = '已自动保存到本机';
  } catch { $('saved').textContent = '无法保存，请先复制笔记'; }
}
function changeTab(name) {
  tab = name;
  $('pad').hidden = name !== 'notes';
  $('clues').hidden = name !== 'hints';
  for (const id of ['notes','hints']) $(id).setAttribute('aria-pressed',id === name);
}
function update(old) {
  const qs = room.questions, pending = qs.filter(q => !q.answer);
  const ended = room.revealed;
  if (room.pages && (!old || old.pages.length !== room.pages.length)) {
    const c = room.pages.at(-1);
    $('act').innerHTML = btn('dossier',icon('book')+'第 '+room.pages.length+' 幕 · 看卷宗','small yellow')+
      (host?btn('manual','主持手册','small light'):'');
    $('evidence').innerHTML = `<h3>${esc(c.title)}</h3><p>${esc(c.page)}</p>`;
    if (old && !ended) {
      document.querySelector('.case').scrollTop = 0;
      if (!scene(false)) toast('新材料已公开 · '+c.title+'，点「看卷宗」阅读');
    }
  }
  $('count').textContent = '本局玩家 · '+room.players.length+' 人';
  $('roster').textContent = room.players.join('、') || '还没有玩家加入';
  $('stats').textContent = ended ? '已揭晓' : qs.length+' 问 · '+pending.length+' 待答';
  if (!old || ended !== old.revealed) {
    $('truth').innerHTML = host || ended ?
      `<details class="secret" ${ended?'open':''}><summary>${ended?'汤底揭晓':'查看汤底 · 仅主持人'}</summary><p>${esc(room.truth)}</p></details>`:'';
    if (host) $('bottom').innerHTML = ended ? btn('next','选下一碗汤'+icon('arrow'),'yellow') :
      `<small>回答后，可在右侧发放线索</small>${btn('reveal','揭晓汤底','dark small')}`;
    else $('bottom').innerHTML = ended ? btn('truth','查看汤底','yellow wide') :
      `<form id="ask"><input id="question" maxlength="120" autocomplete="off" required aria-label="提出问题" placeholder="问一个能用是或否回答的问题…"><button class="yellow" aria-label="发送问题">${icon('send')}</button></form>`;
    if (ended && old) showTruth(true);
  }
  if (!host && !ended) {
    const waiting = pending.some(q => q.pc === room.me);
    $('question').disabled = waiting;
    $('question').placeholder = waiting?'等待主持人回答…':'问一个能用是或否回答的问题…';
    $('ask').querySelector('button').disabled = waiting;
  }
  const log = $('log');
  const nearEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 85;
  const fresh = old && !ended && canAnimate();
  const newHints = fresh ? room.sent.slice(old.sent.length) : [];
  if (!qs.length && (!old || old.revealed !== ended)) log.innerHTML = `<div class="empty"><div class="detective">${face()}</div><b>${ended?'本局已揭晓':host?'等候侦探们提问…':'从第一个问题开始吧！'}</b>${host&&!ended ? btn('invite','邀请朋友加入','light small') : ''}</div>`;
  if (qs.length) {
    log.querySelector('.empty')?.remove();
    for (const q of qs) {
      const sent = room.sent.filter(c=>c.qid===q.qid);
      let el = $('q'+q.qid);
      const key = [q.answer,sent.length,ended].join('-');
      if (el?.dataset.key === key) continue;
      if (!el) {
        el = document.createElement('article');
        el.id = 'q'+q.qid;
        if (fresh) el.className = room.me===q.pc ? 'mine' : 'incoming';
        log.append(el);
      }
      el.dataset.key = key;
      const reaction = fresh && q.answer && !old.questions[q.qid-1]?.answer;
      const type = answers.indexOf(q.answer);
      const attr = `data-q="${q.qid}"`;
      el.innerHTML = `<div class="who">#${q.qid}　${esc(q.pc)}${q.pc===room.me?' · 我':''}
        ${btn('mark',icon('star'),'plain mark',attr+' aria-label="摘录到笔记本" title="摘录到笔记本"')}</div>
        <div class="bubble">${esc(q.text)}</div>
        ${q.answer ? `<div class="response r${type}${reaction?' react':''}">${host&&!ended?btn('forQ','关联线索','plain small',attr):''}
          <strong class="ans a${type}">${icon(['check','x','aside'][type])}${q.answer}</strong>${face(type)}</div>` :
          host&&!ended ? `<div class="reply">${answers.map((a,i)=>btn('answer',a,'a'+i,attr+` data-index="${i}"`)).join('')}</div>` :
          ended ? '<small>未回答</small>' : '<small class="pending">等待回答<i></i><i></i><i></i></small>'}
        ${sent.map(c=>`<div class="hint${newHints.includes(c)?' found':''}">${icon('bulb')} ${esc(c.text)}</div>`).join('')}`;
    }
    if (nearEnd || !old || (qs.length > old.questions.length && qs.at(-1).pc === room.me)) log.scrollTop = log.scrollHeight;
  }
  if (!old || old.pages?.length !== room.pages?.length || old.cleared?.length !== room.cleared?.length ||
      old.sent.length !== room.sent.length || old.questions.length !== qs.length ||
      old.revealed !== ended || old.questions.some((q,i)=>q.answer!==qs[i].answer)) hints();
  changeTab(tab);
  if (old && old.sent.length < room.sent.length) {
    const last = room.sent.at(-1);
    if (!host && newHints.length) collect($('q'+last.qid).querySelector('.hint:last-child svg'),'hints');
    toast('新线索！关联问题 #'+last.qid);
  }
}
function hints() {
  const done = room.questions.filter(q=>q.answer).reverse();
  const q = done.find(x=>x.qid===focusQ) || done[0];
  let html = '';
  if (host && !room.revealed) {
    const act = room.pages?.length;
    if (act) {
      const p = story(), c = p.chapters[act-1];
      html = `<div class="stage"><strong>第 ${act} / ${p.chapters.length} 幕 · ${esc(c.title)}</strong>
        <small>已推理 ${room.cleared.length} / ${room.clues.length}　仅主持人可见</small>
        <details><summary>本幕回答依据</summary><p>${esc(c.guide)}</p></details>
        ${act < p.chapters.length ? btn('advance','公开下一幕 '+icon('arrow'),'small yellow wide'):''}</div>`;
    }
    html += q ? `<label>关联已回答的问题<select id="related">${done.map(x=>`<option value="${x.qid}" ${x===q?'selected':''}>#${x.qid} ${esc(x.text)}</option>`).join('')}</select></label>` :
      '<small>回答问题后，可挑选线索发给全体玩家。</small>';
    const available = room.clues.map((c,i)=>({c,i})).filter(({c})=>!act || c.act<=act);
    const cards = list => list.map(({c,i})=>{
      const sent = room.sent.find(s=>s.index===i);
      const checked = room.cleared.includes(i);
      const match = !checked && !sent && q && c.keys.some(k => q.text.toLowerCase().includes(k.toLowerCase()));
      return `<section class="clue ${match?'match':''}">${act?btn('point',(checked?'☑ ':'☐ ')+esc(c.point),'plain point',`data-index="${i}" aria-pressed="${checked}"`):''}
        <b>线索 ${i+1} ${match?'· 推荐':''}</b><p>${esc(c.text)}</p>
        ${sent ? `<small>已发给全体 · #${sent.qid}</small>` : q ? btn('hint','发送给全体','light small',`data-index="${i}" data-q="${q.qid}"`):''}</section>`;
    }).join('');
    html += cards(available.filter(({c})=>!act || c.act===act)) || '<p>暂无预设线索。</p>';
    if (act>1) html += `<details><summary>回看前几幕线索</summary>${cards(available.filter(({c})=>c.act<act))}</details>`;
  } else {
    html = room.sent.map(c=>`<section class="clue match"><b>问题 #${c.qid}</b><p>${esc(room.questions.find(q=>q.qid===c.qid).text)}</p><strong>${esc(c.text)}</strong></section>`).join('') ||
      `<div class="empty">${icon('bulb')}主持人发出的线索会出现在这里</div>`;
  }
  $('num').textContent = room.sent.length;
  $('clues').innerHTML = html;
  if ($('related')) $('related').onchange = e => { focusQ = Number(e.target.value); hints(); };
}
function showTruth(first=false) {
  dialog('汤底揭晓',`<div class="strip verdict${first?' finale':''}">${art(room.cover)}<b>真相大白</b></div><div class="copy"><h2>${esc(room.title)}</h2><p>${esc(room.truth)}</p>
    ${btn('dismiss','回顾问答','yellow wide')}</div>`);
}


async function sync(force=false) {
  if (syncing) {
    await syncing;
    if (!force) return;
  }
  if (!token) return;
  const who = token;
  syncing = api('state',{version:state.version}).then(data => {
    if (who !== token) return;
    $('status').textContent = '';
    if (!('room' in data)) return;
    const old = room;
    state = data;
    room = data.room;
    if (!room) library();
    else if (old?.id !== room.id) {
      const entering = view === 'join' || !!old;
      modal.close();
      roomPage();
      if (entering) scene(true);
    } else if (view === 'room') update(old);
  }).catch(e=>{
    if (who !== token) return;
    if (!host && e.status === 401) {
      leave();
      toast(e.message);
    } else $('status').textContent = e.status===401?'请重新启动客户端':'连接中断，正在重试…';
  }).finally(()=> syncing = null);
  await syncing;
}
function leave() {
  modal.close();
  localStorage.removeItem('player');
  invite = '';
  token = null;
  state = {};
  room = null;
  $('status').textContent = '';
  joinPage();
}
async function action(cmd,body={}) {
  const result = await api(cmd,{id:room?.id ?? null,...body});
  modal.close();
  await sync(true);
  return result;
}
async function task(fn) {
  if (busy) return;
  busy = true;
  try { await fn(); }
  catch (e) { toast(e.message); }
  finally { busy = false; }
}
function confirmAction(cmd,title,text) {
  dialog(title,`<div class="copy"><p>${text}</p><div class="actions">${btn('dismiss','取消','light')}${btn(cmd,'确认','yellow')}</div></div>`);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('已复制'); }
  catch { modal.querySelector('input')?.select(); toast('请手动复制邀请信息'); }
}
document.addEventListener('click',event=>{
  if (event.target.matches('.side')) event.target.classList.remove('expanded');
  const button = event.target.closest('button[data-act]');
  if (!button) return;
  const {act,index,q} = button.dataset;
  const i = Number(index), qid = Number(q);
  task(async ()=>{
    switch (act) {
      case 'max': return window.chrome.webview.postMessage('max');
      case 'quit': return confirmAction('exit','退出客户端？','进度将保留，玩家暂时断开。重新启动后可继续。');
      case 'exit': return window.chrome.webview.postMessage('quit');
      case 'dismiss': return modal.close();
      case 'random': return detail(Math.floor(Math.random()*state.library.length));
      case 'detail': return detail(i);
      case 'import': return dialog('导入定制题包',`<div class="copy"><p>选择为视频制作的 JSON 题包。每包最多 50 道题，文件小于 1 MB。题名重复时整包不导入。</p>${btn('file',icon('plus')+'选择题包','yellow wide')}</div>`);
      case 'file': return $('file').click();
      case 'settings': return settings();
      case 'copy': return copy(state.invite);
      case 'code': return copy(room.code);
      case 'start': {
        const first = !room;
        await action('start',{index:i});
        if (first && room) inviteDialog();
        return;
      }
      case 'invite': return inviteDialog();
      case 'manual': return dialog('主持人手册',`<div class="copy">${manual(story())}</div>`);
      case 'dossier': return dossier();
      case 'point': return action('point',{index:i,done:!room.cleared.includes(i)});
      case 'advance': {
        const c = story().chapters[room.pages.length];
        return confirmAction('publish','公开「'+esc(c.title)+'」？',esc(c.page)+'\n\n确认后全体玩家都能阅读这一幕。');
      }
      case 'publish': return action('advance',{act:room.pages.length});
      case 'leave': return confirmAction('leaveNow','离开房间？','本机笔记保留，重新加入时需要邀请信息。');
      case 'leaveNow':
        await api('leave');
        return leave();
      case 'close': return confirmAction('endNow','结束房间？','所有玩家将退出，邀请码和本局问答失效。想继续和大家玩，可以揭晓后选择下一题。');
      case 'endNow': return action('close');
      case 'reveal': return confirmAction('show','向全体揭晓汤底？','揭晓后本局将停止提问，所有玩家都能看到真相。');
      case 'show': return action('reveal');
      case 'truth': return showTruth();
      case 'next': return library();
      case 'back': return roomPage();
      case 'answer':
        focusQ = qid;
        await action('answer',{qid,answer:answers[i]});
        return changeTab('hints');
      case 'forQ':
        focusQ = qid;
        hints();
        changeTab('hints');
        return $('related')?.focus();
      case 'hint': return action('hint',{index:i,qid});
      case 'notes': case 'hints': {
        const side = button.closest('.side');
        side.classList.toggle('expanded',act !== tab || !side.classList.contains('expanded'));
        return changeTab(act);
      }
      case 'mark': {
        const item = room.questions.find(x=>x.qid===qid);
        const line = `#${qid} ${item.text}　${item.answer || '待回答'}\n`;
        if (!$('note').value.includes(line)) {
          $('note').value += ($('note').value && !$('note').value.endsWith('\n') ? '\n':'') + line;
          saveNote();
        }
        changeTab('notes');
        $('pad').closest('.side').classList.add('expanded');
        collect(button,'notes');
        $('note').scrollTop = $('note').scrollHeight;
        return toast('已摘录至笔记本');
      }
    }
  });
});
$('file').onchange = () => task(async()=>{
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  if (file.size > 1000000) throw new Error('题包超过 1 MB');
  let pack;
  try { pack = JSON.parse(await file.text()); } catch { throw new Error('请使用 UTF-8 编码的 JSON 题包'); }
  const result = await action('import',{pack});
  if (room) library();
  toast('已导入 '+result.imported+' 道题');
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  task(async()=>{
    if (event.target.id === 'join') {
      const code = $('code').value.trim().toUpperCase(), name = $('name').value.trim();
      const result = await api('join',{code,name});
      token = result.token;
      localStorage.setItem('name',name);
      localStorage.setItem('player',JSON.stringify({token,code}));
      invite = code;
      await sync(true);
    } else if (event.target.id === 'settings') {
      await action('address',{address:$('address').value.trim()});
      if (room) inviteDialog();
      else toast('联机设置已保存');
    } else if (event.target.id === 'ask') {
      const input = $('question');
      if (canAnimate()) event.target.querySelector('svg').animate?.([
        {transform:'translateX(-4px)'},{transform:'translate(14px,-9px) rotate(-25deg)',opacity:0}
      ],{duration:320,easing:'ease-in'});
      await action('ask',{text:input.value});
      input.value = '';
    }
  });
});
async function init() {
  if (invite.startsWith('desktop=')) {
    token = (await api('login',{ticket:invite.slice(8)})).token;
    invite = '';
    sessionStorage.setItem('desktop',token);
  }
  token = sessionStorage.getItem('desktop');
  host = !!token;
  if (!host) {
    if (!/^[A-F0-9]{10}$/i.test(invite)) invite = '';
    const previous = JSON.parse(localStorage.getItem('player') || 'null');
    if (!invite || previous?.code === invite) token = previous?.token;
    if (!token) joinPage();
  }
  await sync();
  setInterval(()=>{ if (token && !document.hidden && !busy) sync(); },1300);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) sync(); });
}
window.addEventListener('hashchange',()=>{
  if (!host && !token && /^#[A-F0-9]{10}$/i.test(location.hash)) {
    invite = location.hash.slice(1);
    history.replaceState(null,'',location.pathname);
    joinPage();
  }
});
init().catch(e=>{ app.textContent = e.message; });
