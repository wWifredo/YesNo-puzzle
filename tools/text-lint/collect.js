// 把剧本文案表里“会到玩家屏幕上”的字收集出来，交给检查器。
// 主持人看的（host、hostNotes）和密封的汤底（sealed）不在这里：密封的东西揭晓时另算（collectSealed）。

// 剧本级的系统播报
export function collectStory(T) {
  return Object.entries(T.system || {}).map(([id, text]) => ({ where: `story.system.${id}`, text, kind: 'cast' }));
}

export function collectChapter(chId, T) {
  const out = [];
  const add = (where, text, kind = 'narr') => { if (text) out.push({ where: `${chId}.${where}`, text, kind }); };
  if (T.head) { add('head.t', T.head.t, 'name'); add('head.sub', T.head.sub, 'name'); }
  for (const [id, c] of Object.entries(T.cards || {})) { add(`cards.${id}.name`, c.name, 'name'); add(`cards.${id}.desc`, c.desc); }
  for (const [id, c] of Object.entries(T.combos || {})) {
    add(`combos.${id}.narr`, c.narr); add(`combos.${id}.cast`, c.cast, 'cast');
    if (c.big) { add(`combos.${id}.big.title`, c.big.title, 'big'); add(`combos.${id}.big.sub`, c.big.sub, 'big'); }
  }
  for (const [id, c] of Object.entries(T.refused || {})) { add(`refused.${id}.narr`, c.narr); add(`refused.${id}.cast`, c.cast, 'cast'); }
  for (const [id, c] of Object.entries(T.locks || {})) {
    if (id === 'fail') { add('locks.fail.narr', c.narr); add('locks.fail.cast', c.cast, 'cast'); continue; }
    add(`locks.${id}.title`, c.title, 'name'); add(`locks.${id}.hint`, c.hint);
    add(`locks.${id}.opened.narr`, c.opened?.narr); add(`locks.${id}.opened.cast`, c.opened?.cast, 'cast');
    if (c.opened?.big) { add(`locks.${id}.big.title`, c.opened.big.title, 'big'); add(`locks.${id}.big.sub`, c.opened.big.sub, 'big'); }
  }
  for (const [id, c] of Object.entries(T.tokens || {})) if (c.big) { add(`tokens.${id}.big.title`, c.big.title, 'big'); add(`tokens.${id}.big.sub`, c.big.sub, 'big'); }
  if (T.hide) {
    for (const [id, s] of Object.entries(T.hide.spots)) add(`hide.spots.${id}`, s.name, 'name');
    for (const [id, l] of Object.entries(T.hide.lines)) add(`hide.lines.${id}`, l);
    for (const [id, l] of Object.entries(T.hide.pop || {})) add(`hide.pop.${id}`, l, 'cast');
  }
  for (const [id, s] of Object.entries(T.stages || {})) {
    add(`stages.${id}.title`, s.title, 'big');
    for (const [i, l] of (s.all || []).entries()) add(`stages.${id}.all.${i}`, l.t);
    for (const [pc, ls] of Object.entries(s.byPc || {})) for (const [i, l] of ls.entries()) add(`stages.${id}.${pc}.${i}`, l.t);
  }
  for (const [pc, f] of Object.entries(T.faces || {})) add(`faces.${pc}`, f);
  for (const [id, a] of Object.entries(T.answers || {})) add(`answers.${id}`, a, 'cast');
  for (const [id, t] of Object.entries(T.tasks || {})) { add(`tasks.${id}.title`, t.title, 'cast'); add(`tasks.${id}.done`, t.done, 'cast'); add(`tasks.${id}.reveal`, t.reveal, 'cast'); }
  for (const [id, j] of Object.entries(T.judged || {})) add(`judged.${id}`, j, 'cast');
  return out;
}
