import { $, app, modal, esc, icon, btn, art, header, dialog, confirmAction, toast, answers, seats, online } from './ui.js';
import { state, room, action } from './connection.js';
import { readBook } from './reader.js';
import { changeTab } from './notes.js';
import { soundtrack, chime } from './audio.js';

const story = () => state.library.find(p => p.title === room.title);
let focusQ;

const addressInput = id => `<input id="${id}" name="address" aria-label="公网地址" inputmode="url" autocomplete="off" spellcheck="false"
  placeholder="粘贴穿透地址，自动生成邀请码" maxlength="255" value="${esc(state.address)}">`;

function lobby() {
  if (!room) return `<form id="quickInvite" class="box-office panel">
    <div><h2>${icon('link')}联机开房</h2><small>映射到 127.0.0.1:${state.port}</small></div>
    ${addressInput('tunnel')}
    <button class="yellow">${icon('people')}开等候室</button>
  </form>`;
  if (!room.waiting) return '';
  return `<section class="box-office panel">
    <div><h2>${icon('people')}等候室</h2><small>在线 <b data-online>${online(room)}</b> · 入席 <b data-joined>${room.players.length}</b> 人</small></div>
    <div id="seats" aria-live="polite">${seats(room)}</div>
    <div class="actions">${btn('invite',icon('link')+'邀请玩家','yellow small')}${btn('close','解散房间','plain danger small')}</div>
  </section>${room.paused?`<section class="panel resume"><strong>${esc(room.paused.title)} · 第 ${room.paused.act} 幕</strong>${btn('back',room.paused.revealed?'返回复盘':'继续原局','yellow small')}</section>`:''}`;
}

export function library() {
  soundtrack();
  app.innerHTML = header(true, (room && !room.waiting ? btn('back',icon('back')+'返回本局','plain') : '')+btn('settings',icon('link')+'联机设置','plain'))+
  `<main class="wrap library"><section class="hero panel">
    <div class="hero-art"></div><div class="flash"></div>
    <div class="hero-copy"><div class="ribbon">${icon('bolt')} 真人主持 · 问答推理</div>
    <h1>今晚，放映哪一案<span>？</span></h1>
    <div class="actions">${btn('import',icon('plus')+'导入题包','dark')}${state.library.length?btn('random',icon('dice')+'随机抽题','light'):''}</div></div>
  </section>
  ${lobby()}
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
    btn('detail',`<div class="frame">${art(p)}<b class="no">NO. ${String(i+1).padStart(2,'0')}</b><b class="duration">${p.chapters?.length || 1} 幕 · 基准 ${p.scoreBase} 问</b></div>
    <div class="caption"><div><strong>${esc(p.title)}</strong>
    <div class="meta"><i class="level l${['入门','进阶','烧脑'].indexOf(p.difficulty)}"></i>${esc(p.difficulty)}<em></em>${esc(p.tag)}</div></div>
    <span class="go">${icon('arrow')}</span></div>`,'card panel',`data-index="${i}"`):'').join('') ||
    (state.library.length?'<p>没有匹配的汤题，试试别的关键词。</p>':'<p>请先导入题包，再选择剧本。</p>');
}

function manual(p, index) {
  const sections = [{tab:'汤面',title:p.title,text:p.surface}];
  if (p.chapters) {
    sections.push({tab:'人物',title:'人物关系',text:p.cast}, {tab:'时间线',title:'时间线',text:p.timeline});
    p.chapters.forEach((c,i) => {
      const clues = p.clues.filter(k=>k.act===i+1).map(k=>k.point+'\n可提示「'+k.text+'」');
      sections.push({tab:'第'+(i+1)+'幕',title:c.title,text:[c.page,'回答依据与追问\n'+c.guide,...clues].join('\n\n')});
    });
  } else if (p.clues.length) {
    sections.push({tab:'线索',title:'预设线索',text:p.clues.map(c=>c.text).join('\n\n')});
  }
  sections.push({tab:'汤底',title:'完整汤底',text:p.truth});
  if (p.endings) sections.push({tab:'反轮',title:'第一结局',text:p.endings.reverse},{tab:'正轮',title:'第二结局',text:p.endings.normal});
  const preview = index!==undefined;
  readBook('主持人手册',sections,{kind:'manual',start:!preview && p.chapters ? room.pages.length+2 : 0,
    finish:preview?'返回选题':'回到本局',back:preview?()=>detail(index):null});
}

function detail(index, drawn=false) {
  const p = state.library[index];
  const banner = `<div class="strip preview${drawn?' drawn':''}">${art(p)}${drawn?icon('dice'):''}</div>`;
  const attr = `data-index="${index}"`;
  const actions = `<div class="actions">
    ${btn('preview',icon('book')+'主持人手册','light small',attr)}
    ${btn('start',(room?.waiting?'全员开场':room?'带原班玩家开下一局':'创建房间')+icon('arrow'),'yellow small',attr)}
  </div>`;
  readBook(p.title,[{title:'汤面 · '+p.tag+' / '+p.difficulty,text:p.surface}],{banner,kind:'selection',actions});
}

function settings() {
  dialog('联机设置',`<form id="settings" class="fields">
    <p>只映射下面的玩家端口。粘贴穿透地址，自动生成邀请。</p>
    <label>本机穿透目标<input readonly value="127.0.0.1:${state.port}"></label>
    <label>公网地址${addressInput('address')}</label>
    <small>公网地址默认 HTTPS，本机和私网地址默认 HTTP。若穿透仅支持 HTTP，请写全 http://。留空恢复本机试玩。</small>
    <button class="yellow">${room?'保存并查看邀请':'保存设置'}</button></form>`);
}

function inviteDialog() {
  dialog(room.waiting?'等候室已开放':'邀请玩家',`<div class="copy invite">
    ${room.waiting?`<strong class="ribbon">${icon('people')}已入席 <b data-joined>${room.players.length}</b> 人</strong>`:''}
    <p>${!state.address?'当前为本机试玩，跨设备加入请先配置公网地址。':room.waiting?'扫码或打开链接先入席，选案后自动开场。':'玩家扫码或打开链接即可加入'}</p>
    <img src="${state.qr}" alt="玩家加入二维码"><div>邀请码</div>
    ${btn('code',room.code+icon('copy'),'plain code')}
    <input aria-label="邀请链接" readonly value="${esc(state.invite)}">
    ${state.address?'<small>本地目标 127.0.0.1:'+state.port+' · 自动 HTTPS 隧道请用 https://</small>':''}
    <div class="actions">${btn('settings',icon('link')+'联机设置','light')}${btn('copy',icon('copy')+'复制链接','yellow')}</div>
    ${room.waiting?btn('dismiss','去选案'+icon('arrow'),'dark wide'):''}</div>`);
}

export function hostHints(reset = false) {
  if (reset) focusQ = null;
  const done = room.questions.filter(q=>q.answer).reverse();
  const q = done.find(x=>x.qid===focusQ) || done[0];
  let html = '';
  const act = room.pages?.length;
  if (act) {
    const p = story(), c = p.chapters[act-1];
    html = `<div class="stage"><strong>第 ${act} / ${p.chapters.length} 幕 · ${esc(c.title)}</strong>
      <small>已推理 ${room.cleared.length} / ${room.clues.length}　仅主持人可见</small>
      <small>点下方星号标记进度，玩家看不到标记。</small>
      <details><summary>本幕回答依据</summary><p>${esc(c.guide)}</p></details>
      ${act < p.chapters.length ? btn('advance','公开下一幕 '+icon('arrow'),'small yellow wide'):''}</div>`;
  }
  html += q ? `<div class="related"><b>关联已回答的问题</b>
    ${btn('choose',`<span>#${q.qid}　${esc(q.text)}</span>`+icon('stack'),'light',`id="related" value="${q.qid}" aria-haspopup="dialog"`)}
    <small>两种线索都发给全体，每条只能发一次。</small></div>` :
    '<small>回答问题后，可挑选线索发给全体玩家。</small>';
  const available = room.clues.map((c,i)=>({c,i})).filter(({c})=>!act || c.act<=act);
  const cards = list => list.map(({c,i})=>{
    const sent = room.sent.find(s=>s.index===i);
    const checked = room.cleared.includes(i);
    const match = !checked && !sent && q && c.keys.some(k => q.text.toLowerCase().includes(k.toLowerCase()));
    const target = q ? `data-index="${i}" data-q="${q.qid}"` : '';
    return `<section class="clue ${match?'match':''}">${act?btn('point',icon(checked?'check':'star')+esc(c.point),'plain point',`data-index="${i}" aria-pressed="${checked}"`):''}
      <b>线索 ${i+1} ${match?'· 推荐':''}</b><p>${esc(c.text)}</p>
      ${sent ? `<small>${sent.important?'关键线索 · ':''}已发给全体 · #${sent.qid}</small>` : q ?
        `<div class="hint-send" role="group" aria-label="发给全体">
          ${btn('hint','<span>'+icon('send')+'发普通</span><small>问答区显示</small>','light small',target)}
          ${btn('keyHint','<span>'+icon('bolt')+'发关键</span><small>优先特写</small>','dark small',target)}
        </div>` : ''}</section>`;
  }).join('');
  html += cards(available.filter(({c})=>!act || c.act===act)) || '<p>暂无预设线索。</p>';
  if (act>1) html += `<details><summary>回看前几幕线索</summary>${cards(available.filter(({c})=>c.act<act))}</details>`;
  $('clues').innerHTML = html;
}

function chooseQuestion() {
  const active = Number($('related').value);
  const options = room.questions.filter(q=>q.answer).reverse().map(q =>
    btn('chooseQ',`<span>#${q.qid} · ${esc(q.pc)}<br>${esc(q.text)}</span><b>${esc(q.answer)}</b>`,
      'light choice',`data-q="${q.qid}" aria-pressed="${q.qid===active}"`)).join('');
  dialog('关联问题',`<div class="copy choices">${options}</div>`);
  modal.querySelector('[aria-pressed=true]')?.focus();
}

async function copy(text,code=false) {
  try {
    await navigator.clipboard.writeText(text);
    chime(code?'code':'copy','ui');
    toast(code?'邀请码已复制':'邀请链接已复制');
  } catch {
    chime('error','ui');
    if (!code) modal.querySelector('input')?.select();
    toast(code?'请手动抄下邀请码':'请手动复制邀请链接');
  }
}

export async function hostClick(act, i, qid, seat) {
  switch (act) {
    case 'max': return window.chrome.webview.postMessage('max');
    case 'quit': return confirmAction('exit','退出客户端？','进度将保留，玩家暂时断开。重新启动后可继续。');
    case 'exit': return window.chrome.webview.postMessage('quit');
    case 'random': return detail(Math.floor(Math.random()*state.library.length),true);
    case 'detail': return detail(i);
    case 'import': return dialog('导入定制题包',`<div class="copy unpack">${icon('stack')}<p>选择为视频制作的 JSON 题包。每包最多 50 道题，文件小于 1 MB。题名重复时整包不导入。</p>${btn('file',icon('plus')+'选择题包','yellow wide')}</div>`);
    case 'file': return $('file').click();
    case 'settings': return settings();
    case 'copy': return copy(state.invite);
    case 'code': return copy(room.code,true);
    case 'start':
      if (room?.paused && !room.paused.revealed) return dialog('结束暂停中的剧本？',`<div class="copy"><p>改玩《${esc(state.library[i].title)}》将结束《${esc(room.paused.title)}》，原局无法继续。玩家和邀请码保留。</p><div class="actions">${btn('dismiss','取消','light')}${btn('replace','确认换本','yellow','data-index="'+i+'"')}</div></div>`);
    case 'replace': {
      const first = !room;
      await action('start',{index:i,replace:act==='replace'});
      chime('start','ui');
      if (first && room) inviteDialog();
      return;
    }
    case 'invite': return inviteDialog();
    case 'manual': return manual(story());
    case 'preview': return manual(state.library[i],i);
    case 'choose': return chooseQuestion();
    case 'chooseQ':
      modal.close();
      focusQ = qid;
      hostHints();
      return $('related').focus();
    case 'point': {
      const done=!room.cleared.includes(i);
      await action('point',{index:i,done});
      return chime(done?'point':'unpoint','ui');
    }
    case 'advance': {
      const c = story().chapters[room.pages.length];
      return confirmAction('publish','公开「'+esc(c.title)+'」？',esc(c.page)+'\n\n确认后全体玩家都能阅读这一幕。');
    }
    case 'publish': return action('advance',{act:room.pages.length});
    case 'kick': {
      const name = room.players[room.seatIds.indexOf(seat)];
      if (!name) return toast('该玩家已离开');
      return dialog('移出玩家？',`<div class="copy"><p>移出「${esc(name)}」并释放座位？问答保留，对方可以用原链接重新加入。</p><div class="actions">${btn('dismiss','取消','light')}${btn('kickNow','确认移出','yellow','data-seat="'+seat+'"')}</div></div>`);
    }
    case 'kickNow': return action('kick',{seat});
    case 'pause': return confirmAction('pauseNow','全员回等候室？','原局进度、笔记和邀请码都会保留，大家可以继续原局或换本。');
    case 'pauseNow': case 'next': return action('pause',{note:$('note').value});
    case 'resume': return action('resume');
    case 'close': return confirmAction('endNow','解散房间？','所有玩家将退出，原局无法继续，邀请码和链接失效。');
    case 'endNow':
      await action('close');
      return chime('endNow','ui');
    case 'reveal': case 'early': {
      if (act==='reveal' && room.phase) return dialog('选择结局',`<div class="copy"><p>当前为${room.phase}轮。请确认全队已投降。</p>
        ${btn('reverse','反轮 · 第一结局','wide '+(room.phase==='反'?'yellow':'light'))}
        ${btn('normal','正轮 · 第二结局','wide '+(room.phase==='正'?'yellow':'light'))}
        ${btn('early','提前揭晓 · 只公开汤底','wide light')}</div>`);
      const left = room.clues.filter((c,i)=>c.point && !room.cleared.includes(i));
      const pending = left.length ? '<p class="unresolved">未勾选的推理点 · '+left.length+'</p><ul>'+
        left.map(c=>'<li>'+esc(c.point)+'</li>').join('')+'</ul>' : '';
      return dialog('向全体揭晓汤底？',`<div class="copy"><p>揭晓后停止提问。全队提问越少分数越高，基准 ${story().scoreBase} 问得 80 分。未解开不计分。</p>
        ${pending}<div class="actions">${btn('dismiss','取消','light')}${btn('unsolved','未解开','light')}${btn('show','已猜中','yellow')}</div></div>`);
    }
    case 'show': case 'unsolved': return action('reveal',{solved:act==='show'});
    case 'reverse': case 'normal': return action('reveal',{ending:act});
    case 'answer':
      focusQ = qid;
      await action('answer',{qid,answer:answers[i]});
      return changeTab('hints');
    case 'forQ':
      focusQ = qid;
      hostHints();
      changeTab('hints');
      return $('related')?.focus();
    case 'hint': case 'keyHint': return action('hint',{index:i,qid,important:act==='keyHint'});
  }
}

export async function saveSettings(form) {
  const address = form.elements.address.value.trim();
  if (!address && form.id==='quickInvite') {
    form.elements.address.focus();
    return toast('请先粘贴穿透地址');
  }
  await action('address',{address});
  chime('saved','ui');
  if (room) inviteDialog();
  else toast('联机设置已保存');
}

export async function importFile() {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  if (file.size > 1000000) throw new Error('题包超过 1 MB');
  let pack;
  try { pack = JSON.parse(await file.text()); } catch { throw new Error('请使用 UTF-8 编码的 JSON 题包'); }
  const result = await action('import',{pack});
  if (room) library();
  document.querySelectorAll('#shelf .card').forEach((card,i)=>{
    if (i >= state.library.length-result.imported) card.classList.add('filed');
  });
  chime('imported','ui');
  toast('已导入 '+result.imported+' 道题');
}
