import fs from 'fs';
import http from 'http';
import { OAuth2Client } from 'google-auth-library';

const SECRET_PATH = 'secrets/client_secret_563136987316-7o16u550bif34qlcgohg0ubm1a04ljdv.apps.googleusercontent.com.json';
const TOKEN_PATH = 'secrets/youtube_oauth_token.json';
const PORT = 8765;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;

const rawCreds = JSON.parse(fs.readFileSync(SECRET_PATH, 'utf8'));
const creds = rawCreds.installed || rawCreds.web;
const oAuth2Client = new OAuth2Client(creds.client_id, creds.client_secret, REDIRECT_URI);

const authUrl = oAuth2Client.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: [
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/youtube.force-ssl',
  ],
});

const server = http.createServer(async (req, res) => {
  if (!req.url.startsWith('/callback')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error');
  if (err || !code) {
    res.writeHead(400, { 'Content-Type': 'text/html' });
    res.end(`<h2>YouTube Auth Failed: ${err || 'No code'}</h2>`);
    server.close();
    process.exit(1);
  }
  try {
    const { tokens } = await oAuth2Client.getToken(code);
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2), 'utf8');
    oAuth2Client.setCredentials(tokens);

    const chRes = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    );
    const chData = await chRes.json();
    const ch = chData.items?.[0];
    const title = ch?.snippet?.title || 'Unknown Channel';
    const id = ch?.id || 'Unknown ID';

    console.log(`YOUTUBE_AUTH_OK: ${title} (${id})`);
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<h2>YouTube Connected!</h2><p>Channel: <b>${title}</b> (${id})</p><p>You can close this tab and return to chat.</p>`);
    server.close();
    process.exit(0);
  } catch (e) {
    console.error('YOUTUBE_AUTH_ERR:', e.message);
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end(`<h2>Error</h2><pre>${e.message}</pre>`);
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('YOUTUBE_AUTH_URL:', authUrl);
});
