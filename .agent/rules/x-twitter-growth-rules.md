# X (Twitter) Growth & Editorial Field Guide Rules (Mandatory)

Apply these rules to all X (Twitter) content across Zentech Electronics Kenya (and any future client account):

1. **3-Archetype Weekly Portfolio (21 tweets/week = 3×/day):**
   - **Archetype A — 4-Page Editorial Field Guides (2×/week, Tue & Fri `13:00 EAT`):** 4 portrait `1080×1350` print-monograph cards rendered via `scripts/social/x_field_guide_renderer.mjs` paired with a short 8–14 word hook caption (zero external link in the main tweet). Built strictly for dwell time, bookmarks, and WhatsApp forwards. Never post these every single tweet (prevents format fatigue).
   - **Archetype B — Productive Tension / Sharp Stances (3–4×/week):** Attack broken buyer assumptions (never people) to drive quote-tweets and replies.
   - **Archetype C — First-Hand Shop Receipts & Product Breakdowns (remaining slots):** Real counter photos, real spec comparisons, and real Nairobi buyer scenarios.
2. **Link Hygiene:** Maximum **1 external link tweet every 3 days** (enforced by `shouldIncludeLinkOnXToday()`). Keep links out of main tweets on all other slots.
3. **100% Factual & Zero-Hype Standard:**
   - Zero invented percentages or fake stats.
   - Never say `"unbox"` on Ex-UK/Renewed items.
   - Trade-In applies strictly to qualifying working iPhone and Samsung smartphones.
   - Exact Nairobi CBD NAP: `The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038`, `+254 739 238 917`.
4. **First-Hour Engagement Multiplier:** Reply back to real comments within 60 minutes (`reply + author engages` is the highest positive weight in X's Heavy Ranker).
5. **Cloud Auth:** X OAuth 2.0 tokens persist encrypted in `social_ops/state/x_oauth_token.enc` (AES-256-GCM keyed from `X_CLIENT_SECRET`) — never rely on Cloudflare R2 for X token persistence.
