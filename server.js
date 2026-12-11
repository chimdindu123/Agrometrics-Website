const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const USERS_FILE = path.join(DATA, 'users.json');
const HARVEST_FILE = path.join(DATA, 'harvests.json');
const RECOVERY_FILE = path.join(DATA, 'email-recovery.json');
const PORT = process.env.PORT || 3000;
const sessions = new Map();
const authAttempts = new Map();

if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, '[]');
if (!fs.existsSync(HARVEST_FILE)) fs.writeFileSync(HARVEST_FILE, '{}');
if (!fs.existsSync(RECOVERY_FILE)) fs.writeFileSync(RECOVERY_FILE, '{}');

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { return fallback; }
}
function saveJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}
function send(res, status, data, extraHeaders) {
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }, extraHeaders || {}));
  res.end(JSON.stringify(data));
}
function getCookie(req, name) {
  const cookieHeader = req.headers.cookie || '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const item = part.trim().split('=');
    if (item[0] === name) return decodeURIComponent(item.slice(1).join('='));
  }
  return '';
}
function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', 'agrometrics_session=' + token + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800' + secure);
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'agrometrics_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}
function currentUser(req) {
  const token = getCookie(req, 'agrometrics_session');
  const userId = sessions.get(token);
  if (!userId) return null;
  const users = readJson(USERS_FILE, []);
  return users.find(user => user.id === userId) || null;
}
function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, farmType: user.farmType || 'Smallholder', location: user.location || '', phone: user.phone || '', farmSize: user.farmSize || '', cropsGrown: user.cropsGrown || '' };
}
function cleanText(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength);
}
function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('234')) digits = '0' + digits.slice(3);
  return digits;
}
function tooManyAttempts(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const record = authAttempts.get(ip) || { count: 0, start: now };
  if (now - record.start > 10 * 60 * 1000) { record.count = 0; record.start = now; }
  record.count += 1;
  authAttempts.set(ip, record);
  if (record.count > 25) {
    send(res, 429, { message: 'Too many attempts. Wait a few minutes and try again.' });
    return true;
  }
  return false;
}
async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 100000) throw new Error('Request is too large.');
  }
  return body ? JSON.parse(body) : {};
}
async function hashPassword(password, salt) {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, usedSalt, 64);
  return { salt: usedSalt, hash: key.toString('hex') };
}
async function checkPassword(password, user) {
  const key = await scrypt(password, user.passwordSalt, 64);
  const stored = Buffer.from(user.passwordHash, 'hex');
  return stored.length === key.length && crypto.timingSafeEqual(stored, key);
}
function startSession(res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, user.id);
  setSessionCookie(res, token);
}
function makeCode() {
  return String(crypto.randomInt(10000, 100000));
}

const dashboardData = {
  period: '2018–2023 historical analysis',
  stats: [
    { label: 'Total revenue', value: '₦175.07B', note: 'Across the analysed records' },
    { label: 'Production cost', value: '₦21.51B', note: 'Recorded cost total' },
    { label: 'Yield achievement', value: '84.9%', note: 'Actual compared with expected' },
    { label: 'Direct losses', value: '64,520 t', note: 'Reported quantity lost' }
  ],
  crops: [
    { name: 'Pepper', revenue: '₦24.15B', gap: 'Not stated', width: 100, image: 'vegetables.png', label: 'Top revenue' },
    { name: 'Onion', revenue: '₦24.01B', gap: '21.6%', width: 99, image: 'vegetables.png', label: 'Top revenue' },
    { name: 'Yam', revenue: '₦18.47B', gap: '16.4%', width: 76, image: 'vegetables.png', label: 'Top revenue' },
    { name: 'Plantain', revenue: '—', gap: '5.2%', width: 35, image: 'vegetables.png', label: 'Lowest reported gap' },
    { name: 'Maize', revenue: '₦2.68B', gap: '18.9%', width: 22, image: 'vegetables.png', label: 'Revenue and yield gap' },
    { name: 'Banana', revenue: '—', gap: '16.9%', width: 66, image: 'vegetables.png', label: 'Yield gap' },
    { name: 'Groundnut', revenue: '—', gap: '9.5%', width: 42, image: 'vegetables.png', label: 'Yield gap' },
    { name: 'Sorghum', revenue: '₦1.59B', gap: '—', width: 18, image: 'vegetables.png', label: 'Revenue highlight' },
    { name: 'Millet', revenue: '₦1.44B', gap: '9.4%', width: 15, image: 'vegetables.png', label: 'Revenue and yield gap' }
  ],
  coverage: { records: '4,900', farms: '50', crops: '18', lgas: '32', regions: '6' },
  insights: [
    { title: 'Close the yield gap', text: 'Actual production was about 15.1% below expected production in the historical dataset.', tag: 'Yield' },
    { title: 'Reduce post-harvest loss', text: 'The report recorded 64,520 tons of direct losses. Review storage, handling and transport planning.', tag: 'Loss prevention' },
    { title: 'Focus on high-revenue crops', text: 'Pepper, Onion and Yam are the top three crops by reported revenue.', tag: 'Crop revenue' }
  ]
};

async function handleApi(req, res, url) {
  const route = url.pathname;
  if (route === '/api/health' && req.method === 'GET') return send(res, 200, { status: 'ok' });
  if (route === '/api/dashboard' && req.method === 'GET') return send(res, 200, dashboardData);

  if (route === '/api/auth/register' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const name = cleanText(body.name, 70);
    const email = cleanText(body.email, 160).toLowerCase();
    const password = String(body.password || '');
    if (name.length < 2) return send(res, 400, { message: 'Please enter your name.' });
    if (!validEmail(email)) return send(res, 400, { message: 'Enter a valid email address.' });
    if (password.length < 8) return send(res, 400, { message: 'Password must be at least 8 characters.' });
    const users = readJson(USERS_FILE, []);
    if (users.some(user => user.email === email)) return send(res, 409, { message: 'An account with this email already exists.' });
    const passwordData = await hashPassword(password);
    const code = makeCode();
    const user = {
      id: crypto.randomUUID(), name, email,
      passwordSalt: passwordData.salt, passwordHash: passwordData.hash,
      farmType: cleanText(body.farmType, 40) || 'Smallholder',
      location: cleanText(body.location, 100),
      verified: false, verificationCode: code,
      verificationExpires: Date.now() + 15 * 60 * 1000,
      createdAt: new Date().toISOString()
    };
    users.push(user);
    saveJson(USERS_FILE, users);
    console.log('AgroMetrics email verification code for ' + email + ': ' + code);
    const response = { message: 'Account created. Enter the verification code to continue.', email };
    if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = code;
    return send(res, 201, response);
  }

  if (route === '/api/auth/verify' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const code = cleanText(body.code, 5);
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email);
    if (!user || !user.verificationCode || user.verificationCode !== code || user.verificationExpires < Date.now()) {
      return send(res, 400, { message: 'That code is incorrect or has expired. Please sign up again.' });
    }
    user.verified = true;
    delete user.verificationCode;
    delete user.verificationExpires;
    saveJson(USERS_FILE, users);
    startSession(res, user);
    return send(res, 200, { message: 'Email verified. Welcome to AgroMetrics!', user: publicUser(user) });
  }

  if (route === '/api/auth/resend' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email && !item.verified);
    if (!user) return send(res, 200, { message: 'If the account is awaiting verification, a new code has been created.' });
    user.verificationCode = makeCode();
    user.verificationExpires = Date.now() + 15 * 60 * 1000;
    saveJson(USERS_FILE, users);
    console.log('AgroMetrics email verification code for ' + email + ': ' + user.verificationCode);
    const response = { message: 'A new verification code has been created.' };
    if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = user.verificationCode;
    return send(res, 200, response);
  }

  if (route === '/api/auth/login' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const password = String(body.password || '');
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email);
    if (!user || !(await checkPassword(password, user))) return send(res, 401, { message: 'Email or password is incorrect.' });
    if (!user.verified) return send(res, 403, { message: 'Please verify your email first. Use the verification code from sign-up.' });
    startSession(res, user);
    return send(res, 200, { message: 'Signed in successfully.', user: publicUser(user) });
  }

  if (route === '/api/auth/logout' && req.method === 'POST') {
    const token = getCookie(req, 'agrometrics_session');
    sessions.delete(token);
    clearSessionCookie(res);
    return send(res, 200, { message: 'Signed out.' });
  }

  if (route === '/api/auth/me' && req.method === 'GET') {
    const user = currentUser(req);
    if (!user) return send(res, 401, { message: 'Please sign in.' });
    return send(res, 200, { user: publicUser(user) });
  }

  if (route === '/api/auth/forgot' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email);
    const response = { message: 'If that account exists, a reset code has been created.' };
    if (user) {
      user.resetCode = makeCode();
      user.resetExpires = Date.now() + 15 * 60 * 1000;
      saveJson(USERS_FILE, users);
      console.log('AgroMetrics password reset code for ' + email + ': ' + user.resetCode);
      if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = user.resetCode;
    }
    return send(res, 200, response);
  }

  if (route === '/api/auth/recover-email' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    if (!validEmail(email)) return send(res, 400, { message: 'Enter a valid new email address.' });
    const users = readJson(USERS_FILE, []);
    if (users.some(item => item.email === email)) return send(res, 409, { message: 'That email address is already linked to an AgroMetrics account.' });
    const recovery = readJson(RECOVERY_FILE, {});
    recovery[email] = { code: makeCode(), expires: Date.now() + 5 * 60 * 1000 };
    saveJson(RECOVERY_FILE, recovery);
    console.log('AgroMetrics replacement email verification code for ' + email + ': ' + recovery[email].code);
    const response = { message: 'A verification code has been created for your new email address.' };
    if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = recovery[email].code;
    return send(res, 200, response);
  }

  if (route === '/api/auth/recover-email/resend' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    if (!validEmail(email)) return send(res, 400, { message: 'Enter a valid email address.' });
    const recovery = readJson(RECOVERY_FILE, {});
    if (!recovery[email]) return send(res, 404, { message: 'Please restart email recovery and try again.' });
    recovery[email] = { code: makeCode(), expires: Date.now() + 5 * 60 * 1000 };
    saveJson(RECOVERY_FILE, recovery);
    console.log('AgroMetrics replacement email verification code for ' + email + ': ' + recovery[email].code);
    const response = { message: 'A new verification code has been created.' };
    if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = recovery[email].code;
    return send(res, 200, response);
  }

  if (route === '/api/auth/recover-email/verify' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const code = cleanText(body.code, 5);
    const recovery = readJson(RECOVERY_FILE, {});
    const pending = recovery[email];
    if (!pending || pending.code !== code || pending.expires < Date.now()) {
      return send(res, 400, { message: 'That verification code is incorrect or has expired. Request a new code and try again.' });
    }
    delete recovery[email];
    saveJson(RECOVERY_FILE, recovery);
    return send(res, 200, { message: 'Your new email address has been verified successfully.' });
  }

  if (route === '/api/auth/reset/resend' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email);
    if (!user) return send(res, 200, { message: 'If that account exists, a new reset code has been created.' });
    user.resetCode = makeCode();
    user.resetExpires = Date.now() + 15 * 60 * 1000;
    saveJson(USERS_FILE, users);
    console.log('AgroMetrics password reset code for ' + email + ': ' + user.resetCode);
    const response = { message: 'A new password reset code has been created.' };
    if (process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production') response.demoCode = user.resetCode;
    return send(res, 200, response);
  }

  if (route === '/api/auth/reset' && req.method === 'POST') {
    if (tooManyAttempts(req, res)) return;
    const body = await readBody(req);
    const email = cleanText(body.email, 160).toLowerCase();
    const code = cleanText(body.code, 5);
    const password = String(body.password || '');
    if (password.length < 6) return send(res, 400, { message: 'New password must be at least 6 characters.' });
    const users = readJson(USERS_FILE, []);
    const user = users.find(item => item.email === email);
    if (!user || user.resetCode !== code || user.resetExpires < Date.now()) return send(res, 400, { message: 'Reset code is incorrect or expired.' });
    const passwordData = await hashPassword(password);
    user.passwordSalt = passwordData.salt;
    user.passwordHash = passwordData.hash;
    delete user.resetCode;
    delete user.resetExpires;
    saveJson(USERS_FILE, users);
    return send(res, 200, { message: 'Password updated. You can now sign in.' });
  }

  const user = currentUser(req);
  if (!user) return send(res, 401, { message: 'Please sign in to continue.' });

  if (route === '/api/profile' && req.method === 'PUT') {
    const body = await readBody(req);
    const users = readJson(USERS_FILE, []);
    const savedUser = users.find(item => item.id === user.id);
    savedUser.name = cleanText(body.name, 70) || savedUser.name;
    savedUser.farmType = cleanText(body.farmType, 40) || 'Smallholder';
    savedUser.location = cleanText(body.location, 100);
    savedUser.phone = cleanText(body.phone, 30);
    savedUser.farmSize = cleanText(body.farmSize, 60);
    savedUser.cropsGrown = cleanText(Array.isArray(body.cropsGrown) ? body.cropsGrown.join(', ') : body.cropsGrown, 300);
    saveJson(USERS_FILE, users);
    return send(res, 200, { message: 'Profile saved.', user: publicUser(savedUser) });
  }

  if (route === '/api/harvests' && req.method === 'GET') {
    const allHarvests = readJson(HARVEST_FILE, {});
    return send(res, 200, { harvests: allHarvests[user.id] || [] });
  }

  if (route === '/api/harvests' && req.method === 'POST') {
    const body = await readBody(req);
    const crop = cleanText(body.crop, 40);
    const quantity = Number(body.quantity);
    const date = cleanText(body.date, 20);
    if (!crop || !Number.isFinite(quantity) || quantity <= 0 || !date) return send(res, 400, { message: 'Enter a crop, a positive quantity and a harvest date.' });
    const allHarvests = readJson(HARVEST_FILE, {});
    if (!allHarvests[user.id]) allHarvests[user.id] = [];
    const harvest = { id: crypto.randomUUID(), crop, quantity, date, location: cleanText(body.location, 100), createdAt: new Date().toISOString() };
    allHarvests[user.id].unshift(harvest);
    saveJson(HARVEST_FILE, allHarvests);
    return send(res, 201, { message: 'Harvest saved.', harvest });
  }

  return send(res, 404, { message: 'API route not found.' });
}

function serveFile(req, res, url) {
  let requestPath = decodeURIComponent(url.pathname);
  if (requestPath === '/') requestPath = '/index.html';
  const fullPath = path.normalize(path.join(ROOT, requestPath));
  if (!fullPath.startsWith(ROOT + path.sep) && fullPath !== path.join(ROOT, 'index.html')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(fullPath, (error, content) => {
    if (error) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(fullPath).toLowerCase();
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveFile(req, res, url);
  } catch (error) {
    console.error('Request error:', error.message);
    if (!res.headersSent) send(res, 500, { message: 'Something went wrong. Please try again.' });
    else res.end();
  }
});
server.listen(PORT, () => console.log('AgroMetrics running at http://localhost:' + PORT));
