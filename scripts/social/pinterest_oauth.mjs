import 'dotenv/config';
import http from 'http';
import fs from 'fs';
import path from 'path';

const APP_ID = process.env.PINTEREST_APP_ID;
const APP_SECRET = process.env.PINTEREST_APP_SECRET;
const REDIRECT_URI = 'http://localhost:3000/callback';
const SCOPES = 'boards:read,boards:write,pins:read,pins:write,user_accounts:read';

if (!APP_ID || !APP_SECRET) {
  console.error('Missing PINTEREST_APP_ID or PINTEREST_APP_SECRET in .env');
  process.exit(1);
}

const authUrl =
  `https://www.pinterest.com/oauth/?client_id=${encodeURIComponent(APP_ID)}` +
  `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
  `&response_type=code` +
  `&scope=${encodeURIComponent(SCOPES)}`;

function upsertEnv(key, val) {
  const envPath = path.resolve('.env');
  let content = fs.readFileSync(envPath, 'utf8');
  const re = new RegExp(`^${key}=.*$`, 'm');
  if (re.test(content)) content = content.replace(re, `${key}=${val}`);
  else content = content.trimEnd() + `\n${key}=${val}\n`;
  fs.writeFileSync(envPath, content);
}

const server = http.createServer(async (req, res) => {
  if (!req.url?.startsWith('/callback')) { res.writeHead(404); res.end('Not found'); return; }
  const url = new URL(req.url, 'http://localhost:3000');
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error_description') || url.searchParams.get('error');
  if (err || !code) {
    res.writeHead(400, { 'Content-Type': 'text/html' });
    res.end(`<h2>Pinterest OAuth Error</h2><p>${err || 'No code'}</p>`);
    console.error('Pinterest OAuth Error:', err);
    server.close();
    process.exit(1);
  }

  try {
    const basic = Buffer.from(`${APP_ID}:${APP_SECRET}`).toString('base64');
    const tokRes = await fetch('https://api.pinterest.com/v5/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
      }),
    });
    const tok = await tokRes.json();
    if (!tok.access_token) throw new Error(JSON.stringify(tok));

    upsertEnv('PINTEREST_ACCESS_TOKEN', tok.access_token);
    if (tok.refresh_token) upsertEnv('PINTEREST_REFRESH_TOKEN', tok.refresh_token);

    // Fetch boards
    const bRes = await fetch('https://api.pinterest.com/v5/boards?page_size=25', {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    });
    const boards = await bRes.json();
    const list = (boards.items || []).map(b => `${b.id} (${b.name})`).join(', ');

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<h2>Pinterest Connected!</h2><p>Tokens saved to .env. Boards found: ${list || 'none yet'}. You can close this tab.</p>`);
    console.log('SUCCESS! Saved PINTEREST_ACCESS_TOKEN & PINTEREST_REFRESH_TOKEN to .env');
    console.log('Boards:', list || 'none');
    setTimeout(() => { server.close(); process.exit(0); }, 500);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end(`<h2>Token Exchange Failed</h2><pre>${e.message}</pre>`);
    console.error('Token exchange failed:', e.message);
    server.close();
    process.exit(1);
  }
});

server.listen(3000, () => {
  console.log('Pinterest OAuth listener ready on http://localhost:3000/callback');
  console.log('OPEN THIS URL:');
  console.log(authUrl);
});
