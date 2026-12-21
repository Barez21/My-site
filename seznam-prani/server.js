// Vánoční přání – malý server bez závislostí (Node 22.5+ s vestavěným node:sqlite)
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = +process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_DAYS = 180;
const BACKUP_KEEP = 14;

fs.mkdirSync(path.join(DATA_DIR, 'backups'), { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'vanoce.db'));
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT, admin INTEGER DEFAULT 0, managed_by TEXT DEFAULT '', pin_hash TEXT NOT NULL, created INTEGER);
CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, title TEXT NOT NULL, link TEXT DEFAULT '', price INTEGER, prio INTEGER DEFAULT 2, note TEXT DEFAULT '', secret INTEGER DEFAULT 0, added_by TEXT, created INTEGER, edited INTEGER DEFAULT 0, removed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS claims(id TEXT PRIMARY KEY, item TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, status TEXT NOT NULL, created INTEGER, seen INTEGER, UNIQUE(item, member));
CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY, item TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, by_member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, text TEXT NOT NULL, created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, expires INTEGER);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
`);

if (!db.prepare("SELECT 1 FROM pragma_table_info('members') WHERE name='photo'").get()) db.exec("ALTER TABLE members ADD COLUMN photo TEXT DEFAULT ''");
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
fs.mkdirSync(PHOTO_DIR, { recursive: true });
const photoUrl = (f) => f ? '/photos/' + f : '';
const removePhoto = (f) => { if (f && /^[\w-]+\.(webp|jpg)$/.test(f)) fs.rm(path.join(PHOTO_DIR, f), () => {}); };

const q = (sql) => db.prepare(sql);
const all = (sql, ...a) => q(sql).all(...a);
const one = (sql, ...a) => q(sql).get(...a);
const run = (sql, ...a) => q(sql).run(...a);
const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

let version = Date.now();          // každá změna ho zvýší, klienti se podle něj dotazují
const bump = () => { version++; };

const COLORS = ['#c3322a', '#1f6b4f', '#c98a12', '#2f5fa7', '#8a3f8f', '#c2571a', '#3d7f8c', '#6b5b3e'];
const nid = () => crypto.randomBytes(9).toString('base64url');
const now = () => Date.now();

// ---------- PIN ----------
const hashPin = (pin) => { const salt = crypto.randomBytes(16); const h = crypto.scryptSync(pin, salt, 32); return salt.toString('hex') + ':' + h.toString('hex'); };
const checkPin = (pin, stored) => {
  const [s, h] = String(stored || '').split(':'); if (!s || !h) return false;
  const got = crypto.scryptSync(String(pin), Buffer.from(s, 'hex'), 32);
  const exp = Buffer.from(h, 'hex');
  return exp.length === got.length && crypto.timingSafeEqual(got, exp);
};
const validPin = (p) => /^\d{4,6}$/.test(String(p || ''));

// omezení pokusů: 5 špatných PINů na člověka z jedné IP = 10 min pauza; 30 na IP celkem
const fails = new Map();
const limited = (key, max) => { const f = fails.get(key); return f && f.until > now() && f.n >= max; };
const fail = (key) => { const f = fails.get(key); const n = f && f.until > now() ? f.n + 1 : 1; fails.set(key, { n, until: now() + 10 * 60e3 }); };

// ---------- pomocné ----------
const clean = (s, max = 300) => String(s ?? '').trim().slice(0, max);
const num = (v) => { if (v === null || v === undefined || v === '') return null; const m = String(v).replace(/\s/g, '').match(/\d+/); return m ? Math.min(+m[0], 1e9) : null; };
const normLink = (s) => { s = clean(s, 1000); if (!s) return ''; if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7); if (!/^https:\/\//i.test(s)) s = 'https://' + s; return s; };
const member = (id) => one('SELECT * FROM members WHERE id=?', id);
const setting = (k) => one('SELECT value FROM settings WHERE key=?', k)?.value;
const revealed = () => setting('revealed') === '1';
const canEditList = (me, ownerId) => ownerId === me.id || member(ownerId)?.managed_by === me.id;

class HttpError extends Error { constructor(code, msg, extra) { super(msg); this.code = code; this.extra = extra; } }
const bad = (msg) => { throw new HttpError(400, msg); };
const forbid = (msg = 'Na tohle nemáš oprávnění.') => { throw new HttpError(403, msg); };
const notFound = () => { throw new HttpError(404, 'Nenalezeno.'); };

// ---------- stav viditelný pro konkrétního člověka ----------
function stateFor(me) {
  const rev = revealed();
  const members = all('SELECT id,name,color,admin,managed_by,photo,created FROM members ORDER BY created')
    .map(m => ({ id: m.id, name: m.name, color: m.color, photo: photoUrl(m.photo), admin: !!m.admin, managedBy: m.managed_by || '' }));
  const myClaimItems = new Set(all('SELECT item FROM claims WHERE member=?', me.id).map(r => r.item));
  const items = all('SELECT * FROM items ORDER BY prio, created').filter(i => {
    if (i.owner === me.id) return !i.removed && (!i.secret || rev);   // u sebe: žádné tajné nápady ani stažené
    if (i.removed) return myClaimItems.has(i.id);                      // stažené vidí jen ten, kdo ho má zabrané
    return true;
  }).map(i => ({ id: i.id, owner: i.owner, title: i.title, link: i.link, price: i.price, prio: i.prio, note: i.note, secret: !!i.secret, addedBy: i.added_by, at: i.created, editedAt: i.edited, removed: !!i.removed }));
  const visible = new Set(items.map(i => i.id));
  const ownerOf = Object.fromEntries(items.map(i => [i.id, i.owner]));
  // rezervace a poznámky k vlastním přáním server vůbec nepošle (kromě rezervací po odhalení)
  const claims = all('SELECT * FROM claims ORDER BY created').filter(c => visible.has(c.item) && (ownerOf[c.item] !== me.id || rev))
    .map(c => ({ id: c.id, item: c.item, member: c.member, status: c.status, at: c.created, seen: c.seen }));
  const notes = all('SELECT * FROM notes ORDER BY created').filter(n => visible.has(n.item) && ownerOf[n.item] !== me.id)
    .map(n => ({ id: n.id, item: n.item, by: n.by_member, text: n.text, at: n.created }));
  return { version, me: me.id, members, items, claims, notes, settings: { revealed: rev } };
}

// ---------- session ----------
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map(c => c.trim().split('=')).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
function sessionMember(req) {
  const t = parseCookies(req.headers.cookie).vsid; if (!t) return null;
  const s = one('SELECT * FROM sessions WHERE token=?', t);
  if (!s || s.expires < now()) { if (s) run('DELETE FROM sessions WHERE token=?', t); return null; }
  return member(s.member) || null;
}
const isHttps = (req) => (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
const cookie = (req, val, maxAge) => `vsid=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
const clientIp = (req) => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';

// ---------- API ----------
const routes = [];
const route = (method, pattern, auth, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, fn });

route('GET', '/api/public', false, () => ({
  setupNeeded: !one('SELECT 1 FROM members LIMIT 1'),
  members: all('SELECT id,name,color,photo FROM members ORDER BY created').map(m => ({ ...m, photo: photoUrl(m.photo) })),
}));

route('POST', '/api/setup', false, ({ body, req, res }) => {
  const name = clean(body.name, 60); if (!name) bad('Napiš své jméno.'); if (!validPin(body.pin)) bad('PIN má mít 4 až 6 číslic.');
  const id = nid();
  tx(() => {
    if (one('SELECT 1 FROM members LIMIT 1')) throw new HttpError(409, 'Rodina už je založená.');
    run('INSERT INTO members(id,name,color,admin,managed_by,pin_hash,created) VALUES(?,?,?,?,?,?,?)', id, name, COLORS[0], 1, '', hashPin(String(body.pin)), now());
  });
  startSession(req, res, id); bump();
  return { ok: true };
});

function startSession(req, res, memberId) {
  const t = crypto.randomBytes(32).toString('base64url');
  run('INSERT INTO sessions(token,member,expires) VALUES(?,?,?)', t, memberId, now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', cookie(req, t, SESSION_DAYS * 86400));
}

route('POST', '/api/login', false, ({ body, req, res }) => {
  const ip = clientIp(req), key = ip + '|' + body.id;
  if (limited(key, 5) || limited(ip, 30)) throw new HttpError(429, 'Moc špatných pokusů. Zkus to za 10 minut.');
  const m = member(String(body.id || ''));
  if (!m || !checkPin(String(body.pin || ''), m.pin_hash)) { fail(key); fail(ip); throw new HttpError(401, 'Špatný PIN, zkus to znovu.'); }
  fails.delete(key);
  startSession(req, res, m.id);
  return { ok: true };
});

route('POST', '/api/logout', false, ({ req, res }) => {
  const t = parseCookies(req.headers.cookie).vsid; if (t) run('DELETE FROM sessions WHERE token=?', t);
  res.setHeader('Set-Cookie', cookie(req, '', 0));
  return { ok: true };
});

route('GET', '/api/state', true, ({ me, url }) => {
  if (url.searchParams.get('v') === String(version)) return { unchanged: true, version };
  return stateFor(me);
});

// přání
route('POST', '/api/items', true, ({ me, body }) => {
  const owner = String(body.owner || ''), secret = !!body.secret;
  if (!member(owner)) bad('Neznámý člen rodiny.');
  if (secret ? owner === me.id : !canEditList(me, owner)) forbid();
  const title = clean(body.title, 200); if (!title) bad('Napiš, co si přeješ.');
  run('INSERT INTO items(id,owner,title,link,price,prio,note,secret,added_by,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
    nid(), owner, title, normLink(body.link), num(body.price), [1, 2, 3].includes(+body.prio) ? +body.prio : 2, clean(body.note, 500), secret ? 1 : 0, me.id, now());
  bump(); return { ok: true };
});

const itemEditable = (me, it) => it.secret ? it.added_by === me.id : canEditList(me, it.owner);

route('PATCH', '/api/items/:id', true, ({ me, body, p }) => {
  const it = one('SELECT * FROM items WHERE id=?', p.id); if (!it || it.removed) notFound();
  if (!itemEditable(me, it)) forbid();
  const title = clean(body.title ?? it.title, 200); if (!title) bad('Název nesmí být prázdný.');
  run('UPDATE items SET title=?,link=?,price=?,prio=?,note=?,edited=? WHERE id=?',
    title, body.link !== undefined ? normLink(body.link) : it.link, body.price !== undefined ? num(body.price) : it.price,
    [1, 2, 3].includes(+body.prio) ? +body.prio : it.prio, body.note !== undefined ? clean(body.note, 500) : it.note, now(), it.id);
  bump(); return { ok: true };
});

route('DELETE', '/api/items/:id', true, ({ me, p }) => {
  const it = one('SELECT * FROM items WHERE id=?', p.id); if (!it) notFound();
  if (!itemEditable(me, it)) forbid();
  // když už to někdo zabral, jen "stáhneme" – kupující se to dozví, majitel nic nepozná
  if (one('SELECT 1 FROM claims WHERE item=?', it.id)) run('UPDATE items SET removed=1, edited=? WHERE id=?', now(), it.id);
  else run('DELETE FROM items WHERE id=?', it.id);
  bump(); return { ok: true };
});

// rezervace
route('POST', '/api/claims', true, ({ me, body }) => {
  const it = one('SELECT * FROM items WHERE id=?', String(body.item || '')); if (!it || it.removed) throw new HttpError(409, 'Tohle přání už na seznamu není.');
  if (it.owner === me.id) forbid('Sám sobě dárek nezabereš.');
  const status = body.status === 'bought' ? 'bought' : 'plan';
  return tx(() => {
    if (one('SELECT 1 FROM claims WHERE item=? AND member=?', it.id, me.id)) throw new HttpError(409, 'Tohle už máš zabrané.');
    const first = one('SELECT member FROM claims WHERE item=? ORDER BY created LIMIT 1', it.id);
    if (first && !body.join) throw new HttpError(409, `Mezitím to zabral(a) ${member(first.member)?.name || 'někdo jiný'}. Můžeš se přidat ke společnému dárku.`);
    const t = now();
    run('INSERT INTO claims(id,item,member,status,created,seen) VALUES(?,?,?,?,?,?)', nid(), it.id, me.id, status, t, t);
    bump(); return { ok: true };
  });
});

route('PATCH', '/api/claims/:id', true, ({ me, body, p }) => {
  const c = one('SELECT * FROM claims WHERE id=?', p.id); if (!c) notFound(); if (c.member !== me.id) forbid();
  if (body.status) run('UPDATE claims SET status=? WHERE id=?', body.status === 'bought' ? 'bought' : 'plan', c.id);
  if (body.seen) run('UPDATE claims SET seen=? WHERE id=?', now(), c.id);
  bump(); return { ok: true };
});

route('DELETE', '/api/claims/:id', true, ({ me, p }) => {
  const c = one('SELECT * FROM claims WHERE id=?', p.id); if (!c) notFound(); if (c.member !== me.id) forbid();
  tx(() => {
    run('DELETE FROM claims WHERE id=?', c.id);
    const it = one('SELECT removed FROM items WHERE id=?', c.item);
    if (it?.removed && !one('SELECT 1 FROM claims WHERE item=?', c.item)) run('DELETE FROM items WHERE id=?', c.item);
  });
  bump(); return { ok: true };
});

// poznámky pro ostatní
route('POST', '/api/notes', true, ({ me, body }) => {
  const it = one('SELECT * FROM items WHERE id=?', String(body.item || '')); if (!it) notFound();
  if (it.owner === me.id) forbid();
  const text = clean(body.text, 500); if (!text) bad('Poznámka je prázdná.');
  run('INSERT INTO notes(id,item,by_member,text,created) VALUES(?,?,?,?,?)', nid(), it.id, me.id, text, now());
  bump(); return { ok: true };
});
route('DELETE', '/api/notes/:id', true, ({ me, p }) => {
  const n = one('SELECT * FROM notes WHERE id=?', p.id); if (!n) notFound(); if (n.by_member !== me.id) forbid();
  run('DELETE FROM notes WHERE id=?', n.id); bump(); return { ok: true };
});

// správa rodiny
const needAdmin = (me) => { if (!me.admin) forbid('Tohle může jen správce rodiny.'); };

route('POST', '/api/members', true, ({ me, body }) => {
  needAdmin(me);
  const name = clean(body.name, 60); if (!name) bad('Napiš jméno.'); if (!validPin(body.pin)) bad('PIN má mít 4 až 6 číslic.');
  const mgr = String(body.managedBy || ''); if (mgr && !member(mgr)) bad('Neznámý správce seznamu.');
  const cnt = one('SELECT COUNT(*) AS n FROM members').n;
  run('INSERT INTO members(id,name,color,admin,managed_by,pin_hash,created) VALUES(?,?,?,?,?,?,?)', nid(), name, COLORS[cnt % COLORS.length], body.admin ? 1 : 0, mgr, hashPin(String(body.pin)), now());
  bump(); return { ok: true };
});

route('PATCH', '/api/members/:id', true, ({ me, body, p }) => {
  needAdmin(me);
  const m = member(p.id); if (!m) notFound();
  if (body.name !== undefined) { const n = clean(body.name, 60); if (!n) bad('Jméno nesmí být prázdné.'); run('UPDATE members SET name=? WHERE id=?', n, m.id); }
  if (body.color !== undefined) { if (!/^#[0-9a-f]{6}$/i.test(body.color)) bad('Neplatná barva.'); run('UPDATE members SET color=? WHERE id=?', body.color, m.id); }
  if (body.managedBy !== undefined) { const g = String(body.managedBy || ''); if (g === m.id || (g && !member(g))) bad('Neplatný správce seznamu.'); run('UPDATE members SET managed_by=? WHERE id=?', g, m.id); }
  if (body.admin !== undefined) {
    if (!body.admin && m.admin && one('SELECT COUNT(*) AS n FROM members WHERE admin=1').n <= 1) bad('Rodina potřebuje aspoň jednoho správce.');
    run('UPDATE members SET admin=? WHERE id=?', body.admin ? 1 : 0, m.id);
  }
  if (body.pin !== undefined) {
    if (!validPin(body.pin)) bad('PIN má mít 4 až 6 číslic.');
    run('UPDATE members SET pin_hash=? WHERE id=?', hashPin(String(body.pin)), m.id);
    if (m.id !== me.id) run('DELETE FROM sessions WHERE member=?', m.id);   // změna PINu odhlásí jeho zařízení
  }
  bump(); return { ok: true };
});

route('PATCH', '/api/profile/:id', true, ({ me, body, p }) => {
  const m = member(p.id); if (!m) notFound();
  const self = m.id === me.id;
  if (!self && !me.admin) forbid('Profil může upravit jen jeho majitel nebo správce rodiny.');
  if (body.name !== undefined) { const n = clean(body.name, 60); if (!n) bad('Jméno nesmí být prázdné.'); run('UPDATE members SET name=? WHERE id=?', n, m.id); }
  if (body.pin !== undefined) {
    if (!validPin(body.pin)) bad('Nový PIN má mít 4 až 6 číslic.');
    if (self && !checkPin(String(body.currentPin || ''), m.pin_hash)) bad('Současný PIN nesedí.');
    run('UPDATE members SET pin_hash=? WHERE id=?', hashPin(String(body.pin)), m.id);
    if (!self) run('DELETE FROM sessions WHERE member=?', m.id);
  }
  if (body.photo !== undefined) {
    let file = '';
    if (body.photo) {
      const mm = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.photo));
      if (!mm) bad('Fotka má neplatný formát.');
      const buf = Buffer.from(mm[2], 'base64');
      const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
      const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
      if (!(isWebp || isJpg) || buf.length > 400e3) bad('Fotku se nepodařilo uložit, zkus jinou.');
      file = m.id + '-' + crypto.randomBytes(6).toString('hex') + (isWebp ? '.webp' : '.jpg');
      fs.writeFileSync(path.join(PHOTO_DIR, file), buf);
    }
    run('UPDATE members SET photo=? WHERE id=?', file, m.id);
    removePhoto(m.photo);
  }
  bump(); return { ok: true };
});

route('DELETE', '/api/members/:id', true, ({ me, p }) => {
  needAdmin(me);
  const m = member(p.id); if (!m) notFound(); if (m.id === me.id) bad('Sám sebe odebrat nemůžeš.');
  tx(() => {
    run("UPDATE members SET managed_by='' WHERE managed_by=?", m.id);
    run('DELETE FROM members WHERE id=?', m.id); removePhoto(m.photo);           // přání, rezervace, poznámky a session smaže kaskáda
    // stažená přání, na která už nikdo nemá rezervaci, uklidíme
    run('DELETE FROM items WHERE removed=1 AND id NOT IN (SELECT item FROM claims)');
  });
  bump(); return { ok: true };
});

route('PATCH', '/api/settings', true, ({ me, body }) => {
  needAdmin(me);
  if (body.revealed !== undefined) run("INSERT INTO settings(key,value) VALUES('revealed',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", body.revealed ? '1' : '0');
  bump(); return { ok: true };
});

// ---------- statické soubory ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname); if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nenalezeno'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' });
    res.end(buf);
  });
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (url.pathname === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('User-agent: *\nDisallow: /\n'); }
  const ph = /^\/photos\/([\w-]+\.(webp|jpg))$/.exec(url.pathname);
  if (ph) return fs.readFile(path.join(PHOTO_DIR, ph[1]), (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': ph[2] === 'webp' ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' }); res.end(buf);
  });
  if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url.pathname);

  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  try {
    const r = routes.find(r => r.method === req.method && r.re.test(url.pathname));
    if (!r) return send(404, { error: 'Nenalezeno.' });
    // ochrana proti podvrženým požadavkům z cizích stránek
    if (req.method !== 'GET' && req.headers['x-vanoce'] !== '1') return send(403, { error: 'Neplatný požadavek.' });
    let body = {};
    if (req.method !== 'GET') {
      let raw = ''; for await (const ch of req) { raw += ch; if (raw.length > 700e3) return send(413, { error: 'Příliš velký požadavek.' }); }
      try { body = raw ? JSON.parse(raw) : {}; } catch { return send(400, { error: 'Neplatná data.' }); }
      if (typeof body !== 'object' || body === null) body = {};
    }
    const me = sessionMember(req);
    if (r.auth && !me) return send(401, { error: 'Přihlas se.', auth: true });
    const out = r.fn({ req, res, url, body, me, p: url.pathname.match(r.re).groups || {} });
    send(200, out);
  } catch (e) {
    if (e instanceof HttpError) return send(e.code, { error: e.message, ...e.extra });
    console.error(e); send(500, { error: 'Něco se pokazilo na serveru.' });
  }
});

// ---------- denní záloha + úklid ----------
function backup() {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const file = path.join(DATA_DIR, 'backups', `vanoce-${day}.db`);
    if (!fs.existsSync(file)) { db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); console.log('Záloha:', file); }
    const old = fs.readdirSync(path.join(DATA_DIR, 'backups')).filter(f => /^vanoce-.*\.db$/.test(f)).sort().slice(0, -BACKUP_KEEP);
    old.forEach(f => fs.unlinkSync(path.join(DATA_DIR, 'backups', f)));
    run('DELETE FROM sessions WHERE expires<?', now());
  } catch (e) { console.error('Záloha selhala:', e.message); }
}
backup(); setInterval(backup, 6 * 3600e3);

server.listen(PORT, () => console.log(`Vánoční přání běží na portu ${PORT}, data v ${DATA_DIR}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); try { db.close(); } catch {} process.exit(0); });
