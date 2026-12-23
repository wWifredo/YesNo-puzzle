const { isIPv4 } = require('node:net');

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

function field(value, max, label) {
  check(typeof value === 'string' && value.trim() && value.length <= max, label + '应为 1 至 ' + max + ' 个字符');
  return value.trim();
}

function localHost(host) {
  if (isIPv4(host)) return /^(?:127|10|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\./.test(host);
  if (host.startsWith('[')) return host==='[::1]' || /^\[(?:f[cd]\w\w|fe[89ab]\w):/.test(host);
  return /(?:^|\.)(?:localhost|local|lan)\.?$/.test(host);
}

function publicAddress(input) {
  if (input === '') return '';
  const raw = field(input, 255, '公网地址');
  let url;
  const explicit = raw.includes('://');
  try {
    url = new URL(explicit ? raw : 'https://' + raw);
    if (!explicit && localHost(url.hostname)) url = new URL('http://' + raw);
  } catch {}
  check(url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
    url.port!=='0' && !/[\s\\?#]/.test(raw) && ['/', '/game','/game/'].includes(url.pathname),
    '请粘贴域名、域名加端口或完整 HTTP(S) 地址，不含额外路径和参数');
  return url.origin;
}

module.exports = { check, field, publicAddress };
