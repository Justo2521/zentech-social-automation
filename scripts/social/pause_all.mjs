import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const PAUSE_FILE = path.resolve('social_ops/state/PAUSE');
const BUFFER_ORG_ID = '6b2bb996a3172cbae8be0d53';
const DRY_RUN = process.argv.includes('--dry-run');
const reasonArg = process.argv.find(a => a.startsWith('--reason='));
const reason = reasonArg ? reasonArg.slice('--reason='.length) : 'Manual one-tap PAUSE activated';

async function clearBufferScheduledQueue() {
  const token = process.env.BUFFER_API_KEY;
  if (!token) return { checked: false, cleared: 0, note: 'BUFFER_API_KEY missing' };

  const query = `query {
    posts(input: { organizationId: "${BUFFER_ORG_ID}", filter: { status: [scheduled] } }) {
      edges { node { id status dueAt channelId text } }
    }
  }`;

  const res = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json();
  const edges = json?.data?.posts?.edges || [];

  let cleared = 0;
  const failed = [];
  for (const { node } of edges) {
    if (DRY_RUN) {
      cleared++;
      continue;
    }
    const delRes = await fetch('https://api.buffer.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        query: `mutation DeletePost($input: DeletePostInput!) {
          deletePost(input: $input) {
            ... on DeletePostSuccess { id }
            ... on MutationError { message }
          }
        }`,
        variables: { input: { id: node.id } },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const delJson = await delRes.json();
    if (delJson?.data?.deletePost?.id || !delJson?.errors) cleared++;
    else failed.push({ id: node.id, error: delJson?.errors?.[0]?.message || 'delete failed' });
  }

  return { checked: true, found: edges.length, cleared, failed };
}

function disableScheduledTasks() {
  if (DRY_RUN) return 'dry-run (tasks not modified)';
  try {
    const out = execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Get-ScheduledTask -TaskName 'Zentech-Social-*' -ErrorAction SilentlyContinue | Where-Object { $_.TaskName -notmatch 'Weekly-KPI' } | ForEach-Object { Disable-ScheduledTask -TaskName $_.TaskName | Out-Null; "$($_.TaskName)=Disabled" }`,
    ], { encoding: 'utf8' });
    return out.trim() || 'no matching tasks found';
  } catch (err) {
    return `task disable warning: ${err.message}`;
  }
}

async function main() {
  fs.mkdirSync(path.dirname(PAUSE_FILE), { recursive: true });
  const payload = {
    paused: true,
    pausedAt: new Date().toISOString(),
    reason,
    pausedBy: 'pause_all.mjs',
  };
  if (!DRY_RUN) {
    fs.writeFileSync(PAUSE_FILE, JSON.stringify(payload, null, 2) + '\n');
  }

  const taskStatus = disableScheduledTasks();
  const bufferStatus = await clearBufferScheduledQueue();

  console.log(`=== ZENTECH SOCIAL PAUSE (${DRY_RUN ? 'DRY-RUN' : 'ACTIVE'}) ===`);
  console.log('PAUSE file:', PAUSE_FILE);
  console.log('Tasks:', taskStatus);
  console.log('Buffer scheduled queue:', JSON.stringify(bufferStatus));
}

main().catch(err => { console.error(err); process.exit(1); });
