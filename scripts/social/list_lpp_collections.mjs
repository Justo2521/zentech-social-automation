import { shopify } from '../apple_shared.mjs';

const q = `query {
  collections(first: 50, query: "title:*Lipa* OR handle:*lipa*") {
    nodes { handle title productsCount { count } }
  }
}`;
const r = await shopify.throttledGraphql(q);
for (const c of r.collections.nodes) {
  if ((c.productsCount?.count || 0) > 0) {
    console.log(`${c.title} | https://zentechelectronics.com/collections/${c.handle} (${c.productsCount.count})`);
  }
}
