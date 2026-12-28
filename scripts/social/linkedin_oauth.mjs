import 'dotenv/config';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
const REDIRECT_URI = 'http://localhost:3000/callback';
const SCOPES = process.argv.includes('--org')
  ? 'openid profile email w_member_social w_organization_social'
  : 'openid profile email w_member_social';

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Missing LINKEDIN_CLIENT_ID or LINKEDIN_CLIENT_SECRET in .env');
  process.exit(1);
}

const authUrl =
  `https://www.linkedin.com/oauth/v2/authorization?response_type=code` +
  `&client_id=${encodeURIComponent(CLIENT_ID)}` +
  `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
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
  if (!req.url?.startsWith('/callback')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const url = new URL(req.url, 'http://localhost:3000');
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error_description') || url.searchParams.get('error');
  if (err || !code) {
    res.writeHead(400, { 'Content-Type': 'text/html' });
    res.end(`<h2>LinkedIn OAuth Error</h2><p>${err || 'No code returned'}</p>`);
    console.error('OAuth Error:', err);
    server.close();
    process.exit(1);
  }

  try {
    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenJson.access_token) throw new Error(JSON.stringify(tokenJson));

    const accessToken = tokenJson.access_token;
    const expiresInDays = Math.round((tokenJson.expires_in || 5184000) / 86400);

    // Fetch userinfo to get member URN (sub)
    const meRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const me = await meRes.json();
    const personUrn = me.sub ? `urn:li:person:${me.sub}` : '';

    upsertEnv('LINKEDIN_ACCESS_TOKEN', accessToken);
    if (personUrn) upsertEnv('LINKEDIN_PERSON_URN', personUrn);

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<h2>LinkedIn Connected!</h2><p>Saved token (${expiresInDays} days) and URN (${personUrn}) to .env. You can close this tab.</p>`);
    console.log(`SUCCESS! Saved LINKEDIN_ACCESS_TOKEN (${expiresInDays}d) and LINKEDIN_PERSON_URN=${personUrn} (${me.name || ''}) to .env`);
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
  console.log('OAuth listener ready on http://localhost:3000/callback');
  console.log('OPEN THIS URL IN YOUR BROWSER:');
  console.log(authUrl);
});
