import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const TOKEN = process.env.META_SYSTEM_USER_TOKEN;
if (!TOKEN) {
  console.error('META_SYSTEM_USER_TOKEN not found in .env');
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
  // 1. Check token validity & scopes
  const dbg = await (await fetch(`https://graph.facebook.com/v21.0/debug_token?input_token=${encodeURIComponent(TOKEN)}&access_token=${encodeURIComponent(TOKEN)}`)).json();
  const d = dbg.data || {};
  console.log('Token valid:', d.is_valid, '| type:', d.type, '| expires_at:', d.expires_at === 0 ? 'NEVER (Permanent)' : new Date(d.expires_at * 1000).toISOString());
  console.log('Granted scopes:', (d.scopes || []).join(', '));

  // 2. Discover Facebook Page ID & Instagram Business Account ID
  const acc = await (await fetch(`https://graph.facebook.com/v21.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(TOKEN)}`)).json();
  const pages = acc.data || [];
  console.log('Pages found:', pages.length);
  for (const p of pages) {
    console.log(`  FB Page: ${p.name} (ID: ${p.id}) | IG: ${p.instagram_business_account?.username || 'none'} (ID: ${p.instagram_business_account?.id || 'none'})`);
  }

  const zentech = pages.find(p => /zentech/i.test(p.name)) || pages[0];
  if (zentech) {
    upsertEnv('FB_PAGE_ID', zentech.id);
    if (zentech.instagram_business_account?.id) {
      upsertEnv('IG_USER_ID', zentech.instagram_business_account.id);
    }
    console.log(`Saved FB_PAGE_ID=${zentech.id} and IG_USER_ID=${zentech.instagram_business_account?.id || 'N/A'} to .env`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
