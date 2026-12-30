import 'dotenv/config';
import fs from 'fs';
import { OAuth2Client } from 'google-auth-library';

const SECRET_PATH = 'secrets/client_secret_563136987316-7o16u550bif34qlcgohg0ubm1a04ljdv.apps.googleusercontent.com.json';
const TOKEN_PATH = 'secrets/gbp_oauth_token.json';

export const GBP_CONFIG = {
  accountId: '104773645399114191606',
  locationId: '13663091737134667306',
  storeCode: '15191384691433462257',
  placeId: 'ChIJV5caLycRLxgRBTgS9H0iiN8'
};

export async function getGBPClient() {
  // Cloud-first: use GBP_CLIENT_ID / GBP_CLIENT_SECRET / GBP_REFRESH_TOKEN from .env / GitHub ENV_FILE
  if (process.env.GBP_CLIENT_ID && process.env.GBP_CLIENT_SECRET && process.env.GBP_REFRESH_TOKEN) {
    const oAuth2Client = new OAuth2Client(process.env.GBP_CLIENT_ID, process.env.GBP_CLIENT_SECRET);
    oAuth2Client.setCredentials({ refresh_token: process.env.GBP_REFRESH_TOKEN });
    return oAuth2Client;
  }

  if (!fs.existsSync(SECRET_PATH) || !fs.existsSync(TOKEN_PATH)) {
    throw new Error('GBP credentials not found in .env (GBP_CLIENT_ID/SECRET/REFRESH_TOKEN) or secrets/');
  }

  const rawCreds = JSON.parse(fs.readFileSync(SECRET_PATH, 'utf8'));
  const creds = rawCreds.installed || rawCreds.web;
  const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));

  const oAuth2Client = new OAuth2Client(creds.client_id, creds.client_secret);
  oAuth2Client.setCredentials(tokens);

  oAuth2Client.on('tokens', (newTokens) => {
    const updated = { ...tokens, ...newTokens };
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(updated, null, 2), 'utf8');
  });

  return oAuth2Client;
}

export async function fetchWithAuth(url, options = {}) {
  const client = await getGBPClient();
  const token = (await client.getAccessToken()).token;
  const headers = {
    ...options.headers,
    Authorization: `Bearer ${token}`
  };
  return fetch(url, { ...options, headers });
}

export async function getGBPLocationDetails() {
  const readMask = 'name,title,storeCode,storefrontAddress,websiteUri,phoneNumbers,categories,regularHours,metadata';
  const url = `https://mybusinessbusinessinformation.googleapis.com/v1/locations/${GBP_CONFIG.locationId}?readMask=${readMask}`;
  const res = await fetchWithAuth(url);
  if (!res.ok) throw new Error(`GBP Location fetch failed: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function getGBPReviews() {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/reviews`;
  const res = await fetchWithAuth(url);
  if (!res.ok) throw new Error(`GBP Reviews fetch failed: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function getGBPPosts() {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/localPosts`;
  const res = await fetchWithAuth(url);
  if (!res.ok) throw new Error(`GBP Posts fetch failed: ${res.status} ${res.statusText}`);
  return res.json();
}

export async function createGBPPost(postData) {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/localPosts`;
  const res = await fetchWithAuth(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(postData)
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Create post failed: ${JSON.stringify(err)}`);
  }
  return res.json();
}

export async function listGBPMedia() {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/media`;
  const res = await fetchWithAuth(url);
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`List GBP media failed (${res.status}): ${err}`);
  }
  return res.json();
}

export async function createGBPMedia({ mediaFormat = 'PHOTO', category = 'ADDITIONAL', sourceUrl, description = '' }) {
  const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/media`;
  const body = {
    mediaFormat,
    locationAssociation: { category },
    sourceUrl,
  };
  if (description) body.description = description;
  const res = await fetchWithAuth(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Create GBP media failed (${res.status}): ${err}`);
  }
  return res.json();
}

export async function uploadGBPMediaBytes({ mediaFormat = 'VIDEO', category = 'ADDITIONAL', buffer, contentType = 'video/mp4', description = '' }) {
  // 1) Start upload to get resourceName
  const startUrl = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/media:startUpload`;
  const startRes = await fetchWithAuth(startUrl, { method: 'POST' });
  if (!startRes.ok) {
    throw new Error(`GBP startUpload failed (${startRes.status}): ${await startRes.text()}`);
  }
  const { resourceName } = await startRes.json();

  // 2) Upload raw bytes to Google upload endpoint
  const uploadUrl = `https://mybusiness.googleapis.com/upload/v1/media/${resourceName}?upload_type=media`;
  const upRes = await fetchWithAuth(uploadUrl, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: buffer,
  });
  if (!upRes.ok) {
    throw new Error(`GBP media bytes upload failed (${upRes.status}): ${await upRes.text()}`);
  }

  // 3) Create media item referencing dataRef.resourceName
  const createUrl = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/media`;
  const body = {
    mediaFormat,
    locationAssociation: { category },
    dataRef: { resourceName },
  };
  if (description) body.description = description;
  const createRes = await fetchWithAuth(createUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!createRes.ok) {
    throw new Error(`GBP createMedia from dataRef failed (${createRes.status}): ${await createRes.text()}`);
  }
  return createRes.json();
}
