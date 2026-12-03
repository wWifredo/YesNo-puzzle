// 把剧本文案表里“会到玩家屏幕上”的字收集出来，交给检查器。
// 主持人看的（host、hostNotes）和密封的汤底（sealed）不在这里：密封的东西揭晓时另算（collectSealed）。

// 剧本级的系统播报
export function collectStory(T) {
  const out = Object.entries(T.system || {}).map(([id, text]) => ({ where: `story.system.${id}`, text, kind: 'cast' }));
  // 技能、道具：名字和效果说明都在卡上（效果说明可以用规则用语，算播报）
  for (const [id, x] of Object.entries(T.kit?.skills || {})) { out.push({ where: `kit.${id}.name`, text: x.name, kind: 'name' }, { where: `kit.${id}.effect`, text: x.effect, kind: 'cast' }); }
  for (const [id, x] of Object.entries(T.kit?.items || {})) {
    out.push({ where: `kit.${id}.name`, text: x.name, kind: 'name' }, { where: `kit.${id}.desc`, text: x.desc, kind: 'cast' });
    if (x.useLine) out.push({ where: `kit.${id}.useLine`, text: x.useLine, kind: 'narr' });
  }
  return out;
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
    if (s.ending) { add(`stages.${id}.ending.title`, s.ending.title, 'big'); add(`stages.${id}.ending.sub`, s.ending.sub, 'big'); }
    for (const [i, l] of (s.all || []).entries()) if (!l.gap) add(`stages.${id}.all.${i}`, l.t);
    for (const [i, l] of (s.intro || []).entries()) if (!l.gap) add(`stages.${id}.intro.${i}`, l.t);
    for (const [i, l] of (s.outro || []).entries()) if (!l.gap) add(`stages.${id}.outro.${i}`, l.t);
    for (const [pc, ls] of Object.entries(s.byPc || {})) for (const [i, l] of ls.entries()) if (!l.gap) add(`stages.${id}.${pc}.${i}`, l.t);
    for (const [pc, ls] of Object.entries(s.byVictim || {})) for (const [i, l] of ls.entries()) if (!l.gap) add(`stages.${id}.victim.${pc}.${i}`, l.t);
  }
  if (typeof T.faces === 'string') add('faces', T.faces);
  else for (const [pc, f] of Object.entries(T.faces || {})) add(`faces.${pc}`, f);
  for (const [id, a] of Object.entries(T.answers || {})) add(`answers.${id}`, a, 'cast');
  for (const [id, t] of Object.entries(T.tasks || {})) { add(`tasks.${id}.title`, t.title, 'cast'); add(`tasks.${id}.done`, t.done, 'cast'); add(`tasks.${id}.reveal`, t.reveal, 'cast'); }
  for (const [id, j] of Object.entries(T.judged || {})) add(`judged.${id}`, j, 'cast');
  // 个人线：路线、每一节、每个选项
  for (const [id, r] of Object.entries(T.routes || {})) { add(`routes.${id}.label`, r.label, 'name'); add(`routes.${id}.sub`, r.sub); add(`routes.${id}.title`, r.title, 'name'); }
  for (const [id, st] of Object.entries(T.steps || {})) for (const [i, l] of (st.say || []).entries()) add(`steps.${id}.${i}`, l);
  for (const [id, c] of Object.entries(T.choices || {})) { add(`choices.${id}.t`, c.t, 'name'); for (const [i, l] of (c.say || []).entries()) add(`choices.${id}.${i}`, l); }
  for (const [id, l] of Object.entries(T.lines || {})) {
    if (typeof l === 'string') add(`lines.${id}`, l, 'name');
    else if (Array.isArray(l)) l.forEach((x, i) => add(`lines.${id}.${i}`, x));
    else for (const [k, x] of Object.entries(l)) add(`lines.${id}.${k}`, x);
  }
  // 对手战（第四章起）：叙述算叙述；横幅、记录里的系统行、播报、规则说明、题目、按钮算播报 / 名字
  for (const [sid, c] of Object.entries(T.combat || {})) {
    const at = `combat.${sid}`;
    if (c.head) { add(`${at}.head.t`, c.head.t, 'name'); add(`${at}.head.sub`, c.head.sub, 'name'); }
    if (c.foe) { add(`${at}.foe.name`, c.foe.name, 'name'); add(`${at}.foe.sub`, c.foe.sub, 'name'); }
    for (const [k, v] of Object.entries(c.say || {})) [].concat(v).forEach((x, i) => add(`${at}.say.${k}${Array.isArray(v) ? '.' + i : ''}`, x));
    for (const [k, v] of Object.entries(c.sys || {})) add(`${at}.sys.${k}`, v, 'cast');
    for (const [k, v] of Object.entries(c.cast || {})) add(`${at}.cast.${k}`, v, 'cast');
    for (const [k, v] of Object.entries(c.labels || {})) add(`${at}.labels.${k}`, v, 'cast'); // 计数、回合、伤害这类界面标签
    for (const [k, v] of Object.entries(c.parts || {})) add(`${at}.parts.${k}`, v, 'cast');
    for (const [k, h] of Object.entries(c.hooks || {})) {
      for (const f of ['kind', 'name', 'note', 'tryNote', 'failNote', 'sys', 'cast']) add(`${at}.hooks.${k}.${f}`, h[f], 'cast');
      for (const f of ['say', 'fail']) add(`${at}.hooks.${k}.${f}`, h[f]);
      add(`${at}.hooks.${k}.zero`, h.zero, 'cast');
      for (const m of ['grow', 'shrink']) if (h[m]) { add(`${at}.hooks.${k}.${m}.say`, h[m].say); add(`${at}.hooks.${k}.${m}.cast`, h[m].cast, 'cast'); }
    }
    for (const [k, p] of Object.entries(c.prompts || {})) { add(`${at}.prompts.${k}.line`, p.line); add(`${at}.prompts.${k}.yes`, p.yes, 'cast'); add(`${at}.prompts.${k}.no`, p.no, 'cast'); }
    for (const [k, q] of Object.entries(c.quiz || {})) {
      add(`${at}.quiz.${k}.q`, q.q, 'cast'); q.opts.forEach((o, i) => add(`${at}.quiz.${k}.${i}`, o, 'cast'));
      // 百科卡正文与出处也是播报给玩家看的文字，一并过检（知识播报，kind 同题面）
      if (q.baike) { add(`${at}.quiz.${k}.baike`, q.baike, 'cast'); add(`${at}.quiz.${k}.baikeSrc`, q.baikeSrc, 'cast'); }
    }
    for (const [k, r] of Object.entries(c.rounds || {})) {
      add(`${at}.rounds.${k}.name`, r.name, 'cast'); add(`${at}.rounds.${k}.rule`, r.rule, 'cast'); add(`${at}.rounds.${k}.cond`, r.cond, 'cast');
      for (const [v, l] of Object.entries(r.choices || {})) add(`${at}.rounds.${k}.${v}`, l, 'cast');
    }
    for (const [k, v] of Object.entries(c.choices || {})) add(`${at}.choices.${k}`, v, 'cast');
  }
  return out;
}
