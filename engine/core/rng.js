// 可固定种子的随机数。状态里只存一个整数，存档、回放、测试都能复现。
// 引擎里不许用 Math.random()。

export function seedOf(n) {
  return (Number(n) >>> 0) || 0x9e3779b9;
}

// mulberry32：返回 [0,1) 的数和下一个种子
export function next(seed) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), t | 1);
  r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
  return { value: ((r ^ (r >>> 14)) >>> 0) / 4294967296, seed: t };
}

// 在状态上取一个随机数，并把种子往前推
export function roll(state) {
  const { value, seed } = next(state.rng);
  state.rng = seed;
  return value;
}

export function pick(state, list) {
  if (!list.length) return undefined;
  return list[Math.floor(roll(state) * list.length)];
}
