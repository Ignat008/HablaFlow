import express from 'express';
import 'dotenv/config';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';
import nodemailer from 'nodemailer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const databasePath = path.join(dataDir, 'hablaflow.sqlite');
const db = new Database(databasePath);
try { fs.chmodSync(databasePath, 0o600); } catch { /* ignore on unsupported filesystems */ }
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const backupDir = path.join(dataDir, 'backups');
fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
const createBackup = async () => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `hablaflow-${timestamp}.sqlite`);
  await db.backup(backupPath);
  try { fs.chmodSync(backupPath, 0o600); } catch { /* ignore on unsupported filesystems */ }
  const backups = fs.readdirSync(backupDir).filter((name) => /^hablaflow-.+\.sqlite$/.test(name)).sort();
  while (backups.length > 7) {
    fs.unlinkSync(path.join(backupDir, backups.shift()));
  }
};
void createBackup();
setInterval(() => { void createBackup(); }, 24 * 60 * 60 * 1000).unref();

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS verification_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS learning_progress (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    progress TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id);
`);

const app = express();
const port = Number(process.env.PORT || 4174);
const production = process.env.NODE_ENV === 'production';
if (production) {
  if (!process.env.APP_BASE_URL || !/^https:\/\//i.test(process.env.APP_BASE_URL)) {
    console.error('Refusing to start: production requires APP_BASE_URL with HTTPS.');
    process.exit(1);
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    console.error('Refusing to start: production requires verified SMTP configuration.');
    process.exit(1);
  }
}
const sessionCookie = production ? '__Host-hablaflow-session' : 'hablaflow-session';
const SESSION_MS = 30 * 60 * 1000;
const BCRYPT_ROUNDS = 12;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-origin' },
  contentSecurityPolicy: false,
}));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());

const allowedOrigins = new Set([
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  `http://127.0.0.1:${port}`,
  `http://localhost:${port}`,
]);
if (process.env.APP_BASE_URL) {
  allowedOrigins.add(process.env.APP_BASE_URL.replace(/\/+$/, ''));
}

app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const origin = req.headers.origin;
  if (!origin && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return res.status(403).json({ error: 'Origin header required.' });
  }
  if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Origin is not allowed.' });
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    if (origin && !allowedOrigins.has(origin)) return res.status(403).json({ error: 'Invalid origin.' });
  }
  next();
});

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const now = () => Date.now();

const mailOutboxDir = path.join(dataDir, 'mail-outbox');
fs.mkdirSync(mailOutboxDir, { recursive: true, mode: 0o700 });

const deliverMail = async ({ to, subject, text, type }) => {
  if (!production) {
    const file = path.join(mailOutboxDir, `${type}-${now()}-${crypto.randomBytes(6).toString('hex')}.json`);
    fs.writeFileSync(file, JSON.stringify({ to, subject, text }), { mode: 0o600 });
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    } : undefined,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
  });
};

const validateEmail = (email) => typeof email === 'string'
  && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim())
  && email.trim().length <= 254;

const passwordRequirements = (password) => typeof password === 'string'
  && password.length >= 12
  && password.length <= 128
  && /[A-Z]/.test(password)
  && /[a-z]/.test(password)
  && /\d/.test(password)
  && /[^A-Za-z0-9]/.test(password);

const loginAttempts = new Map();
const generalRequests = new Map();
app.use((req, res, next) => {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const entry = generalRequests.get(key);
  if (!entry || entry.reset <= now()) {
    generalRequests.set(key, { count: 1, reset: now() + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
    if (entry.count > 300) return res.status(429).json({ error: 'Too many requests.' });
  }
  next();
});
const rateLimit = (key, limit, windowMs) => {
  const entry = loginAttempts.get(key);
  if (!entry || entry.reset <= now()) {
    loginAttempts.set(key, { count: 1, reset: now() + windowMs });
    return true;
  }
  entry.count += 1;
  if (entry.count > limit) return false;
  return true;
};

const deleteExpired = () => {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
  db.prepare('DELETE FROM verification_tokens WHERE expires_at < ?').run(now());
  db.prepare('DELETE FROM reset_tokens WHERE expires_at < ?').run(now());
};
setInterval(deleteExpired, 60 * 1000).unref();

const getSession = (req) => {
  const secret = req.cookies?.[sessionCookie];
  if (!secret) return null;
  const row = db.prepare(`
    SELECT s.*, u.email, u.email_verified
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ?
  `).get(hashToken(secret));
  if (!row || row.expires_at < now()) {
    if (row) db.prepare('DELETE FROM sessions WHERE id = ?').run(row.id);
    return null;
  }
  db.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
    .run(now(), now() + SESSION_MS, row.id);
  return row;
};

const requireAuth = (req, res, next) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Authentication required.' });
  req.session = session;
  next();
};

const requireMutationProtection = (req, res, next) => {
  if (!req.session) return next();
  const header = req.headers['x-csrf-token'];
  if (typeof header !== 'string' || header !== req.session.csrf_token) {
    return res.status(403).json({ error: 'Invalid CSRF token.' });
  }
  next();
};

app.get('/api/auth/me', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(200).json({ user: null });
  res.json({
    user: {
      id: session.user_id,
      email: session.email,
      emailVerified: Boolean(session.email_verified),
    },
    csrfToken: session.csrf_token,
  });
});

app.post('/api/auth/signup', async (req, res, next) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!validateEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!passwordRequirements(password)) {
    return res.status(400).json({ error: 'Password must contain 12+ characters, uppercase, lowercase, number and symbol.' });
  }
  const ip = req.ip || 'unknown';
  if (!rateLimit(`signup:${ip}:${email}`, 5, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many registration attempts. Try again later.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'This email is already registered.' });

  const id = crypto.randomUUID();
  const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
  const timestamp = now();
  db.prepare(`
    INSERT INTO users(id, email, password_hash, email_verified, created_at, updated_at)
    VALUES (?, ?, ?, 0, ?, ?)
  `).run(id, email, passwordHash, timestamp, timestamp);

  const verificationToken = randomToken();
  db.prepare(`
    INSERT INTO verification_tokens(token_hash, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(hashToken(verificationToken), id, now() + 24 * 60 * 60 * 1000);
  const baseUrl = process.env.APP_BASE_URL || `http://127.0.0.1:${port}`;
  try {
    await deliverMail({
      to: email,
      subject: 'Verify your HablaFlow account',
      text: `Verify your account: ${baseUrl}/api/auth/verify?token=${verificationToken}`,
      type: 'verify',
    });
  } catch (error) {
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return next(error);
  }

  res.status(201).json({
    message: 'Account created. Check your email to verify your account.',
  });
});

app.get('/api/auth/verify', (req, res) => {
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  if (!token || token.length > 200) return res.status(400).json({ error: 'Invalid verification token.' });
  const row = db.prepare('SELECT * FROM verification_tokens WHERE token_hash = ? AND used = 0').get(hashToken(token));
  if (!row || row.expires_at < now()) return res.status(400).json({ error: 'Verification link is invalid or expired.' });
  db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now(), row.user_id);
  db.prepare('UPDATE verification_tokens SET used = 1 WHERE token_hash = ?').run(hashToken(token));
  res.json({ message: 'Email verified. You can now sign in.' });
});

app.post('/api/auth/login', (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!validateEmail(email) || !password) return res.status(400).json({ error: 'Enter a valid email and password.' });

  const attemptKey = `${req.ip || 'unknown'}:${email}`;
  if (!rateLimit(`login:${attemptKey}`, 5, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.email_verified) return res.status(403).json({ error: 'Verify your email before signing in.' });

  loginAttempts.delete(`login:${attemptKey}`);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);

  const sessionSecret = randomToken();
  const sessionId = hashToken(sessionSecret);
  const csrfToken = randomToken(24);
  const timestamp = now();
  db.prepare(`
    INSERT INTO sessions(id, user_id, csrf_token, created_at, last_seen_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(sessionId, user.id, csrfToken, timestamp, timestamp, timestamp + SESSION_MS);

  res.cookie(sessionCookie, sessionSecret, {
    httpOnly: true,
    secure: production,
    sameSite: 'strict',
    maxAge: SESSION_MS,
    path: '/',
  });
  res.json({
    user: { id: user.id, email: user.email, emailVerified: true },
    csrfToken,
  });
});

app.post('/api/auth/logout', requireAuth, requireMutationProtection, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(req.session.id);
  res.clearCookie(sessionCookie, { httpOnly: true, secure: production, sameSite: 'strict', path: '/' });
  res.json({ message: 'Signed out.' });
});

app.post('/api/auth/forgot', async (req, res, next) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (validateEmail(email)) {
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (user) {
      db.prepare('DELETE FROM reset_tokens WHERE user_id = ?').run(user.id);
      const token = randomToken();
      db.prepare('INSERT INTO reset_tokens(token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .run(hashToken(token), user.id, now() + 60 * 60 * 1000);
      const baseUrl = process.env.APP_BASE_URL || `http://127.0.0.1:${port}`;
      try {
        await deliverMail({
          to: email,
          subject: 'Reset your HablaFlow password',
          text: `Reset your password: ${baseUrl}/?reset=${encodeURIComponent(token)}`,
          type: 'reset',
        });
      } catch (error) {
        return next(error);
      }
    }
  }
  res.json({
    message: 'If the email exists, password reset instructions are available.',
  });
});

app.post('/api/auth/reset', (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token : '';
  const password = req.body.password;
  if (!token || !passwordRequirements(password)) {
    return res.status(400).json({ error: 'Invalid token or password does not meet requirements.' });
  }
  const row = db.prepare('SELECT * FROM reset_tokens WHERE token_hash = ? AND used = 0').get(hashToken(token));
  if (!row || row.expires_at < now()) return res.status(400).json({ error: 'Reset link is invalid or expired.' });
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(bcrypt.hashSync(password, BCRYPT_ROUNDS), now(), row.user_id);
  db.prepare('UPDATE reset_tokens SET used = 1 WHERE token_hash = ?').run(hashToken(token));
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  res.json({ message: 'Password changed. Sign in with the new password.' });
});

app.put('/api/auth/password', requireAuth, requireMutationProtection, (req, res) => {
  const password = req.body.password;
  if (!passwordRequirements(password)) {
    return res.status(400).json({ error: 'Password must contain 12+ characters, uppercase, lowercase, number and symbol.' });
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(bcrypt.hashSync(password, BCRYPT_ROUNDS), now(), req.session.user_id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.session.user_id);
  res.clearCookie(sessionCookie, { httpOnly: true, secure: production, sameSite: 'strict', path: '/' });
  res.json({ message: 'Password changed. Sign in again.' });
});

app.delete('/api/auth/account', requireAuth, requireMutationProtection, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.session.user_id);
  res.clearCookie(sessionCookie, { httpOnly: true, secure: production, sameSite: 'strict', path: '/' });
  res.json({ message: 'Account and private data deleted.' });
});

app.get('/api/progress', requireAuth, (req, res) => {
  const row = db.prepare('SELECT progress FROM learning_progress WHERE user_id = ?').get(req.session.user_id);
  res.json({ progress: row ? JSON.parse(row.progress) : null });
});

app.put('/api/progress', requireAuth, requireMutationProtection, (req, res) => {
  if (!req.body.progress || typeof req.body.progress !== 'object') {
    return res.status(400).json({ error: 'Invalid progress payload.' });
  }
  db.prepare(`
    INSERT INTO learning_progress(user_id, progress, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET progress = excluded.progress, updated_at = excluded.updated_at
  `).run(req.session.user_id, JSON.stringify(req.body.progress).slice(0, 500000), now());
  res.json({ message: 'Progress saved.' });
});

app.get('/api/chat', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT message FROM chat_messages
    WHERE user_id = ?
    ORDER BY created_at ASC
  `).all(req.session.user_id).slice(-200);
  res.json({ messages: rows.map((row) => JSON.parse(row.message)) });
});

app.put('/api/chat', requireAuth, requireMutationProtection, (req, res) => {
  if (!Array.isArray(req.body.messages) || req.body.messages.length > 200) {
    return res.status(400).json({ error: 'Invalid chat payload.' });
  }
  db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(req.session.user_id);
  const insert = db.prepare('INSERT INTO chat_messages(user_id, message, created_at) VALUES (?, ?, ?)');
  const save = db.transaction((messages) => {
    for (const message of messages) {
      insert.run(req.session.user_id, JSON.stringify(message).slice(0, 10000), now());
    }
  });
  save(req.body.messages);
  res.json({ message: 'Chat saved.' });
});

app.delete('/api/chat', requireAuth, requireMutationProtection, (req, res) => {
  db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(req.session.user_id);
  res.json({ message: 'Chat cleared.' });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

app.use((error, _req, res, _next) => {
  const code = typeof error?.code === 'string' ? error.code : 'INTERNAL_ERROR';
  console.error('API request failed', { code });
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const tlsKeyPath = process.env.TLS_KEY_PATH;
const tlsCertPath = process.env.TLS_CERT_PATH;

if (tlsKeyPath && tlsCertPath) {
  try {
    const credentials = {
      key: fs.readFileSync(tlsKeyPath),
      cert: fs.readFileSync(tlsCertPath),
    };
    https.createServer(credentials, app).listen(port, '127.0.0.1', () => {
      console.info(`HablaFlow secure API listening with TLS on https://127.0.0.1:${port}`);
    });
  } catch {
    console.error('TLS certificate or key could not be loaded.');
    process.exit(1);
  }
} else {
  app.listen(port, '127.0.0.1', () => {
    console.info(`HablaFlow API listening locally on http://127.0.0.1:${port}`);
  });
}
