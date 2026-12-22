import { catchUp } from './motion.js';
import { chime } from './audio.js';
import { $, modal, toast, resetDialog } from './ui.js';

// 只有联机模块更新身份和房间快照，界面通过只读导入访问最新数据。
export let host = false, state = {}, room;
export let invite = location.hash.slice(1);
history.replaceState(null,'', location.pathname);
let token, syncing, busy, render, joinPage;

export async function api(cmd,body={}) {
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

export async function sync(force=false) {
  if (syncing) {
    await syncing;
    if (!force) return;
  }
  if (!token) return;
  const who = token;
  syncing = api('state',{version:state.version}).then(data => {
    if (who !== token) return;
    if ($('status').textContent) chime('online','ui');
    $('status').textContent = '';
    if (!('room' in data)) return;
    const old = room;
    state = data;
    room = data.room;
    render(old);
  }).catch(e=>{
    if (who !== token) return;
    if (!host && e.status === 401) {
      leave();
      chime('error','ui');
      toast(e.message);
    } else {
      if (!$('status').textContent) chime('offline','ui');
      $('status').textContent = e.status===401?'请重新启动客户端':'连接中断，正在重试…';
    }
  }).finally(()=> syncing = null);
  await syncing;
}

export async function join(code, name) {
  const result = await api('join',{code,name});
  token = result.token;
  localStorage.setItem('name',name);
  localStorage.setItem('player',JSON.stringify({token,code}));
  invite = code;
  await sync(true);
}

export function leave() {
  catchUp();
  resetDialog();
  localStorage.removeItem('player');
  invite = '';
  token = null;
  state = {};
  room = null;
  $('status').textContent = '';
  joinPage();
}

export async function action(cmd,body={}) {
  const result = await api(cmd,{id:room?.id ?? null,...body});
  modal.close();
  await sync(true);
  return result;
}

export async function task(fn) {
  if (busy) return;
  busy = true;
  try { await fn(); }
  catch (e) { chime('error','ui'); toast(e.message); }
  finally { busy = false; }
}

export async function connect(onState, onJoin) {
  render = onState;
  joinPage = onJoin;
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
