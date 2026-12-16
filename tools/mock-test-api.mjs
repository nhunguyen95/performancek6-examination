// MOCK test-api.k6.io (API crocodile): CHỈ dùng để chạy thử script Final exam 02 bản đúng đề,
// vì test-api.k6.io thật đã bị Grafana đóng. KHÔNG dùng kết quả đo trên mock làm số liệu performance.
// Mô phỏng hành vi của bản gốc (Django REST): đăng nhập bằng cookie sessionid, POST cần X-CSRFToken.
// Chạy: node tools/mock-test-api.mjs   (cổng mặc định 5098, đổi bằng biến môi trường PORT)
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 5098);
const users = new Map(); // username -> { password, first_name, last_name, email, id }
const sessions = new Map(); // sessionid -> { username, csrf }
const crocodiles = []; // { id, owner, name, sex, date_of_birth }
let userSeq = 0;
let crocSeq = 0;

const rnd = () => crypto.randomBytes(16).toString('hex');
const cookieOf = (req, name) => (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];

function ageOf(dob) {
  const d = new Date(dob);
  return Math.max(0, new Date().getFullYear() - d.getFullYear());
}

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      // Độ trễ giả 10–60ms cho giống server thật
      setTimeout(() => handle(req, res, raw), 10 + Math.random() * 50);
    });
  })
  .listen(PORT, () => console.log(`Mock test-api (crocodiles): http://localhost:${PORT}`));

function handle(req, res, raw) {
  const send = (code, obj, cookies = []) => {
    const headers = { 'Content-Type': 'application/json' };
    if (cookies.length) headers['Set-Cookie'] = cookies;
    res.writeHead(code, headers);
    res.end(obj === undefined ? '' : JSON.stringify(obj));
  };
  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch (_) {
    return send(400, { detail: 'JSON parse error' });
  }
  const p = req.url.split('?')[0];
  const sid = cookieOf(req, 'sessionid');
  const session = sid && sessions.get(sid);

  // ----- Đăng ký -----
  if (req.method === 'POST' && p === '/user/register/') {
    const errors = {};
    for (const f of ['username', 'password', 'email']) if (!body[f]) errors[f] = ['This field is required.'];
    if (body.username && users.has(body.username)) errors.username = ['A user with that username already exists.'];
    if (Object.keys(errors).length) return send(400, errors);
    const u = { id: ++userSeq, username: body.username, first_name: body.first_name || '', last_name: body.last_name || '', email: body.email };
    users.set(body.username, { ...u, password: body.password });
    return send(201, u);
  }

  // ----- Đăng nhập bằng cookie -----
  if (req.method === 'POST' && p === '/auth/cookie/login/') {
    const u = users.get(body.username);
    if (!u || u.password !== body.password) return send(401, { detail: 'Invalid credentials' });
    const newSid = rnd();
    const csrf = rnd();
    sessions.set(newSid, { username: u.username, csrf });
    return send(200, { id: u.id, username: u.username }, [`sessionid=${newSid}; Path=/; HttpOnly`, `csrftoken=${csrf}; Path=/`]);
  }

  // Các endpoint dưới đây cần đăng nhập + CSRF (giống Django SessionAuthentication)
  const needAuth = p === '/auth/cookie/logout/' || p.startsWith('/my/');
  if (needAuth) {
    if (!session) return send(401, { detail: 'Authentication credentials were not provided.' });
    if (req.method !== 'GET' && req.headers['x-csrftoken'] !== session.csrf) return send(403, { detail: 'CSRF Failed: CSRF token missing or incorrect.' });
  }

  // ----- Đăng xuất -----
  if (req.method === 'POST' && p === '/auth/cookie/logout/') {
    sessions.delete(sid);
    return send(200, {}, ['sessionid=; Path=/; Max-Age=0', 'csrftoken=; Path=/; Max-Age=0']);
  }

  // ----- Crocodile của tôi -----
  if (p === '/my/crocodiles/') {
    if (req.method === 'GET') return send(200, crocodiles.filter((c) => c.owner === session.username).map(({ owner, ...c }) => c));
    if (req.method === 'POST') {
      const errors = {};
      for (const f of ['name', 'sex', 'date_of_birth']) if (!body[f]) errors[f] = ['This field is required.'];
      if (body.sex && !['M', 'F'].includes(body.sex)) errors.sex = [`"${body.sex}" is not a valid choice.`];
      if (Object.keys(errors).length) return send(400, errors);
      const c = { id: ++crocSeq, owner: session.username, name: body.name, sex: body.sex, date_of_birth: body.date_of_birth };
      crocodiles.push(c);
      const { owner, ...out } = c;
      return send(201, { ...out, age: ageOf(c.date_of_birth) });
    }
  }

  return send(404, { detail: 'Not found.' });
}
