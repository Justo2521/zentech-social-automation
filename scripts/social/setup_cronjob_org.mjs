import 'dotenv/config';

const cronKey = (process.env.CRONJOB_ORG_API_KEY || '').trim();
const ghPat = (process.env.GITHUB_DISPATCH_PAT || '').trim();

if (!cronKey || !ghPat) {
  console.error('Missing env vars:', !cronKey ? 'CRONJOB_ORG_API_KEY' : '', !ghPat ? 'GITHUB_DISPATCH_PAT' : '');
  process.exit(1);
}

const dispatchUrl =
  'https://api.github.com/repos/Justo2521/zentech-social-automation/actions/workflows/exact-clock-dispatcher.yml/dispatches';

// 1) Verify GitHub PAT with a safe dry_run dispatch
const ghRes = await fetch(dispatchUrl, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${ghPat}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'zentech-cron-setup',
  },
  body: JSON.stringify({ ref: 'main', inputs: { dry_run: 'true' } }),
});
console.log('GitHub dry-run dispatch status:', ghRes.status);
if (!ghRes.ok) {
  console.error('GitHub dispatch failed:', await ghRes.text());
  process.exit(1);
}

// 2) List existing cron-job.org jobs
const listRes = await fetch('https://api.cron-job.org/jobs', {
  headers: { Authorization: `Bearer ${cronKey}` },
});
if (!listRes.ok) {
  console.error('cron-job.org list failed:', listRes.status, await listRes.text());
  process.exit(1);
}
const listData = await listRes.json();
const existingTitles = new Set((listData.jobs || []).map((j) => j.title));
console.log('Existing cron-job.org jobs:', (listData.jobs || []).length);

const jobsToCreate = [
  {
    title: 'Zentech Exact Clock (:00 EAT)',
    hours: [8, 10, 12, 13, 15, 18, 19, 21],
    minutes: [0],
  },
  {
    title: 'Zentech Exact Clock (:30 EAT)',
    hours: [8, 11, 12, 14, 17, 18, 19, 20],
    minutes: [30],
  },
];

for (const cfg of jobsToCreate) {
  if (existingTitles.has(cfg.title)) {
    console.log('Already exists, skipping:', cfg.title);
    continue;
  }
  const payload = {
    job: {
      url: dispatchUrl,
      title: cfg.title,
      enabled: true,
      saveResponses: true,
      requestMethod: 1, // POST
      schedule: {
        timezone: 'Africa/Nairobi',
        expiresAt: 0,
        hours: cfg.hours,
        mdays: [-1],
        minutes: cfg.minutes,
        months: [-1],
        wdays: [-1],
      },
      extendedData: {
        headers: {
          Authorization: `Bearer ${ghPat}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ref: 'main' }),
      },
    },
  };
  const res = await fetch('https://api.cron-job.org/jobs', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${cronKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  console.log(`Create "${cfg.title}" -> HTTP ${res.status}:`, text);
  await new Promise((r) => setTimeout(r, 1500));
}

// 3) Re-list to confirm both enabled jobs & next execution times
const verifyRes = await fetch('https://api.cron-job.org/jobs', {
  headers: { Authorization: `Bearer ${cronKey}` },
});
const verifyData = await verifyRes.json();
for (const j of verifyData.jobs || []) {
  const nextEat = j.nextExecution
    ? new Date(j.nextExecution * 1000).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })
    : 'n/a';
  console.log(`VERIFIED Job #${j.jobId} | ${j.title} | enabled=${j.enabled} | next=${nextEat} EAT`);
}
