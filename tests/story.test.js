// 剧本数据校验：效果和条件都登记过、引用的卡都存在、每个结算结果都有文案、阶段都对得上模块。
import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import T from '../stories/sanxiongdi/text.js';
import { checkEffect, checkCondition } from '../engine/schema/effects.js';
import { MODULES } from '../engine/core/game.js';
import { ACTS, checkHook } from '../engine/schema/combat.js';
import { gateOf } from '../server/view.js';
import { existsSync, readFileSync } from 'node:fs';

const ID = /^[a-z0-9][a-z0-9.\-_]*$/;

for (const ch of story.chapters) {
  const t = T.chapters[ch.id];
  const cards = ch.cards || {};

  test(`${ch.id}：效果和条件都登记过`, () => {
    const errs = [];
    for (const [i, e] of (ch.combos || []).entries()) for (const v of e.variants) {
      for (const x of v.effects || []) errs.push(...checkEffect(x, `combos[${i}].${v.id}`));
      errs.push(...checkCondition(v.if, `combos[${i}].${v.id}`));
    }
    for (const [id, L] of Object.entries(ch.locks || {})) for (const x of L.onOpen || []) errs.push(...checkEffect(x, id));
    for (const [rid, r] of Object.entries(ch.routes || {})) for (const st of r.steps) {
      for (const x of st.run || []) errs.push(...checkEffect(x, st.id));
      for (const c of st.choices || []) {
        for (const x of [...c.run, ...(c.bonus?.run || [])]) errs.push(...checkEffect(x, c.id));
        errs.push(...checkCondition(c.need, c.id), ...checkCondition(c.bonus?.when, c.id));
      }
    }
    assert.deepEqual(errs, []);
  });

  test(`${ch.id}：引用的卡、锁、角色都存在`, () => {
    const pcs = story.pcs.map(p => p.id), bad = [];
    const card = (id, w) => { if (id !== '*' && !cards[id]) bad.push(`${w} ${id}`); };
    for (const id of Object.keys(cards)) if (!ID.test(id)) bad.push(`id ${id}`);
    for (const e of ch.combos || []) e.pair.forEach(id => card(id, 'pair'));
    for (const id of ch.entry?.cards || []) card(id, 'entry');
    for (const id of ch.entry?.trapped || []) if (!pcs.includes(id)) bad.push(`trapped ${id}`);
    const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return;
      for (const [k, v] of Object.entries(x)) { if (k === 'card') card(v, 'effect'); else if (k === 'lock' && !ch.locks?.[v]) bad.push(`lock ${v}`); else if (k === 'pc' && !['actor', 'others', ...pcs].includes(v)) bad.push(`pc ${v}`); else walk(v); } };
    const kit = story.kit || { skills: {}, items: {} };
    const walk2 = x => { if (Array.isArray(x)) return x.forEach(walk2); if (!x || typeof x !== 'object') return;
      for (const [k, v] of Object.entries(x)) { if (k === 'skill' && !kit.skills[v]) bad.push(`skill ${v}`); else if ((k === 'item' || k === 'needItem') && !kit.items[v]) bad.push(`item ${v}`); else walk2(v); } };
    walk(ch.combos); walk(ch.locks); walk(ch.routes); walk2(ch.routes);
    for (const [pc, list] of Object.entries(ch.journey?.routes || {})) { if (!pcs.includes(pc)) bad.push(`journey ${pc}`); for (const r of list) if (!ch.routes?.[r]) bad.push(`route ${r}`); }
    assert.deepEqual(bad, []);
  });

  test(`${ch.id}：每个结算结果、每张卡、每个阶段都有文案`, () => {
    const miss = [];
    for (const id of Object.keys(cards)) if (!t.cards?.[id]?.name) miss.push(`card ${id}`);
    for (const e of ch.combos || []) for (const v of e.variants) if (!(v.id in (t.combos || {}))) miss.push(`combo ${v.id}`);
    if ((ch.combos || []).length && !t.combos['combo.none']) miss.push('combo.none');
    for (const r of [].concat(...(ch.combos || []).flatMap(e => e.variants.flatMap(v => (v.effects || []).filter(x => x.respawn).map(x => x.respawn.card)))))
      if (!t.combos[`${r}.returns`]) miss.push(`returns ${r}`);
    for (const id of Object.keys(ch.locks || {})) if (!t.locks?.[id]) miss.push(`lock ${id}`);
    for (const id of Object.keys(ch.tokenGroups || {})) if (!t.tokens?.[id]) miss.push(`tokens ${id}`);
    for (const st of ch.stages) {
      if (st.type === 'gate' && !t.stages?.[st.id]) miss.push(`stage ${st.id}`);
      if (st.hide) for (const s of st.hide.spots) if (!t.hide?.spots?.[s]) miss.push(`spot ${s}`);
    }
    for (const id of ch.tasks || []) if (!t.tasks?.[id]) miss.push(`task ${id}`);
    for (const a of ch.soup?.answers || []) if (!t.answers?.[a]) miss.push(`answer ${a}`);
    for (const [rid, r] of Object.entries(ch.routes || {})) {
      if (!t.routes?.[rid]?.title) miss.push(`route ${rid}`);
      for (const st of r.steps) {
        if (!t.steps?.[st.id]) miss.push(`step ${st.id}`);
        if (t.steps?.[st.id]?.art && !t.art?.[t.steps[st.id].art]) miss.push(`art ${t.steps[st.id].art}`);
        for (const c of st.choices || []) { if (!t.choices?.[c.id]?.t) miss.push(`choice ${c.id}`); if (c.needItem && !t.lines?.askItem?.[c.needItem]) miss.push(`askItem ${c.needItem}`); }
      }
    }
    assert.deepEqual(miss, []);
  });

  test(`${ch.id}：阶段对得上模块`, () => {
    const ids = MODULES.map(m => m.id);
    for (const st of ch.stages) {
      assert.ok(['gate', 'play'].includes(st.type), st.id);
      assert.ok(st.id.startsWith(ch.id + '.'), `${st.id} 要以章节 ID 开头`);
      if (st.type === 'play') assert.ok(ids.includes(st.module), `${st.id} 的模块 ${st.module} 不存在`);
      for (const u of st.uses || []) assert.ok(ids.includes(u), `${st.id} 用到的 ${u} 不存在`);
    }
  });

  test(`${ch.id}：旗标只用本章的`, () => {
    const flags = JSON.stringify([ch.combos, ch.locks]).match(/"flag":"[^"]+"/g) || [];
    for (const f of flags) assert.ok(f.includes(`"${ch.id}.`), f);
  });
}

// 对手战：挂接都登记过、挂在对的段上、技能道具和角色都存在；文案（横幅、题库、玩法、洞口）一个不缺
for (const ch of story.chapters) for (const st of ch.stages.filter(s => s.module === 'combat')) {
  const cfg = st.combat, t = T.chapters[ch.id], c = t.combat?.[st.id] || {};
  const phases = [...new Set(Object.values(ACTS).map(a => a.phase))];
  const hooks = phases.flatMap(p => (cfg[p] || []).map(h => [p, h]));
  test(`${st.id}：挂接都登记过，技能道具和角色都存在`, () => {
    const errs = [], pcs = story.pcs.map(p => p.id);
    for (const [p, h] of hooks) {
      errs.push(...checkHook(h, p, st.id));
      for (const id of [].concat(h.by, h.unless || [])) if (!story.kit.skills[id] && !story.kit.items[id]) errs.push(`${h.id} 没有 ${id}`);
      if (!pcs.includes(h.pc)) errs.push(`${h.id} pc ${h.pc}`);
    }
    for (const x of [cfg.gamble, ...(cfg.tools || [])].filter(Boolean)) if (!story.kit.skills[x.by] && !story.kit.items[x.by]) errs.push(`${x.id} 没有 ${x.by}`);
    const ids = [...hooks.map(([, h]) => h.id), cfg.gamble?.id, ...(cfg.tools || []).map(x => x.id)].filter(Boolean);
    if (new Set(ids).size !== ids.length) errs.push('挂接 ID 重复');
    if (!ch.stages.some(s => s.id === cfg.lose)) errs.push(`输了去的 ${cfg.lose} 不存在`);
    assert.deepEqual(errs, []);
  });
  test(`${st.id}：文案齐全`, () => {
    const miss = [];
    for (const [, h] of hooks) if (!c.hooks?.[h.id]) miss.push(`hook ${h.id}`);
    for (const x of [cfg.gamble, ...(cfg.tools || [])].filter(Boolean)) if (!c.hooks?.[x.id]) miss.push(`hook ${x.id}`);
    for (const k of ['head', 'say', 'labels']) if (!c[k]) miss.push(k);
    for (const k of Object.values(c.art || {})) if (k && !t.art?.[k]) miss.push(`art ${k}`);
    if (c.foe?.art && !t.art[c.foe.art]) miss.push(`art ${c.foe.art}`);
    if (cfg.slots) for (const id of cfg.slots.contents) { if (!c.slots?.[id]) miss.push(`slot ${id}`); if (!(id in (c.art || {}))) miss.push(`art ${id}`); }
    if (cfg.quiz) for (const q of cfg.quiz.bank) { const x = c.quiz?.[q.id]; if (!x?.q || x.opts?.length !== q.opts) miss.push(`quiz ${q.id}`); }
    if (cfg.wager) for (const r of cfg.wager.rounds) {
      if (!c.rounds?.[r.id]?.name) miss.push(`round ${r.id}`);
      for (const x of r.choices || []) if (!c.rounds?.[r.id]?.choices?.[x.v] && !c.choices?.[x.v]) miss.push(`choice ${r.id}.${x.v}`);
      if (r.event && !c.hooks?.[`event.${r.id}`]) miss.push(`event ${r.id}`);
      if (r.choices) for (const x of r.choices) if (!r.win?.[x.v]) miss.push(`win ${r.id}.${x.v}`);
    }
    assert.deepEqual(miss, []);
  });
}

test('技能和道具：每个都有名字和说明，配图都登记过', () => {
  const miss = [], arts = Object.assign({}, ...Object.values(T.chapters).map(c => c.art || {}));
  for (const id of Object.keys(story.kit.skills)) { const x = T.kit.skills[id]; if (!x?.name || !x?.effect) miss.push(id); if (x?.art && !arts[x.art]) miss.push(`art ${x.art}`); }
  for (const id of Object.keys(story.kit.items)) { const x = T.kit.items[id]; if (!x?.name || !x?.desc) miss.push(id); if (x?.art && !arts[x.art]) miss.push(`art ${x.art}`); }
  for (const id of [...Object.keys(T.kit.skills), ...Object.keys(T.kit.items)]) if (!story.kit.skills[id] && !story.kit.items[id]) miss.push(`多余的 ${id}`);
  assert.deepEqual(miss, []);
});

test('结局 2/3：每封回响信、每段转世都配了分段图，图键登记过、文件在，gate 下发的是解析后的路径', () => {
  const t = T.chapters.ch4;
  const want = {
    'ch4.end2': ['end2-cat', 'end2-dog', 'end2-turtle'],
    'ch4.end3': ['end3-cat', 'end3-dog', 'end3-turtle'],
  };
  for (const [stage, keys] of Object.entries(want)) {
    const lines = (t.stages[stage].all || []).filter(l => l.art);
    assert.deepEqual(lines.map(l => l.art), keys, `${stage} 分段图顺序`);
    for (const l of lines) assert.ok(l.head, `${stage} 的分段图挂在段落标题行上`);
    for (const k of keys) {
      assert.ok(t.art[k], `${k} 已登记进 art 表`);
      // 分段图走过渡格式：art 指向 source/images-b64/*.b64，文件须在、且能 base64 解码出 JPEG（文件头 FF D8）
      assert.ok(t.art[k].startsWith('source/images-b64/') && t.art[k].endsWith('.b64'), `${k} 指向 .b64 过渡文件`);
      const f = new URL(`../stories/sanxiongdi/${t.art[k]}`, import.meta.url);
      assert.ok(existsSync(f), `${t.art[k]} 文件存在`);
      const jpg = Buffer.from(readFileSync(f, 'utf8').replace(/\s+/g, ''), 'base64');
      assert.ok(jpg.length > 2 && jpg[0] === 0xff && jpg[1] === 0xd8, `${t.art[k]} 解码出 JPEG 文件头`);
    }
    const g = gateOf(t, stage, { role: 'host' }, s => s);
    assert.deepEqual(g.lines.filter(l => l.art).map(l => l.art), keys.map(k => t.art[k]), `${stage} gate 下发解析后的图路径`);
  }
});
