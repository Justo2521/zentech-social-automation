import crypto from 'crypto';

const COOKIE_NAME = 'zt_ops_session';

function getSecret() {
  return (process.env.DASHBOARD_PASSWORD || '').trim();
}

export function isAuthEnabled() {
  return getSecret().length > 0;
}

function signToken(secret) {
  return crypto.createHmac('sha256', secret).update('zentech-ops-v1').digest('hex');
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function isAuthenticated(req) {
  const secret = getSecret();
  if (!secret) return true; // Local dev without password set
  const cookies = parseCookies(req.headers?.cookie || '');
  const expected = signToken(secret);
  const actual = cookies[COOKIE_NAME] || '';
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export function verifyPassword(input) {
  const secret = getSecret();
  if (!secret) return true;
  const a = Buffer.from(String(input || '').trim());
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function makeSessionCookie() {
  const secret = getSecret();
  const token = signToken(secret || 'dev');
  const secure = process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
}

export function makeLogoutCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
