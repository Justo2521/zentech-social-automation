export function getBusinesses() {
  return [
    {
      id: 'zentech',
      name: 'Zentech Electronics Kenya',
      shortName: 'Zentech',
      accent: '#2563eb',
      domain: 'https://zentechelectronics.com',
      location: 'The Bazaar Plaza, Moi Ave, 10th Fl, Suite 1038, Nairobi CBD',
      githubRepo: 'Justo2521/zentech-social-automation',
      githubToken: (process.env.GITHUB_DISPATCH_PAT || '').trim(),
      metaToken: (process.env.META_SYSTEM_USER_TOKEN || '').trim(),
      fbPageId: (process.env.FB_PAGE_ID || '1530302712579320').trim(),
      igUserId: (process.env.IG_USER_ID || '').trim(),
      gbp: {
        clientId: (process.env.GBP_CLIENT_ID || '').trim(),
        clientSecret: (process.env.GBP_CLIENT_SECRET || '').trim(),
        refreshToken: (process.env.GBP_REFRESH_TOKEN || '').trim(),
        accountId: '104773645399114191606',
        locationId: '13663091737134667306',
        mapsUrl: 'https://www.google.com/maps/place/?q=place_id:ChIJV5caLycRLxgRBTgS9H0iiN8',
      },
      shopify: {
        store: (process.env.SHOPIFY_STORE || '').trim(),
        clientId: (process.env.SHOPIFY_CLIENT_ID || '').trim(),
        clientSecret: (process.env.SHOPIFY_CLIENT_SECRET || '').trim(),
      },
      workflows: [
        { file: 'exact-clock-dispatcher.yml', label: 'Exact-Clock Dispatcher', cadence: '16x/day', dispatchInputs: { dry_run: 'true' } },
        { file: 'instagram-daily.yml', label: 'Instagram Feed', cadence: '1x/day', dispatchInputs: { live: 'true', force: 'false' } },
        { file: 'stories-daily.yml', label: 'IG + FB Stories', cadence: '5x/day', dispatchInputs: { live: 'true', force: 'false' } },
        { file: 'tiktok-daily.yml', label: 'TikTok Photo Mode', cadence: '2x/day', dispatchInputs: { slot: 'auto', dry_run: 'false' } },
        { file: 'pinterest-daily.yml', label: 'Pinterest Fresh Pins', cadence: '5x/day', dispatchInputs: { live: 'true', force: 'false' } },
        { file: 'facebook-daily.yml', label: 'Facebook Page', cadence: '2x/day', dispatchInputs: { slot: 'slot1', live: 'true' } },
        { file: 'linkedin-daily.yml', label: 'LinkedIn', cadence: '2x/day', dispatchInputs: { slot: 'auto', dry_run: 'false' } },
        { file: 'x-daily.yml', label: 'X (Twitter)', cadence: '3x/day', dispatchInputs: { slot: 'auto', dry_run: 'false' } },
        { file: 'threads-daily.yml', label: 'Threads', cadence: '2x/day', dispatchInputs: { slot: 'auto', dry_run: 'false' } },
        { file: 'bluesky-daily.yml', label: 'Bluesky', cadence: '2x/day', dispatchInputs: { slot: 'auto', mode: 'live' } },
        { file: 'youtube-daily.yml', label: 'YouTube Shorts', cadence: '1x/day', dispatchInputs: { live: 'true' } },
        { file: 'gbp-daily.yml', label: 'GBP Daily Posts', cadence: '1x/day', dispatchInputs: { dry_run: 'false' } },
        { file: 'gbp-media-weekly.yml', label: 'GBP Shop Photos & Videos', cadence: '4x/week', dispatchInputs: { dry_run: 'false' } },
      ],
      quickLinks: [
        { label: 'WhatsApp Web', url: 'https://web.whatsapp.com/' },
        { label: 'TikTok Inbox', url: 'https://www.tiktok.com/messages' },
        { label: 'LinkedIn Inbox', url: 'https://www.linkedin.com/messaging/' },
        { label: 'X Notifications', url: 'https://x.com/notifications' },
        { label: 'Pinterest', url: 'https://www.pinterest.com/' },
        { label: 'GitHub Actions', url: 'https://github.com/Justo2521/zentech-social-automation/actions' },
      ],
    },
    {
      id: 'kea_growth',
      name: 'Kea Growth',
      shortName: 'Kea Growth',
      accent: '#10b981',
      domain: process.env.KEA_DOMAIN || '',
      location: process.env.KEA_LOCATION || 'Nairobi, Kenya',
      githubRepo: (process.env.KEA_GITHUB_REPO || 'Justo2521/kea-growth-social-automation').trim(),
      githubToken: (process.env.KEA_GITHUB_PAT || process.env.GITHUB_DISPATCH_PAT || '').trim(),
      metaToken: (process.env.KEA_META_TOKEN || '').trim(),
      fbPageId: (process.env.KEA_FB_PAGE_ID || '').trim(),
      igUserId: (process.env.KEA_IG_USER_ID || '').trim(),
      gbp: {
        clientId: (process.env.KEA_GBP_CLIENT_ID || '').trim(),
        clientSecret: (process.env.KEA_GBP_CLIENT_SECRET || '').trim(),
        refreshToken: (process.env.KEA_GBP_REFRESH_TOKEN || '').trim(),
        accountId: (process.env.KEA_GBP_ACCOUNT_ID || '').trim(),
        locationId: (process.env.KEA_GBP_LOCATION_ID || '').trim(),
        mapsUrl: (process.env.KEA_GBP_MAPS_URL || '').trim(),
      },
      shopify: { store: '', clientId: '', clientSecret: '' },
      workflows: [],
      quickLinks: [
        { label: 'WhatsApp Web', url: 'https://web.whatsapp.com/' },
        { label: 'Meta Business Suite', url: 'https://business.facebook.com/latest/inbox/all' },
      ],
    },
  ];
}

export function getBusinessById(id) {
  const list = getBusinesses();
  return list.find((b) => b.id === id) || list[0];
}
