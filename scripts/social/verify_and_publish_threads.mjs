import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const TOKEN = process.env.THREADS_TOKEN;
if (!TOKEN) {
  console.error('THREADS_TOKEN not found in .env');
  process.exit(1);
}

function upsertEnv(key, val) {
  const envPath = path.resolve('.env');
  let content = fs.readFileSync(envPath, 'utf8');
  const re = new RegExp(`^${key}=.*$`, 'm');
  if (re.test(content)) content = content.replace(re, `${key}=${val}`);
  else content = content.trimEnd() + `\n${key}=${val}\n`;
  fs.writeFileSync(envPath, content);
}

async function main() {
  // 1. Fetch Threads profile & ID
  const meRes = await fetch(`https://graph.threads.net/v1.0/me?fields=id,username,name&access_token=${encodeURIComponent(TOKEN)}`);
  const me = await meRes.json();
  if (!me.id) throw new Error('Threads /me failed: ' + JSON.stringify(me));
  console.log(`Threads Connected: @${me.username} (ID: ${me.id})`);
  upsertEnv('THREADS_USER_ID', me.id);

  // 2. Publish a crisp Threads-native Kenyan tech debate post (<500 chars, zero year stamps, honest Ex-UK vs new framing)
  const text = [
    'Be honest Nairobi techies 👇',
    '',
    'If you have KSh 35,000 today for a work laptop, which one are you picking?',
    '',
    'A) Brand-new budget Celeron laptop',
    'B) Tested Ex-UK Core i5 business laptop (Dell Latitude / ThinkPad) with NVMe SSD',
    '',
    'We see both every day at our Bazaar Plaza Moi Avenue shop — curious what everyone here actually trusts.',
  ].join('\n');

  const cRes = await (await fetch(`https://graph.threads.net/v1.0/${me.id}/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ media_type: 'TEXT', text, access_token: TOKEN }),
  })).json();
  console.log('THREADS CONTAINER:', JSON.stringify(cRes));
  if (!cRes.id) throw new Error('Container creation failed: ' + JSON.stringify(cRes));

  await new Promise(r => setTimeout(r, 3000));
  const pRes = await (await fetch(`https://graph.threads.net/v1.0/${me.id}/threads_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: cRes.id, access_token: TOKEN }),
  })).json();
  console.log('THREADS LIVE RESULT:', JSON.stringify(pRes));
}

main().catch(e => { console.error(e.message); process.exit(1); });
