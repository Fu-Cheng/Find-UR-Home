// 在你自己的電腦上跑：node server/server.js
// 網站從這個資料夾直接提供，註冊資料只寫在這台電腦（預設 ~/Find-UR-Home-data/users.json），不會上傳到 GitHub。
// 密碼用 scrypt 加鹽後才存；同一支電話只能註冊一次。不需要安裝任何套件。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const DATA = process.env.FUH_DATA || path.join(os.homedir(), 'Find-UR-Home-data');
const USERS = path.join(DATA, 'users.json');
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '0.0.0.0';
const DAY = 864e5, SESSION_DAYS = 30;
fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });

function load() { try { return fix(JSON.parse(fs.readFileSync(USERS, 'utf8'))) } catch (e) { if (e.code === 'ENOENT') return { users: [], sessions: {} }; throw e } }
function fix(db) { for (const u of db.users) if (/^09\d{8}$/.test(u.phone)) u.phone = '+886' + u.phone.slice(1); return db }
function save(db) { const tmp = USERS + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 }); fs.renameSync(tmp, USERS) }
// 台灣手機一律存成 +8869xxxxxxxx；輸入 9xx-xxx-xxx、09xx…、+886 9xx… 都算同一支
function phoneKey(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('886')) d = d.slice(3); if (d.startsWith('0')) d = d.slice(1); return /^9\d{8}$/.test(d) ? '+886' + d : null }
const showPhone = k => '+886 ' + k.slice(4, 7) + '-' + k.slice(7, 10) + '-' + k.slice(10);
function hash(pw, salt) { return crypto.scryptSync(pw, salt, 64).toString('hex') }
const same = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y) };
function cookies(req) { const o = {}; (req.headers.cookie || '').split(';').forEach(c => { const i = c.indexOf('='); if (i > 0) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()) }); return o }
function send(res, code, obj, extra) { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {})); res.end(JSON.stringify(obj)) }
function body(req) { return new Promise((ok, no) => { let s = ''; req.on('data', c => { s += c; if (s.length > 5e6) { no(new Error('too big')); req.destroy() } }); req.on('end', () => { try { ok(JSON.parse(s || '{}')) } catch (e) { no(e) } }) }) }
const isHttps = req => req.headers['x-forwarded-proto'] === 'https' || !!req.headers['cf-visitor'];
function startSession(db, u, res, req) { const t = crypto.randomBytes(32).toString('hex'); db.sessions[t] = { u: u.id, exp: Date.now() + SESSION_DAYS * DAY }; return { 'Set-Cookie': `fuh_s=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${req && isHttps(req) ? '; Secure' : ''}` } }
function who(db, req) { const s = db.sessions[cookies(req).fuh_s]; if (!s || s.exp < Date.now()) return null; return db.users.find(u => u.id === s.u) || null }
const pub = u => ({ username: u.username || showPhone(u.phone), phone: showPhone(u.phone), created: u.created });
// 很簡單的嘗試次數限制：同一個 IP 10 分鐘內最多 20 次登入／註冊
const tries = new Map(), fails = new Map();
const clientIp = req => { const a = req.socket.remoteAddress || ''; return (/^(::1|127\.|::ffff:127\.)/.test(a) && req.headers['cf-connecting-ip']) || a };
function limited(req) { const ip = clientIp(req), now = Date.now(), a = (tries.get(ip) || []).filter(t => now - t < 6e5); a.push(now); tries.set(ip, a); return a.length > 20 }

const agent = require('./agent.js')({ DATA, send, body });
async function api(req, res, p) {
  const db = load();
  for (const [t, s] of Object.entries(db.sessions)) if (s.exp < Date.now()) delete db.sessions[t];
  if (p === '/api/me' && req.method === 'GET') { const u = who(db, req); return u ? send(res, 200, { ok: true, user: pub(u), agent: agent.on(u), data: userData(u) }) : send(res, 401, { ok: false }) }
  if (req.method !== 'POST') return send(res, 405, { ok: false, msg: '不支援' });
  if (p === '/api/logout') { delete db.sessions[cookies(req).fuh_s]; save(db); return send(res, 200, { ok: true }, { 'Set-Cookie': 'fuh_s=; Path=/; Max-Age=0' }) }
  if (p.startsWith('/api/agent/')) return agent.route(req, res, p, who(db, req));
  if (p !== '/api/data' && limited(req)) return send(res, 429, { ok: false, msg: '嘗試太多次，10 分鐘後再試' });
  let b; try { b = await body(req) } catch (e) { return send(res, 400, { ok: false, msg: '資料格式不對' }) }
  const pw = String(b.password || '');
  if (p === '/api/register') {
    const phone = phoneKey(b.phone);
    if (!phone) return send(res, 400, { ok: false, field: 'phone', msg: '請輸入手機號碼，格式是 +886 9xx-xxx-xxx' });
    if (pw.length < 4) return send(res, 400, { ok: false, field: 'password', msg: '密碼至少 4 個字' });
    if (db.users.some(u => u.phone === phone)) return send(res, 409, { ok: false, field: 'phone', msg: '這支電話已經註冊過了，請直接登入' });
    const salt = crypto.randomBytes(16).toString('hex');
    const u = { id: crypto.randomUUID(), phone, salt, pw: hash(pw, salt), created: new Date().toISOString() };
    db.users.push(u); const h = startSession(db, u, res, req); save(db); return send(res, 200, { ok: true, user: pub(u) }, h);
  }
  if (p === '/api/login') {
    // 用手機號碼登入
    const ph = phoneKey(b.phone), u = ph && db.users.find(x => x.phone === ph);
    const f = (fails.get(ph) || []).filter(t => Date.now() - t < 9e5);
    if (f.length >= 10) return send(res, 429, { ok: false, msg: '這支手機密碼錯太多次，15 分鐘後再試' });
    if (!u || !same(hash(pw, u.salt), u.pw)) { if (ph) { f.push(Date.now()); fails.set(ph, f) } return send(res, 401, { ok: false, field: 'phone', msg: '手機號碼或密碼不對' }) }
    fails.delete(ph);
    const h = startSession(db, u, res, req); save(db); return send(res, 200, { ok: true, user: pub(u) }, h);
  }
  if (p === '/api/data') {
    // 這個人的瀏覽器資料（看過的房子、排序、地圖設定…），整包存在這台電腦，每人一個檔
    const u = who(db, req); if (!u) return send(res, 401, { ok: false, msg: '請先登入' });
    const f = path.join(DATA, 'data', u.id + '.json'); let d = {}; try { d = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { }
    for (const [k, v] of Object.entries(b.set || {})) { if (typeof k !== 'string' || k.length > 100) continue; if (v === null) delete d[k]; else if (typeof v === 'string') d[k] = v }
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(d), { mode: 0o600 }); fs.renameSync(tmp, f);
    return send(res, 200, { ok: true });
  }
  send(res, 404, { ok: false, msg: '沒有這個功能' });
}
function userData(u) { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'data', u.id + '.json'), 'utf8')) } catch { return {} } }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.gz': 'application/gzip' };
function file(req, res, p) {
  let f = path.join(ROOT, decodeURIComponent(p));
  if (!f.startsWith(ROOT + path.sep) && f !== ROOT) { res.writeHead(403); return res.end() }
  if (/(^|[\/\\])(\.|server[\/\\]|node_modules)/.test(path.relative(ROOT, f))) { res.writeHead(404); return res.end('not found') }
  fs.stat(f, (e, st) => {
    if (!e && st.isDirectory()) { if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); return res.end() } f = path.join(f, 'index.html') }
    fs.readFile(f, (e2, buf) => { if (e2) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('找不到') } const ext = path.extname(f).toLowerCase(), h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' };
      if (ext === '.html' && !/[\/\\]login[\/\\]index\.html$/.test(f)) { const t = buf.toString('utf8'), tag = '<script src="/login/sync.js"></script>', i = t.search(/<head[^>]*>/i); buf = Buffer.from(i < 0 ? tag + t : t.replace(/<head[^>]*>/i, m => m + tag)) }
      res.writeHead(200, h); res.end(buf) });
  });
}

http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p.startsWith('/api/')) api(req, res, p).catch(e => { console.error(e); send(res, 500, { ok: false, msg: '伺服器出錯了' }) });
  else file(req, res, p);
}).listen(PORT, HOST, () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log(`Find-UR-Home 在這台電腦上跑起來了\n  這台電腦：http://localhost:${PORT}/login/\n` + ips.map(ip => `  同一個 Wi‑Fi 的手機：http://${ip}:${PORT}/login/`).join('\n') + `\n  註冊資料存在：${USERS}`);
});
