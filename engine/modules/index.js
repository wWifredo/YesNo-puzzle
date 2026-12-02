// 所有玩法模块。每个模块只管自己那块状态，不直接调用别的模块；要别的模块做事，就跑一个登记过的效果。
import flow from './flow.js';
import party from './party.js';
import cards from './cards.js';
import lock from './lock.js';
import combo from './combo.js';
import hide from './hide.js';
import soup from './soup.js';
import tasks from './tasks.js';
import kit from './kit.js';
import journey from './journey.js';
import combat from './combat/index.js';

// flow 放最后：它的 settle 会换阶段，要等其余模块都结算完
export const MODULES = [party, cards, lock, combo, hide, soup, tasks, kit, journey, combat, flow];
