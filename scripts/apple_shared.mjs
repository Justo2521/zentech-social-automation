import 'dotenv/config';
import { google } from 'googleapis';
import { ShopifyService } from '../src/shopify.js';
import { APPLE_EXPANSIONS } from './apple_expansions.mjs';

export const shopify = new ShopifyService();
export const GMC_ACCOUNT = '764939295';
export const GMC_DATASOURCE = `accounts/${GMC_ACCOUNT}/dataSources/10797375765`;
export const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';
export const GOOGLE_YT_PUB = 'gid://shopify/Publication/263085359403';

export const APPLE_CSS = `<style>
.bordered-container{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1e293b;line-height:1.8;max-width:1050px;margin:16px auto;padding:25px;background:#fff;border:2px solid #e0e0e0;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.06)}
.bordered-container h2{font-size:1.38rem;color:#0f172a;margin:1.9rem 0 .8rem;padding-bottom:6px;border-bottom:2px solid #e2e8f0;font-weight:700}
.bordered-container h2:first-of-type{margin-top:0}
.bordered-container h3{font-size:1.08rem;color:#0f172a;margin:1.25rem 0 .45rem;font-weight:700}
.bordered-container p{margin:0 0 1.05rem}
.bordered-container a{color:#b91c1c;text-decoration:underline;font-weight:500}
.bordered-container ul,.bordered-container ol{margin:0 0 1.2rem;padding-left:1.35rem}
.bordered-container li{margin-bottom:.45rem}
.zt-table-wrap{overflow-x:auto;margin:1.2rem 0 1.6rem;border:1px solid #e2e8f0;border-radius:10px}
.zt-table{width:100%;border-collapse:collapse;font-size:.93rem;min-width:540px}
.zt-table th,.zt-table td{padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}
.zt-table th{background:#0f172a;color:#fff;font-weight:600}
.zt-table tbody tr:nth-child(even) td{background:#f8fafc}
.zt-table tr:last-child td{border-bottom:none}
.zt-faq-item{border-top:1px solid #e2e8f0;padding:11px 0}
.zt-faq-item:first-of-type{border-top:none}
.zt-btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}
.zentech-btn{display:inline-block;background:#000;color:#FFD700!important;text-decoration:none!important;font-weight:700;padding:11px 18px;border-radius:8px}
.zentech-btn:hover{opacity:.85}
</style>`;

export const BANNED_REGEX = /\b(refurbished|ex-uk|brand new|new|renewed|used|pre-owned|open box|best|ultimate|unmatched|seamless|tailored|utilize|tested|certified|tracked|insured|showroom|47 counties|all 47|official reseller|sealed box|in stock|verified|workshop|technicians|diagnostics|ksh|kes|shillings)\b|!/gi;

export function stripVisibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderTable(headers, rows) {
  return `<div class="zt-table-wrap"><table class="zt-table"><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function buildAppleProductHtml(cfg) {
  const specsRows = [
    ...cfg.specsR,
    ['Warranty', 'Warranty: contact us for the warranty terms for this item.']
  ];
  const tSpecs = renderTable(['Specification', 'Details'], specsRows);
  const tProsCons = renderTable(['5 Key Advantages', '5 Honest Limitations to Consider'], cfg.prosCons);
  const tComp = renderTable(cfg.compH, cfg.compR);
  const faqHtml = cfg.faqs.map(([q, a]) => `<div class="zt-faq-item"><h3>${q}</h3><p>${a}</p></div>`).join('\n');
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: cfg.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  };
  const waText = encodeURIComponent(`Hello Zentech Electronics, I would like to order the ${cfg.title}.`);
  const catBtn = `<a class="zentech-btn" href="${cfg.primaryCollectionUrl}">Browse All ${cfg.primaryCollectionLabel}</a>`;
  const waBtn = `<a class="zentech-btn" href="https://wa.me/254739238917?text=${waText}" rel="noopener noreferrer" target="_blank">Order on WhatsApp</a>`;

  return `${APPLE_CSS}
<div class="bordered-container">
<p>Warranty: contact us for the warranty terms for this item.</p>
${cfg.introHtml}
<h2>${cfg.shortModel} Official Technical Specifications</h2>
${tSpecs}
${cfg.deepDiveHtml}
${APPLE_EXPANSIONS[cfg.handle] || ''}
<h2>${cfg.shortModel} Pros and Cons for Kenyan Buyers</h2>
${tProsCons}
<h2>How ${cfg.shortModel} Compares Against Related Apple Models in Kenya</h2>
<p>${cfg.compIntro}</p>
${tComp}
<p>Explore the wider <a href="${cfg.primaryCollectionUrl}">${cfg.primaryCollectionLabel} collection at Zentech Electronics Kenya</a> or browse all <a href="/collections/apple-accessories">Apple accessories in Kenya</a> for side-by-side specifications and current Nairobi availability.</p>
<h2>Where to Buy ${cfg.shortModel} in Nairobi and Across Kenya</h2>
<p>Order the ${cfg.title} directly from Zentech Electronics Kenya at our Nairobi CBD shop located at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or call +254 739 238 917 before visiting. Buyers within Nairobi receive same-day doorstep delivery with cash-on-delivery available inside Nairobi, while customers in Mombasa, Kisumu, Nakuru, Eldoret, Thika, Nyeri, Naivasha, Machakos, and other towns across Kenya receive prompt nationwide courier dispatch.</p>
<div class="zt-btns">${catBtn}${waBtn}</div>
<h2>Frequently Asked Questions About ${cfg.shortModel} in Kenya</h2>
${faqHtml}
</div>
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`;
}

export async function getGmcToken() {
  const auth = new google.auth.GoogleAuth({
    keyFile: 'secrets/zentech-seo-367ee925621c.json',
    scopes: ['https://www.googleapis.com/auth/content']
  });
  return (await (await auth.getClient()).getAccessToken()).token;
}

export async function syncGmc(token, { productId, variantId, title, sku, gmcCat }) {
  const numProd = productId.split('/').pop();
  const numVar = variantId.split('/').pop();
  const offerId = `shopify_KE_${numProd}_${numVar}`;
  const url = `https://merchantapi.googleapis.com/products/v1/accounts/${GMC_ACCOUNT}/productInputs:insert?dataSource=${encodeURIComponent(GMC_DATASOURCE)}`;
  const body = {
    offerId,
    contentLanguage: 'en',
    feedLabel: 'KE',
    productAttributes: {
      title,
      brand: 'Apple',
      mpn: sku,
      condition: 'NEW',
      googleProductCategory: gmcCat
    }
  };
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: r.status, offerId };
}
