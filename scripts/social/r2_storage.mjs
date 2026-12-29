import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

export function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET
  );
}

function signR2Request({ method, key, body = Buffer.alloc(0), contentType = '' }) {
  const accountId = process.env.R2_ACCOUNT_ID.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY.trim();
  const bucket = process.env.R2_BUCKET.trim();

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const cleanKey = key.replace(/^\/+/, '');
  const canonicalUri = `/${bucket}/${cleanKey.split('/').map(encodeURIComponent).join('/')}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const headers = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headers['content-type'] = contentType;

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map(k => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, 'auto');
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `https://${host}${canonicalUri}`,
    headers: {
      ...headers,
      Authorization: authorization,
    },
  };
}

export async function putR2Object(key, buffer, contentType = 'application/octet-stream') {
  if (!isR2Configured()) throw new Error('Cloudflare R2 env vars missing');
  const { url, headers } = signR2Request({ method: 'PUT', key, body: buffer, contentType });
  const res = await fetch(url, { method: 'PUT', headers, body: buffer });
  if (!res.ok) throw new Error(`R2 PUT ${key} failed (${res.status}): ${await res.text()}`);
  const pubBase = (process.env.R2_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  return pubBase ? `${pubBase}/${key.replace(/^\/+/, '')}` : url;
}

export async function getR2Json(key) {
  if (!isR2Configured()) return null;
  const { url, headers } = signR2Request({ method: 'GET', key });
  const res = await fetch(url, { method: 'GET', headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 GET ${key} failed (${res.status}): ${await res.text()}`);
  return res.json();
}

export async function getR2Buffer(key) {
  if (!isR2Configured()) return null;
  const { url, headers } = signR2Request({ method: 'GET', key });
  const res = await fetch(url, { method: 'GET', headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 GET ${key} failed (${res.status}): ${await res.text()}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function uploadCarouselToR2(slidePaths, prefix) {
  if (!isR2Configured() || !slidePaths?.length) return [];
  const urls = [];
  for (const p of slidePaths) {
    if (!fs.existsSync(p)) continue;
    const ext = path.extname(p).toLowerCase();
    const ct = ext === '.webp' ? 'image/webp' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    const key = `${prefix.replace(/\/+$/, '')}/${path.basename(p)}`;
    const pubUrl = await putR2Object(key, fs.readFileSync(p), ct);
    urls.push(pubUrl);
  }
  return urls;
}

const X_TOKEN_R2_KEY = 'private/x_oauth_token.json';

export async function loadXTokensFromR2() {
  try {
    return await getR2Json(X_TOKEN_R2_KEY);
  } catch {
    return null;
  }
}

export async function saveXTokensToR2(tokenObj) {
  if (!isR2Configured()) return false;
  await putR2Object(X_TOKEN_R2_KEY, Buffer.from(JSON.stringify(tokenObj, null, 2)), 'application/json');
  return true;
}

const YT_TOKEN_R2_KEY = 'private/youtube_oauth_token.json';

export async function loadYouTubeTokensFromR2() {
  try {
    return await getR2Json(YT_TOKEN_R2_KEY);
  } catch {
    return null;
  }
}

export async function saveYouTubeTokensToR2(tokenObj) {
  if (!isR2Configured()) return false;
  await putR2Object(YT_TOKEN_R2_KEY, Buffer.from(JSON.stringify(tokenObj, null, 2)), 'application/json');
  return true;
}
