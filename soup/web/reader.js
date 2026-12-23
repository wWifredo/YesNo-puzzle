import { $, modal, btn, icon, esc, paperText, dialog } from './ui.js';
import { canAnimate } from './motion.js';
import { chime, scoreBook } from './audio.js';

// 让浏览器按实际字体排成等宽分栏，原文保持完整，横竖屏切换时只重算页码。
export function readBook(title, sections, { start=0, banner='', finish='返回', back, kind='', actions='' }={}) {
  let reveal, height = 0;
  let part = start, page = 0, count = 1, width = 0;
  const resize = new ResizeObserver(() => {
    if (height===paper.clientHeight && Math.abs(width-paper.clientWidth)<1) return;
    const progress = page / count;
    measure();
    turn(Math.floor(progress * count),0,null,true);
  });
  const tabs = sections.length < 2 ? '' : '<nav class="book-tabs">'+sections.map((s,i)=>
    btn('part',esc(s.tab),'plain small','data-index="'+i+'"')).join('')+'</nav>';
  dialog(esc(title), `<section class="reader ${kind}">
    ${banner}${tabs}
    <div class="paper" tabindex="0"><article class="leaves"></article></div>
    <footer class="pagebar">
      ${btn('prev',icon('back')+'上页','small light')}
      <b role="status" id="folio"></b>
      ${btn('nextPage','下页'+icon('arrow'),'small yellow')}
      ${actions || btn(back?'returnBook':'dismiss',esc(finish),'small yellow end')}
    </footer>
  </section>`, () => { resize.disconnect(); reveal?.finish(); modal.onkeydown = null; scoreBook(null); });
  scoreBook(kind==='selection' ? 'selection' : kind==='verdict-book' ? null : 'reading');
  const book = modal.querySelector('.reader'), paper = book.querySelector('.paper');
  const leaves = paper.firstElementChild, prev = book.querySelector('[data-act=prev]');
  const next = book.querySelector('[data-act=nextPage]'), end = book.querySelector('.end');

  function measure() {
    height = paper.clientHeight;
    width = parseFloat(getComputedStyle(leaves).width);
    if (width) count = Math.max(1, Math.round(leaves.scrollWidth / width));
  }
  function turn(n, direction=0, sound, resizing=false) {
    reveal?.finish();
    page = Math.max(0, Math.min(count-1,n));
    paper.scrollLeft = Math.round(page * width);
    prev.disabled = !page && !part;
    const last = page===count-1 && part===sections.length-1;
    if (end) {
      next.hidden = last;
      end.hidden = !last;
    } else next.disabled = last;
    $('folio').textContent = (page+1)+' / '+count;
    if (direction>=0 && (!resizing || $('scene'))) reveal?.start(page,width);
    if (direction && document.activeElement===prev && prev.disabled) next.focus();
    if (direction) {
      chime(sound || (direction>0?'nextPage':'prev'),'ui');
      paper.classList.remove('turn-left','turn-right');
      void paper.offsetWidth;
      paper.classList.add(direction>0?'turn-left':'turn-right');
    }
  }
  function section(i, direction=0, sound) {
    part = i;
    const s = sections[i];
    leaves.innerHTML = '<h3>'+esc(s.title)+'</h3><p>'+paperText(s.text)+'</p>';
    if (kind==='verdict-book' && canAnimate()) reveal=inkText(paper,leaves);
    book.querySelectorAll('[data-act=part]').forEach((button,k)=>{
      button.setAttribute('aria-pressed',i===k);
      if (i===k) button.parentElement.scrollLeft = button.offsetLeft - 12;
    });
    measure();
    turn(direction<0?count-1:0,direction,sound);
  }
  function move(d) {
    if (page+d>=0 && page+d<count) turn(page+d,d);
    else if (sections[part+d]) section(part+d,d);
    if (next.hidden && document.activeElement===next) end.focus();
  }
  book.onclick = event => {
    const button = event.target.closest('[data-act]');
    if (!button || button.dataset.act==='dismiss' || button.closest('.actions')) return;
    event.stopPropagation();
    switch (button.dataset.act) {
      case 'part': return section(Number(button.dataset.index),1,'part');
      case 'prev': return move(-1);
      case 'nextPage': return move(1);
      case 'returnBook': return back();
    }
  };
  modal.onkeydown = e => {
    if (e.target.closest('#mixer')) return;
    if (e.code==='Space' && paper.classList.contains('writing')) { e.preventDefault(); reveal.finish(); return; }
    if (!['ArrowRight','ArrowLeft','PageDown','PageUp'].includes(e.key)) return;
    e.preventDefault();
    move(['ArrowRight','PageDown'].includes(e.key)?1:-1);
  };
  let swipe, last = -Infinity;
  paper.ontouchstart = e => { swipe = e.touches.length===1 ? e.touches[0].clientX : null; };
  paper.ontouchend = e => {
    const dx = swipe - e.changedTouches[0].clientX;
    if (swipe!==null && Math.abs(dx)>42) move(Math.sign(dx));
  };
  paper.onwheel = e => {
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    if (e.timeStamp-last>320) move(Math.sign(e.deltaY));
    last = e.timeStamp;
  };
  if (end) end.hidden=true;
  section(start);
  resize.observe(paper);
}

// 先排满整篇，再只点亮当前页。逐字修改原文会导致标点换行和页数跳动。
function inkText(paper,leaves) {
  const body=leaves.querySelector('p'), text=body.textContent;
  const letters=typeof Intl.Segmenter==='function'
    ? Array.from(new Intl.Segmenter('zh').segment(text),s=>s.segment) : Array.from(text);
  const spans=letters.map(char=>{
    const span=document.createElement('span');
    span.textContent=char;
    return span;
  });
  body.replaceChildren(...spans);
  let frame, last=-1;
  function finish() {
    cancelAnimationFrame(frame);
    if (!paper.classList.contains('writing')) return;
    paper.classList.remove('writing','titled');
    // 目标透明度仍为 1 时，浏览器会让已起笔的几个字继续渐变。
    for (const animation of leaves.getAnimations({subtree:true})) animation.cancel();
  }
  paper.onclick=finish;
  function start(page,width) {
    if ((page<=last && !$('scene')) || !canAnimate()) return;
    last=page;
    const left=page*width-.5;
    const visible=spans.filter(el=>el.offsetLeft>=left && el.offsetLeft<left+width && el.offsetWidth);
    if (!visible.length) return;
    paper.classList.add('writing');
    let due, i=0;
    function step(now) {
      if (!canAnimate() || !paper.isConnected || !modal.open) return finish();
      if (!$('scene')) {
        if (due===undefined) {
          paper.classList.add('titled');
          due=now+(page===0?390:230);
        }
        while (i<visible.length && now>=due) {
          const el=visible[i++];
          el.classList.add('lit');
          due+=/[。？！…!?]/.test(el.textContent)?215:/[，、：；,]/.test(el.textContent)?104:33;
        }
        if (i===visible.length && now>=due+190) return finish();
      }
      frame=requestAnimationFrame(step);
    }
    frame=requestAnimationFrame(step);
  }
  return {start,finish};
}
