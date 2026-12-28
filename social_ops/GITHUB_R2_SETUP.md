# Private GitHub Repo + Cloudflare R2 ($0) Setup Guide

## 1. Initialize Private GitHub Repo
1. Create a **private** repository on GitHub (e.g. `zentech-social-automation`).
2. Ensure `.env` and `social_ops/queue/` (generated PNGs) are in `.gitignore` so secrets are never committed.
3. Push this workspace to the private repo.

## 2. Cloudflare R2 Bucket ($0 Free Tier — 10 GB/mo, zero egress)
1. In Cloudflare Dashboard → **R2 Object Storage** → Create bucket `zentech-social-media`.
2. Enable **Public Development URL** (or attach a custom subdomain like `media.zentechelectronics.com`) for public HTTPS carousel slide URLs needed by Instagram Graph API & Buffer TikTok Photo Mode.
3. Create an R2 API Token with **Object Read & Write** scoped to `zentech-social-media`.
4. Add these 5 secrets to GitHub Actions (**Settings → Secrets and variables → Actions**):
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET` (`zentech-social-media`)
   - `R2_PUBLIC_BASE_URL` (e.g. `https://pub-xxxx.r2.dev`)

## 3. Rotating X (Twitter) OAuth 2.0 Refresh Token
Because X rotates `X_REFRESH_TOKEN` on every token refresh, a static GitHub Secret will go stale after 1 run. Store the live `x_tokens.json` object in a **private** R2 key (or private bucket) so each GitHub Actions wave reads the latest refresh token from R2 and writes the newly rotated token back to R2.

## 4. Required GitHub Actions Secrets
Copy from local `.env` into GitHub Repo Secrets:
- `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_TOKEN`
- `BUFFER_API_KEY`
- `META_SYSTEM_USER_TOKEN`, `FB_PAGE_ID`, `IG_USER_ID`
- `THREADS_TOKEN`, `THREADS_USER_ID`
- `BSKY_HANDLE`, `BSKY_APP_PASSWORD`
- `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_ACCESS_TOKEN`, `X_REFRESH_TOKEN`
- `YOUTUBE_REFRESH_TOKEN`

## 5. Going Live
1. Test via **Actions → Zentech Social Media Waves (v3.0) → Run workflow** with `dry_run: true`.
2. Once verified, delete `social_ops/state/PAUSE` and push to enable scheduled 08:30 / 12:30 / 19:30 EAT waves.
