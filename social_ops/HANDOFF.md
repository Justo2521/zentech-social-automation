# Zentech Social Media Engine — Agent Handoff

**Last updated:** 2026-12-28 (`EAT`)
**Workspace:** `c:\Users\admin\Desktop\Zentech's Files\zentech-seo-automation`
**Store:** `xsew8g-qc.myshopify.com` (`https://zentechelectronics.com`)
**Scope for this agent:** Social media automation ONLY (`scripts/social/`, `social_ops/`). **Do NOT touch SEO/Shopify product rewrites, theme files, or collection hubs.**

---

## 1. Current Operational Status

- **`social_ops/state/PAUSE`:** **ACTIVE** (exists on disk — stops all local automated publishing).
- **Windows Task Scheduler jobs:**
  - `Zentech-Social-Daily-0630` — **Disabled**
  - `Zentech-Social-ZeroPost-0745` — **Disabled**
  - `Zentech-Social-Wave1-0830` — **Disabled**
  - `Zentech-Social-Wave2-1230` — **Disabled**
  - `Zentech-Social-Wave3-1930` — **Disabled**
  - `Zentech-GBP-Daily-Post` — **Ready**
  - `Zentech-Social-Weekly-KPI-Sun2000` — **Ready**
- **Substack:** **SUSPENDED** (`SUBSTACK_PAUSED = true` — account removed for Spam & Phishing policy; wait for appeal + 1 manual long-form guide before resuming).
- **Audio folder (`social_ops/assets/sounds/`):** **EMPTY** (sine-wave audio was deleted).
- **Git status:** Workspace is **not yet a Git repo**.

---

## 2. Connected Channels (10 Wired: 9 Active, 1 Suspended)

| Channel | Status | Notes / ID |
|---|---|---|
| Facebook Page | Active | Page ID `978433118873411` |
| Instagram | Active | IG User ID `17841403078475616` |
| Threads | Active | User ID `40886585387652015` |
| Bluesky | Active | `@zentechelectronics.bsky.social` |
| X (Twitter) | Active | `@zentech_kenya` (OAuth 2.0 refresh token rotates every run) |
| Google Business Profile (GBP) | Active | `accountId: 104773645399114191606`, `locationId: 13663091737134667306` |
| YouTube Shorts | Active | Channel ID `UCXlrIUJWQDboizZ2KYV0RmA` |
| LinkedIn Personal | Active | Via Buffer (Ruben Hassid rules: 4–5/wk, link in first comment) |
| TikTok | Active | Via Buffer |
| Substack | **Suspended** | Keep `SUBSTACK_PAUSED = true` |
| Pinterest | Pending approval | `PINTEREST_APP_ID=1660787` |
| Reddit | Pending approval | `u/Zentechelectronics` (research only) |

*(Credentials live in `.env` — never print or commit secret values.)*

---

## 3. Locked Strategy & Compliance Rules (v3.0)

- **Hard monthly budget:** **`$10/mo` max** (X API ~$3.20/mo at 3/day with 1 link every 3 days; free tools for everything else).
- **Staggered 3-wave cadence (EAT):**
  - Wave 1: `08:30` | Wave 2: `12:30` | Wave 3: `19:30`
  - Never blast all channels at `06:30`.
- **Per-platform daily limits:**
  - X: `3/day` (1 link post every 3 days; bio link otherwise; max 1 iPhone/Samsung post/day).
  - TikTok / YouTube Shorts: `1/day` each.
  - Instagram feed: `1/day` | Facebook: `1/day` (max 2) | Threads / Bluesky: `2/day`.
  - LinkedIn Personal: `4–5/wk` | GBP: `3/wk`.
- **Priority products:** iPhone & Samsung cash + Lipa Pole Pole (LPP).
- **Video direction (CRITICAL):**
  - **Automated Remotion/CSS/SVG video rendering is SHELVED** — the owner rejected all 4 prototypes (`social_ops/remotion/out/*`) as poor quality / wasting time.
  - **Pivot TikTok & Instagram to Photo Mode carousels** (4–6 swipeable `1080×1350` static slides) + optional raw phone counter clips if the owner supplies them in `social_ops/inbox/videos/`.
  - **Banned:** AI avatars/deepfakes, AI-generated product footage (phones/laptops/TVs), AI-rendered prices/phone numbers/text.
- **Lipa Pole Pole (LPP) strict rule:**
  - Live Shopify audit found `<table class="zt-lpp">` on Samsung A-series (`A06`, `A07`, `A07s`, `A08`, `A16`, `A17`, `A18`, `A26`, `A56`, `F06 5G`), showing **ONLY `Deposit` and `Today` (Total Upfront)** across `50%–90%` — **no weekly/monthly installment rows**.
  - iPhones (`>= 20K`) & Galaxy S25 have **no `zt-lpp` table**.
  - **Never invent installments.** Only publish `Deposit` + `Today` from `<table class="zt-lpp">`, or fall back to `"Lipa Pole Pole available — ask us."`
- **Copy & link hygiene:**
  - Live Shopify prices & `>= 3` verified specs only (never write prices from memory).
  - Sealed new items: *"Inspect sealed box & verify serial/IMEI before paying"* (only Ex-UK says *"test at counter before paying"*).
  - **No `(Ref: ...)` text in captions or flyers** — keep REF codes only inside short `wa.me/254739238917?text=<SHORTCODE>` links and UTMs.
  - **Platform link rules:** IG, TikTok, and YouTube Shorts = `"Link in bio"`. LinkedIn = link in first comment. X = no link in tweet 1.
  - **Shop NAP:** `The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, Nairobi CBD`, `+254 739 238 917`.

---

## 4. Key Files & Folders

- **Core pipeline (`scripts/social/`):**
  - `run_daily.mjs`, `catalog_brain.mjs`, `trend_radar.mjs`, `content_planner.mjs`, `asset_factory.mjs`, `social_preflight.mjs`, `publisher.mjs`, `token_health.mjs`, `kpi_optimizer.mjs`, `build_dashboard.mjs`
  - `pause_all.mjs`, `resume_all.mjs`, `setup_scheduler.ps1`, `christmas_queue.mjs`
- **State (`social_ops/state/`):**
  - `PAUSE`, `catalog_state.json`, `publish_log.json`, `ref_leads.csv`, `ke_calendar.json`, `trend_radar.json`, `trending_tiktok_ke.json`, `angle_weights.json`, `filming_tracker.json`, `pinterest_boards.json`
- **Dashboard & logs:**
  - `social_ops/dashboard/index.html`
  - `social_ops/logs/token_health_latest.json`
- **Inbox / Assets / Binaries:**
  - `social_ops/assets/sounds/` (empty)
  - `social_ops/inbox/photos/`, `social_ops/inbox/videos/`
  - `social_ops/bin/yt-dlp.exe`
- **Environment & tooling gotchas:**
  - Windows PowerShell 5.1: use `npm.cmd` and `npx.cmd` (not `npm`/`npx`).
  - `scripts/apple_shared.mjs` exports `shopify` (use `shopify.throttledGraphql`).
  - `scripts/ga4_client.mjs` exports `runReport`.

---

## 5. Pending Next Steps (Pick Up Here)

1. Confirm with owner before making live changes:
   - Whether to use a **private GitHub repo + Cloudflare R2** (`$0`) for automated GitHub Actions waves (note: X OAuth 2.0 refresh token rotation must be persisted outside a static secret).
   - Whether LPP wording stays Deposit/Today-only vs `"Lipa Pole Pole available — ask us."`
2. Patch the v3.0 core scripts:
   - `catalog_brain.mjs` — parse `<table class="zt-lpp">` (`Deposit` + `Today` only).
   - `asset_factory.mjs` — remove `Ref:` from flyer visuals, fix sealed-box vs Ex-UK footer wording, and build a clean **Photo Mode carousel generator** (`1080×1350`, 4–6 slides) for TikTok/IG instead of automated videos.
   - `content_planner.mjs`, `social_preflight.mjs`, `token_health.mjs` — enforce v3.0 cadence, link rules, and `SUBSTACK_PAUSED = true`.
3. Run a **dry-run queue** and show the owner the output **before** removing `social_ops/state/PAUSE` or re-enabling any Task Scheduler job.
