import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { pool, getSetting, setSetting } from './db.js';

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
let cachedGoogleCerts = { keys: [], expiresAt: 0 };

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)));
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;

  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)));
  });
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export async function getAuthSecret() {
  const envSecret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (envSecret && envSecret.trim()) return envSecret.trim();

  let dbSecret = await getSetting('AuthSecret');
  if (!dbSecret) {
    dbSecret = crypto.randomBytes(32).toString('hex');
    await setSetting('AuthSecret', dbSecret);
  }
  return dbSecret;
}

export function signToken(user, secret) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateResetCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashResetCode(code) {
  return crypto.createHash('sha256').update(String(code || '').trim()).digest('hex');
}

export async function sendResetCodeEmail({ to, name, code, shopName }) {
  const host = await getSetting('SmtpHost');
  const user = await getSetting('SmtpUser');
  const pass = await getSetting('SmtpPass');
  if (!host || !user || !pass) {
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const port = parseInt(await getSetting('SmtpPort', '587'), 10) || 587;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 30000,
    });

    await transporter.sendMail({
      from: user,
      to,
      subject: `${shopName} - Password Reset Code`,
      text: `Hello ${name},\n\nYour password reset code is: ${code}\nThis code will expire in 15 minutes.\n\nIf you did not request this, please ignore this email.`,
    });

    return { sent: true };
  } catch (err) {
    console.warn('Reset email failed:', err.message);
    return { sent: false, reason: 'send_failed' };
  }
}

async function fetchGoogleCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleCerts.keys.length && cachedGoogleCerts.expiresAt > now) {
    return cachedGoogleCerts.keys;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Google public keys');
  }
  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  cachedGoogleCerts = {
    keys,
    expiresAt: now + 60 * 60 * 1000,
  };
  return keys;
}

export async function verifyGoogleIdToken(idToken, expectedClientId) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw new Error('google_auth_failed');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    throw new Error('google_auth_failed');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('google_auth_failed');
  }

  let keys = await fetchGoogleCerts(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchGoogleCerts(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error('google_auth_failed');
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const verified = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    publicKey,
    Buffer.from(signatureB64, 'base64url')
  );
  if (!verified) {
    throw new Error('google_auth_failed');
  }

  const validIssuer = payload.iss === 'accounts.google.com' || payload.iss === 'https://accounts.google.com';
  const audMatches = Array.isArray(payload.aud)
    ? payload.aud.includes(expectedClientId)
    : payload.aud === expectedClientId;
  const nowSec = Math.floor(Date.now() / 1000);

  if (!validIssuer || !audMatches || !payload.exp || payload.exp < nowSec - 60) {
    throw new Error('google_auth_failed');
  }

  const email = normalizeEmail(payload.email);
  if (!email || payload.email_verified !== true || !payload.sub) {
    throw new Error('google_auth_failed');
  }

  return {
    googleId: String(payload.sub),
    email,
    name: String(payload.name || email.split('@')[0]).trim(),
    avatarUrl: payload.picture ? String(payload.picture) : null,
  };
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const secret = await getAuthSecret();
    const decoded = verifyToken(match[1], secret);
    if (!decoded) {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const { rows } = await pool.query(
      'SELECT id, name, email, role, auth_provider AS "authProvider", avatar_url AS "avatarUrl", (password_hash IS NOT NULL) AS "hasPassword", created_at FROM users WHERE id = $1',
      [decoded.sub]
    );
    if (!rows.length) {
      return res.status(401).json({ error: 'unauthorized' });
    }

    req.user = rows[0];
    return next();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
