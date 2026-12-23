// 框架规则：引擎 / 服务器 / 客户端里不出现剧情名词；真名哪里都不出现；玩家文案过检查器。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import story from '../stories/sanxiongdi/story.js';
import T from '../stories/sanxiongdi/text.js';
import L from '../stories/sanxiongdi/lint.js';
import { lint } from '../tools/text-lint/index.js';
import { collectChapter, collectStory } from '../tools/text-lint/collect.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const files = (dir, skip = []) => {
  const out = [];
  const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); const norm = p.split(sep).join('/'); if (skip.some(s => norm.includes(s))) continue;
    if (statSync(p).isDirectory()) walk(p); else if (/\.(js|mjs|html|css)$/.test(f)) out.push(p); } };
  walk(join(ROOT, dir));
  return out;
};

test('engine / server / client 里没有剧情名词', () => {
  const nouns = new Set();
  for (const ch of story.chapters) {
    for (const id of Object.keys(ch.cards || {})) if (!id.startsWith('pc.')) nouns.add(id);
    for (const id of [...Object.keys(ch.locks || {}), ...(ch.tasks || []), ...ch.stages.map(s => s.id)]) nouns.add(id);
    const t = T.chapters[ch.id];
    for (const c of Object.values(t.cards || {})) if (c.name && !c.name.includes('{')) nouns.add(c.name);
    for (const s of Object.values(t.hide?.spots || {})) nouns.add(s.name);
    // 对手战：洞里内容的 ID、挂接 ID、对手的名字（洞里内容的叫法里有「队友」这种通用词，不算）
    for (const st of ch.stages.filter(s => s.combat)) {
      const cfg = st.combat;
      for (const id of cfg.slots?.contents || []) nouns.add(id);
      for (const v of Object.values(cfg)) if (Array.isArray(v)) for (const h of v) if (h?.id) nouns.add(h.id);
      const c = t.combat?.[st.id] || {};
      if (c.foe?.name) nouns.add(c.foe.name);
    }
  }
  nouns.add(T.title);
  const bad = [];
  for (const dir of ['engine', 'server', 'client']) for (const f of files(dir)) {
    const src = readFileSync(f, 'utf8');
    for (const n of nouns) if (src.includes(n)) bad.push(`${f.replace(ROOT, '')}: ${n}`);
  }
  assert.deepEqual(bad, []);
});

test('三人的真名不出现在任何代码里（只在密封档案）', () => {
  const sealed = ['天一', '二木', '包子'];
  const stories = readFileSync(new URL('../soup/packs/catalog.json',import.meta.url),'utf8');
  for (const name of [...sealed,'晓彤','SZ推理']) assert.ok(!stories.includes(name),'内置题需替换原出镜者姓名');
  const bad = [];
  for (const dir of ['engine', 'server', 'client', 'stories', 'tools', 'tests']) for (const f of files(dir, ['/source/', 'rules.test.js', 'node_modules'])) {
    const src = readFileSync(f, 'utf8');
    for (const n of sealed) if (src.includes(n)) bad.push(`${f.replace(ROOT, '')}: ${n}`);
  }
  assert.deepEqual(bad, []);
});

test('玩家文案过检查器（禁用词、英文、数字、感叹号、剧透）', () => {
  const found = lint(collectStory(T), { ...L, spoilers: [] });
  for (const [ch, t] of Object.entries(T.chapters)) found.push(...lint(collectChapter(ch, t), { ...L, spoilers: L.spoilers[ch] }));
  assert.deepEqual(found, []);
});

test('豁免清单里没有过期的条目', () => {
  const all = lint(collectStory(T), { ...L, spoilers: [], waivers: [] });
  for (const [ch, t] of Object.entries(T.chapters)) all.push(...lint(collectChapter(ch, t), { ...L, spoilers: L.spoilers[ch], waivers: [] }));
  const stale = L.waivers.filter(w => !all.some(f => f.where === w.where && f.word === w.word));
  assert.deepEqual(stale, []);
});
