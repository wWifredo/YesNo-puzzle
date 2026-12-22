function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

function field(value, max, label) {
  check(typeof value === 'string' && value.trim() && value.length <= max, label + '应为 1 至 ' + max + ' 个字符');
  return value.trim();
}

function publicAddress(input) {
  if (input === '') return '';
  const raw = field(input, 255, '公网地址');
  let url;
  try { url = new URL(raw.includes('://') ? raw : 'https://' + raw); } catch {}
  check(url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
    !url.search && !url.hash && ['/', '/game','/game/'].includes(url.pathname), '请填穿透域名或完整的 HTTP(S) 地址，不含额外路径和参数');
  return url.origin;
}

module.exports = { check, field, publicAddress };
