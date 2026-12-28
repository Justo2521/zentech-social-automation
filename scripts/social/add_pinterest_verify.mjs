import { shopify } from '../apple_shared.mjs';

const MAIN_THEME_ID = 'gid://shopify/OnlineStoreTheme/175469986091';
const META_TAG = '<meta name="p:domain_verify" content="7af6ad52caa35317af252a6b9380b7b1"/>';

async function main() {
  const q = `query($id: ID!) {
    theme(id: $id) {
      files(filenames: ["layout/theme.liquid"], first: 1) {
        nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } }
      }
    }
  }`;
  const r = await shopify.throttledGraphql(q, { id: MAIN_THEME_ID });
  let content = r.theme.files.nodes[0].body.content;
  if (content.includes('7af6ad52caa35317af252a6b9380b7b1')) {
    console.log('Pinterest meta tag already present in layout/theme.liquid');
    return;
  }
  content = content.replace(/<head[^>]*>/i, (m) => `${m}\n  ${META_TAG}`);

  const u = await shopify.throttledGraphql(`mutation($themeId: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) {
    themeFilesUpsert(themeId: $themeId, files: $files) {
      upsertedThemeFiles { filename }
      userErrors { field message }
    }
  }`, {
    themeId: MAIN_THEME_ID,
    files: [{ filename: 'layout/theme.liquid', body: { type: 'TEXT', value: content } }],
  });
  if (u.themeFilesUpsert.userErrors?.length) throw new Error(JSON.stringify(u.themeFilesUpsert.userErrors));
  console.log('Added Pinterest verification tag to layout/theme.liquid');

  const live = await (await fetch('https://zentechelectronics.com/')).text();
  console.log('Live verification on https://zentechelectronics.com/:', live.includes('7af6ad52caa35317af252a6b9380b7b1') ? 'PASS' : 'FAIL');
}

main().catch(e => { console.error(e); process.exit(1); });
