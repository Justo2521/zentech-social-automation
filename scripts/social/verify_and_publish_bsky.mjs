import 'dotenv/config';
import fs from 'fs';
import sharp from 'sharp';

const RAW_HANDLE = process.env.BSKY_HANDLE || '';
const HANDLE = RAW_HANDLE.replace(/^https?:\/\/bsky\.app\/profile\//i, '').replace(/^@/, '').trim();
const PASS = (process.env.BSKY_APP_PASSWORD || '').trim();

if (!HANDLE || !PASS) {
  console.error('Missing BSKY_HANDLE or BSKY_APP_PASSWORD in .env');
  process.exit(1);
}

const SRC_PNG = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc/zentech_spec_flyer.png';

async function main() {
  // 1. Authenticate via AT Protocol createSession
  const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: HANDLE, password: PASS }),
  });
  const sess = await sessRes.json();
  if (!sess.accessJwt) throw new Error('Bluesky login failed: ' + JSON.stringify(sess));
  console.log(`Bluesky Connected: @${sess.handle} (DID: ${sess.did})`);

  // 2. Upload crisp JPEG (<950KB for Bluesky blob limit)
  const jpgBuf = await sharp(SRC_PNG).resize(900, 1125).jpeg({ quality: 86 }).toBuffer();
  const blobRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.uploadBlob', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sess.accessJwt}`,
      'Content-Type': 'image/jpeg',
    },
    body: jpgBuf,
  });
  const blobJson = await blobRes.json();
  if (!blobJson.blob) throw new Error('Blob upload failed: ' + JSON.stringify(blobJson));

  // 3. Publish live post (respects sealed-box rule, <=300 chars, zero year stamps)
  const text =
    'Tecno Camon 50 Pro (8GB + 256GB) — KSh 43,400 live in Nairobi CBD.\n\n' +
    'Inspect the sealed box & verify serial/IMEI at The Bazaar Plaza, Moi Avenue (Suite 1038) before paying.\n\n' +
    'WhatsApp: +254 739 238 917 (Ref: BSKY-W1-01)\n#KenyaTech #Nairobi';

  const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sess.accessJwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      repo: sess.did,
      collection: 'app.bsky.feed.post',
      record: {
        $type: 'app.bsky.feed.post',
        text,
        createdAt: new Date().toISOString(),
        embed: {
          $type: 'app.bsky.embed.images',
          images: [
            {
              alt: 'Tecno Camon 50 Pro 8GB 256GB Price in Kenya KSh 43,400 at Zentech Electronics Nairobi CBD',
              image: blobJson.blob,
              aspectRatio: { width: 900, height: 1125 },
            },
          ],
        },
      },
    }),
  });
  const postJson = await postRes.json();
  if (!postJson.uri) throw new Error('Post failed: ' + JSON.stringify(postJson));
  const rkey = postJson.uri.split('/').pop();
  console.log('BLUESKY LIVE POST:', `https://bsky.app/profile/${sess.handle}/post/${rkey}`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
