import { $, modal, btn, icon, esc, dialog } from './ui.js';
import { chime, scoreBook } from './audio.js';

// 让浏览器按实际字体排成等宽分栏，原文保持完整，横竖屏切换时只重算页码。
export function readBook(title, sections, { start=0, banner='', finish='返回', back, kind='', actions='' }={}) {
  let part = start, page = 0, count = 1, width = 0;
  const resize = new ResizeObserver(() => {
    const progress = page / count;
    measure();
    turn(Math.floor(progress * count));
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
  </section>`, () => { resize.disconnect(); modal.onkeydown = null; scoreBook(null); });
  scoreBook(kind==='selection' ? 'selection' : kind==='verdict-book' ? null : 'reading');
  const book = modal.querySelector('.reader'), paper = book.querySelector('.paper');
  const leaves = paper.firstElementChild, prev = book.querySelector('[data-act=prev]');
  const next = book.querySelector('[data-act=nextPage]'), end = book.querySelector('.end');

  function measure() {
    width = parseFloat(getComputedStyle(leaves).width);
    if (width) count = Math.max(1, Math.round(leaves.scrollWidth / width));
  }
  function turn(n, direction=0, sound) {
    page = Math.max(0, Math.min(count-1,n));
    paper.scrollLeft = Math.round(page * width);
    prev.disabled = !page && !part;
    const last = page===count-1 && part===sections.length-1;
    if (end) {
      next.hidden = last;
      end.hidden = !last;
    } else next.disabled = last;
    $('folio').textContent = (page+1)+' / '+count;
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
    leaves.innerHTML = '<h3>'+esc(s.title)+'</h3><p>'+esc(s.text)+'</p>';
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
  section(start);
  resize.observe(paper);
}
