// 存档：和底座的剧本库、旧存档放在同一个数据目录（JBS_DATA，默认 ~/.jubensha-workshop），
// 每个剧本一份：games/<剧本 ID>.json。几个剧本穿插着玩，各存各的，互不覆盖。
// 每次结算后存一次（合并 300 毫秒内的多次改动；先写临时文件再改名，写到一半断电也不会坏）。
// 主机程序重开时读回来，大家刷新页面就接着玩；主持人“重新开始”时删掉。

import fs from 'node:fs';
import path from 'node:path';

const VERSION = 1;

export function saver(dir, storyId) {
  const file = path.join(dir, 'games', storyId.replace(/[^\w.-]/g, '_') + '.json');
  let timer = null, pending = null;

  function flush() {
    clearTimeout(timer); timer = null;
    if (!pending) return;
    const data = pending; pending = null;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(data));
      fs.renameSync(file + '.tmp', file);
    } catch (e) { console.error('存档失败：', e.message); }
  }

  return {
    file,
    // 读不出来、版本不对、不是这个剧本的，一律当没有存档
    load(schema) {
      try {
        const d = JSON.parse(fs.readFileSync(file, 'utf8'));
        return d?.v === VERSION && d.story === storyId && d.state?.schema === schema ? d : null;
      } catch { return null; }
    },
    save(state, keys) {
      pending = { v: VERSION, story: storyId, at: Date.now(), state, keys };
      timer ||= setTimeout(flush, 300);
    },
    clear() {
      pending = null; clearTimeout(timer); timer = null;
      try { fs.rmSync(file, { force: true }); } catch {}
    },
    flush,
  };
}
