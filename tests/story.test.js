// 剧本数据校验：效果和条件都登记过、引用的卡都存在、每个结算结果都有文案、阶段都对得上模块。
import test from 'node:test';
import assert from 'node:assert/strict';
import story from '../stories/sanxiongdi/story.js';
import T from '../stories/sanxiongdi/text.js';
import { checkEffect, checkCondition } from '../engine/schema/effects.js';
import { MODULES } from '../engine/core/game.js';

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

test('技能和道具：每个都有名字和说明，配图都登记过', () => {
  const miss = [], arts = Object.assign({}, ...Object.values(T.chapters).map(c => c.art || {}));
  for (const id of Object.keys(story.kit.skills)) { const x = T.kit.skills[id]; if (!x?.name || !x?.effect) miss.push(id); if (x?.art && !arts[x.art]) miss.push(`art ${x.art}`); }
  for (const id of Object.keys(story.kit.items)) { const x = T.kit.items[id]; if (!x?.name || !x?.desc) miss.push(id); if (x?.art && !arts[x.art]) miss.push(`art ${x.art}`); }
  for (const id of [...Object.keys(T.kit.skills), ...Object.keys(T.kit.items)]) if (!story.kit.skills[id] && !story.kit.items[id]) miss.push(`多余的 ${id}`);
  assert.deepEqual(miss, []);
});
