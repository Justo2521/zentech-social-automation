import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import crypto from 'crypto';

const CLIENT_ID = (process.env.X_CLIENT_ID || '').trim();
const CLIENT_SECRET = (process.env.X_CLIENT_SECRET || '').trim();
const PORT = 8766;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;
const TOKEN_PATH = 'secrets/x_oauth_token.json';

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Missing X_CLIENT_ID or X_CLIENT_SECRET in .env');
  process.exit(1);
}

const codeVerifier = crypto.randomBytes(32).toString('base64url');
const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
const state = crypto.randomBytes(16).toString('hex');

const scopes = ['tweet.read', 'tweet.write', 'users.read', 'offline.access', 'media.write'];
const authUrl =
  'https://x.com/i/oauth2/authorize?' +
  new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: scopes.join(' '),
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  }).toString();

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
    res.end(`<h2>X Auth Failed: ${err || 'No code'}</h2>`);
    server.close();
    process.exit(1);
  }
  try {
    const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
    const tokRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        redirect_uri: REDIRECT_URI,
        code_verifier: codeVerifier,
      }).toString(),
    });
    const tokens = await tokRes.json();
    if (!tokens.access_token) throw new Error('Token exchange failed: ' + JSON.stringify(tokens));

    fs.writeFileSync(TOKEN_PATH, JSON.stringify({ ...tokens, saved_at: new Date().toISOString() }, null, 2), 'utf8');

    const meRes = await fetch('https://api.x.com/2/users/me', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const me = await meRes.json();
    const uname = me.data?.username || 'unknown';
    const uid = me.data?.id || 'unknown';
    console.log(`X_AUTH_OK: @${uname} (${uid})`);

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<h2>X Connected!</h2><p>Account: <b>@${uname}</b> (${uid})</p><p>You can close this tab and return to chat.</p>`);
    server.close();
    process.exit(0);
  } catch (e) {
    console.error('X_AUTH_ERR:', e.message);
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end(`<h2>Error</h2><pre>${e.message}</pre>`);
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('X_AUTH_URL:', authUrl);
});
