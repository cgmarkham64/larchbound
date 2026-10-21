# Launch TODO — Rename to LarchBound, AWS, Closed Beta

Goal: take the app public for a closed beta of up to ~20 invited friends, on AWS, for ≤$10/mo in infra cost, with a hard cap on AI spend and a way for beta testers to chip in. Also a resume-building exercise, so we're intentionally touching a handful of real AWS services rather than the single cheapest possible box — see the budget note below for where that tension shows up.

Pricing/free-tier figures below are current as of Oct 2026 research but AWS's Free Tier terms changed substantially in July 2025 (moved from "12 months free EC2" to a $100–200 account credit over 6 months) — **re-verify actual current pricing in the AWS Pricing Calculator at signup**, don't assume these numbers hold indefinitely.

---

## 1. Naming + domain

Renaming off "Ridgeline" because the namespace is taken everywhere. New direction: **Larch** (the conifer that goes gold and drops its needles every fall — distinctive, on-theme for a hiking app). **Decided: LarchBound.**

**Decision — `larchbound.com`:** echoes "outward bound," adventurous, fits a trip-planning app. Checked via RDAP on 2026-10-07 (both when first surveyed and again just before locking it in) — still AVAILABLE. `larch.com` and `larchy.com` were also considered and are both long-held (registered 1996 and 2006 respectively) — not realistic to chase.

Other `.com` options that were confirmed available during the survey, kept here in case `larchbound.com` ever falls through at purchase time: `larchtrek.com`, `truelarch.com`, `golarch.com`, `larchpeak.com`. (`larchline.com`, `larchpath.com`, `larchridge.com` were already taken — all registered in 2026, so other people landed on the same idea.)

No direct collisions found against existing apps/companies for Larchbound (a couple unrelated "Larch ___" companies exist — Larch Networks, Larch Agency, Larch Soft — none in the hiking/outdoors space).

- [x] Pick final name — **LarchBound**
- [ ] Re-check domain availability right before buying (don't trust the above past a day or two)
- [x] Register `larchbound.com` directly through **Route 53** — done 2026-10-08, confirmed via WHOIS (Amazon Registrar, expires 2027-10-08)
- [x] Confirm the auto-created hosted zone shows up under Route 53 → Hosted zones (4 NS records) and that delegation has propagated to the public DNS — confirmed 2026-10-08, all 4 NS records resolve consistently from local resolver, Google DNS, Cloudflare DNS, and directly off the `.com` registry servers
- [x] Rename the repo/package: `package.json` name → `larchbound`, README, `CLAUDE.md` title/references, `ridgeline-auth` localStorage key → `larchbound-auth`, Docker image/container names, hardcoded "Ridgeline" strings in UI copy — all done in-repo
- [x] Rename the GitHub repo itself (was blocked on this pass — no `gh` CLI installed locally; do it manually via GitHub Settings → repository name, or install `gh` and run `gh repo rename larchbound`), then update the local git remote: `git remote set-url origin https://github.com/cgmarkham64/<new-name>.git`

---

## 2. Budget reality check

The main thing that would have threatened the $10/mo ceiling was **AWS's public IPv4 charge** (new since Feb 2024 — $0.005/hr, ~$3.65/mo, applies to *any* public IP attached to a plain EC2 instance, free-tier or not, after any promo window), on top of domain/DNS line items. One adjustment closes that gap, and since auth is now local JWT (not Keycloak — see §3), there's no RAM-pressure concern driving instance size either; this budget has real margin, not just a bare fit.

- **Use Lightsail instead of raw EC2 for compute.** Same underlying hardware, but Lightsail bundles a static public IP and a data transfer allowance into its flat price — it's explicitly exempted from the separate EC2 IPv4 charge. The $5/mo plan (1GB RAM, 2 vCPU, 40GB SSD, 2TB transfer) is comfortable for just the Node API (no JVM/Keycloak alongside it), with fewer moving parts to reason about (no separate EIP/EBS/data-transfer billing) — a good fit for an AWS beginner.
- **Frontend still moves off the compute box**, onto S3 + CloudFront, both because it's cheap/fast at the edge and because it's a legitimate second AWS service for the resume story even without Keycloak in the mix.

| Item | Est. cost/mo | Notes |
|---|---|---|
| Lightsail instance (API only) | $5.00 | 1GB plan; static IP + transfer bundled in; plenty of headroom for just Node |
| S3 (frontend static assets) | ~$0.10 | pennies at this traffic |
| CloudFront (frontend + `/api/*`) | ~$0.50 | low traffic, 20 users |
| Route 53 hosted zone | $0.50 | flat |
| Domain (amortized) | ~$0.85 | ~$10/yr at Cloudflare |
| MongoDB Atlas M0 | $0.00 | free tier, 512MB cap |
| CloudWatch (basic alarms) | ~$0.00–0.30 | within free tier at this scale |
| **Total** | **~$7–7.50/mo** | real margin under $10, not just a bare fit |

- [ ] Re-run this through the AWS Pricing Calculator before committing, with your actual region
- [x] Set an **AWS Budgets** alert at $8 and $10 (free to configure) — covers AWS infra spend only, **not** the Anthropic API bill (see §5) — done 2026-10-11

---

## 3. AWS architecture

**Auth decision: local JWT, not Keycloak, for v1.** Already built (`server/src/routes/localAuth.ts`), zero extra cost, no extra container, no RAM pressure on the instance. Reviewed separately for security fit at this scale (20 invited friends) — bcrypt + rate-limiting + algorithm-pinned verification are solid; the two real residual risks are the bearer token living in `localStorage` (XSS exposure, no `httpOnly` boundary) and no server-side revocation (a leaked token is live until it expires). Both are acceptable tradeoffs for a closed group of people you actually know, not for a genuinely public product. Keycloak remains a documented fast-follow (§7) once there's budget headroom and/or the beta outgrows "people I personally invited."

Compute (Lightsail, $7/mo plan):
- [x] Docker Compose on the instance: `larchbound-api` container only — **drop the local `mongodb` container** (→ Atlas) and **drop nginx-serving-frontend** (→ S3/CloudFront) — done 2026-10-09
- [x] Set `CORS_ORIGIN` to the real frontend domain (not localhost) in the prod env — done, served from SSM via `deploy/fetch-env.sh`
- [x] Confirm `KEYCLOAK_JWKS_URI` / `KEYCLOAK_ISSUER` stay **unset** in prod so `verifyToken()` takes the local HS256 path (per `server/src/middleware/auth.ts`) — confirmed, box never sets these

Frontend + edge — done 2026-10-11/12, confirmed working end-to-end (register succeeded through the full CloudFront → Lightsail path):
- [x] Vite build → private S3 bucket (`larchbound-frontend-<account-id>-us-east-1-an`), served via **CloudFront** (`E3MBP3XVUNPUJX`) with Origin Access Control (no public S3 URL)
- [x] CloudFront behaviors: default → S3 (frontend), `/api/*` → `api.larchbound.com:8000` (Route 53 A record → Lightsail static IP; CloudFront's origin-domain field rejected a bare IP, needed a hostname) as a custom HTTP origin
- [x] **Plan deviation**: Lightsail's firewall does **not** support referencing CloudFront's managed prefix list (that's an EC2/VPC Security Group feature, not available on Lightsail) — discovered when CloudFront got a 504 against the IP-restricted firewall rule. Real fix shipped instead: port 8000 open to Anywhere, but CloudFront attaches a custom header (`X-Origin-Verify: <secret>`) on every forwarded request, and `server/src/middleware/originVerify.ts` (wired in as the first middleware in `server/src/index.ts`) rejects any request missing/mismatching it with 403. Secret lives in SSM as `/larchbound/prod/ORIGIN_VERIFY_SECRET`, pulled by `deploy/fetch-env.sh` same as the other three. No-ops (passes through) when the env var is unset, so local dev/Docker Compose dev are unaffected.
- [x] Request an **ACM certificate** (us-east-1, free) for the apex + `www`, DNS-validated via the Route 53 hosted zone — issued; note ACM's "Create records in Route 53" button has to actually be clicked per-domain, it doesn't happen automatically on request
- [x] Route 53 ALIAS records: apex + `www` → frontend CloudFront distribution
- [x] Custom error responses (403 + 404 → `/index.html`, 200) so TanStack Router's client-side routes survive a page refresh
- [x] `deploy/deploy-frontend.sh` builds with `VITE_API_URL=` explicitly empty (axios → relative paths, same as the Docker build arg), syncs `dist/` to S3, invalidates CloudFront

Identity/access (do this first, before anything else):
- [x] Create a non-root **IAM user** for yourself with MFA enabled; stop using the root account day-to-day (root stays only for billing/account-level actions) — done 2026-10-08, root + IAM user both have MFA, signed in as the IAM user going forward
- [ ] Give that user a scoped policy (Lightsail, S3, CloudFront, Route 53, ACM, Budgets, SSM) rather than `AdministratorAccess` once you know what you're actually touching — currently on `AdministratorAccess` while still discovering the service list; revisit once the build-out stabilizes

Secrets + config:
- [x] Store `JWT_SECRET`, Atlas connection string, `CORS_ORIGIN`, and `ORIGIN_VERIFY_SECRET` in **SSM Parameter Store** under `/larchbound/prod/` — done 2026-10-11, read by a dedicated scoped IAM user (`larchbound-api-ssm-reader`) via `deploy/fetch-env.sh`. `ANTHROPIC_API_KEY`, `USDA_FDC_API_KEY` and `AI_FEATURES_ENABLED` added 2026-10-17.
- [x] Generate a fresh high-entropy `JWT_SECRET` for prod (don't reuse a local dev value) — this single secret can forge tokens for any user if it ever leaks, so treat it like one
- [x] `.env` / `.env.*` are now gitignored (`.env.example` stays tracked) — confirmed 2026-10-17 that `server/.env` was never committed and no real `sk-ant-` key appears anywhere in git history (only the `.env.example` placeholder)

---

## 4. Database: MongoDB → Atlas

Atlas is wire-compatible with self-hosted MongoDB, so this is mostly a connection-string swap, not a code change.

- [x] Create a free **M0** Atlas cluster (shared, 512MB storage cap — fine for text/metadata at 20 users, see photo caveat below) — `larchbound-cluster`, AWS us-east-1
- [x] Create an Atlas DB user scoped to this app's database only
- [x] Point `MONGODB_URI` at the Atlas connection string and confirm `MongoDB connected` locally — done; root cause of the first failed attempt was the Network Access allowlist (stale/missing IP), not credentials or the connection string itself
- [ ] **Network Access**: allowlist entry is currently a temporary dev IP, not the final state — once Lightsail exists, add its static IP and remove the temporary entry; never leave this on `0.0.0.0/0` (M0 doesn't support VPC peering/private endpoints, so IP allowlisting is the only access control available, which makes scoping it tight the only real protection)
- [ ] If there's real data worth keeping in the current Docker `mongodb` container: `mongodump --uri <local> --gzip --archive=dump.gz` then `mongorestore --uri <atlas-uri> --gzip --archive=dump.gz` (brief write-downtime during the dump). If current data is disposable dev/test data, skip straight to pointing at Atlas.

**Flag for later:** the planned Photo Upload feature (per `TODO.md`) currently reads "store alongside the photo reference in MongoDB" — same pattern as the existing avatar upload, which stores images as base64 data URLs directly on the document. That's fine for one 5MB avatar per user, but doing the same for trip photos will blow through M0's 512MB cap fast and risks hitting MongoDB's 16MB-per-document BSON limit. Before building Photo Upload for real: store images in **S3**, keep only the S3 key/URL on the `Photo` document in Mongo.

---

## 5. AI usage caps (new work)

Five endpoints call Claude and cost real money per request: `journal-scan`, `trips/:id/permits/suggest`, `trips/:id/permits/lookup`, `trips/:id/permits/zone-product`, `food/macros` (the last two weren't in the original three-endpoint estimate — found during implementation). Two independent layers, because AWS Budgets (§2) only watches AWS spend — it has no visibility into the Anthropic bill at all.

- [x] **Anthropic Console backstop**: hard $20/mo spend limit set on the workspace directly in the Anthropic Console — done 2026-10-11.
- [x] **Per-user monthly quota**: `AiUsage` collection (`{ sub, yearMonth, count }`, compound unique index), checked via `requireAiQuota()` before calling Claude and incremented via `recordAiUsage()` only after a successful call, across all five routes — done 2026-10-12. 20 calls/user/month; 429 with a clear message once hit.
- [x] **Global monthly ceiling**: same `AiUsage` collection, sentinel row (`sub: '__global__'`) per month, same atomic increment — done 2026-10-12. 200 calls/month across all users, independent of any single user's quota, distinct 429 message.
- [x] **Kill switch**: `AI_FEATURES_ENABLED` env var (static, default-on), flows through SSM → `deploy/fetch-env.sh` → `server/.env` same as the other secrets — done 2026-10-12. Checked at request time; returns 503 without touching counters. (Not live SSM polling — a redeploy/restart to flip it was an intentional simplicity tradeoff for a 20-user beta.)
- [x] Remaining quota surfaced in the UI via a shared `AiQuotaBadge` component (Permits scan/lookup, Journal scan, Food macro lookup) — done 2026-10-12. Backed by `GET /api/ai-usage`.

---

## 6. Payments: Venmo + supporter tracking

- [ ] Add `isSupporter: boolean` to `UserProfile`
- [ ] Add a small "Support LarchBound" section to `AccountDialog` with your Venmo link/QR and a one-line explainer
- [ ] No admin route for v1 — toggle `isSupporter` directly in the Atlas web UI when someone sends money. Twenty users is small enough that an admin UI would be pure overhead; revisit if the beta grows past casual manual tracking
- [ ] Frontend: small supporter badge next to name/avatar (e.g. in `IconRail` or `AccountDialog`) when `isSupporter` is true

---

## 7. Future upgrade: Keycloak / OIDC migration (deferred)

Not part of v1 — local JWT covers the threat model for a closed beta of invited friends (§3). Revisit if any of these become true: the beta opens up past people you personally vetted, you want social login, or there's enough budget headroom that Keycloak's RAM footprint (and the Postgres-vs-H2 durability question that comes with running it for real) stops being a meaningful tradeoff. When that day comes:

- [ ] Add a `keycloak` container back into the Docker Compose stack on the instance (will likely need to size the Lightsail plan up from $5 → $10/mo, 2GB, for comfortable headroom)
- [ ] Decide Postgres-backed Keycloak vs. dev-mode H2 at that point — with more budget, just run Postgres, skip the H2 durability risk entirely
- [ ] Create a prod realm + client in Keycloak for the domain (mirrors the existing local Docker Keycloak setup already documented in `CLAUDE.md`)
- [ ] Update the client's valid redirect URIs and web origins to `https://<domain>/*`
- [ ] Set `KEYCLOAK_JWKS_URI` / `KEYCLOAK_ISSUER` in prod env — this is what flips `verifyToken()` from HS256/local to RS256/Keycloak per the existing middleware, no other code change needed
- [ ] Migrate existing `LocalUser` accounts into Keycloak (or run both side-by-side during a transition window) so current beta testers don't lose access

---

## 8. Rollout order

Roughly the order that avoids backtracking:

1. ✅ IAM user + MFA, stop using root
2. ✅ Domain registration + Route 53 hosted zone + nameserver delegation
3. ✅ Atlas M0 cluster + migrate/point `MONGODB_URI`
4. ✅ Lightsail instance up, Docker Compose (API only) running, reachable by raw IP first
5. ✅ Fresh prod `JWT_SECRET` + `MONGODB_URI` + `CORS_ORIGIN` + `ORIGIN_VERIFY_SECRET` in SSM, firewall open to Anywhere + origin-verify header check (not the originally planned managed-prefix-list restriction — Lightsail doesn't support that, see §3)
6. ✅ AI usage caps + kill switch — implemented and verified (quota logic + 429s + kill switch tested against local DB/server, zero real Claude calls spent beyond one incidental macro lookup during verification) 2026-10-12. Prod SSM param created 2026-10-17 (see step 8).
7. ✅ ACM cert + CloudFront (frontend + API behaviors) + Route 53 ALIAS records
8. ✅ Anthropic API secrets configuration in cloud — done 2026-10-17. `ANTHROPIC_API_KEY`, `USDA_FDC_API_KEY` (real api.data.gov key, not `DEMO_KEY`) and `AI_FEATURES_ENABLED` added to SSM and pulled by `deploy/fetch-env.sh`. Rotation procedure documented in the README under "Production Secrets & Key Rotation".
9. ✅ GitHub CI/CD pipeline configuration — done 2026-10-19. `ci.yml` (lint/build/type-check on every PR + push), `deploy-frontend.yml` (OIDC → S3 sync + CloudFront invalidation) and `deploy-api.yml` (SSH deploy key → rsync + `docker compose up --build` + `/health` check), both deploys gated by a required-reviewer `production` environment. First runs of both verified green. Details in `CLAUDE.md` → Production (AWS).
10. ✅ AWS Budgets alert + Anthropic Console spend limit, both confirmed active
11. ✅ Hard cap on beta users — done 2026-10-19. `POST /api/auth/register` 403s once non-exempt `LocalUser` count reaches `MAX_BETA_USERS` (default 20); emails in `BETA_CAP_EXEMPT_EMAILS` (the owner's) don't count and can always register. Public `GET /api/auth/registration-status` → `{ open, remaining }` lets the register page show a "beta is full" notice instead of the form. Both values live in SSM (String) and are pulled by `deploy/fetch-env.sh`; raise the cap for round two by updating SSM + re-running the script, no deploy needed. Count-then-insert isn't atomic, so a race on the last spot could admit one extra user — accepted at this scale.
12. ✅ Make branding match — done 2026-10-20 (branch `larchbound-branding`). No Ridgeline/RDGLN left outside `inspiration/` (slated for deletion). Shared `Wordmark` component (Bitter via `font-brand`, pine→gold "Larch" + snow "Bound"; vertical LRCH/BND rail variant). Login/register back on `AuthLayout` with redrawn scenery: snow-capped jagged peaks + larches in the header, alpine-lake footer, all colours as `--scene-*` tokens. Keycloak theme renamed to `larchbound` and visually matched via shared `larchbound.ftl` macros.
13. ✅ Adjust theme to be more LarchBound — done 2026-10-20 (branch `larchbound-theme`). Slate palette (blue-slate neutrals, snow text, amber/pine accents unchanged) across the app and Keycloak; hard-coded warm colours swept onto tokens; lake footer reflects the header ranges. See §9 for details.
14. ✅ Logging + monitoring — done 2026-10-20 (branch `observability`). pino JSON request/error logs (`X-Request-Id`, `userSub`, stack traces on 500s) → `awslogs` driver → CloudWatch Logs `/larchbound/prod/api` (30-day retention), written by IAM user `larchbound-api-log-writer` via Docker daemon creds on the box. Browser crashes → `/api/client-errors` (signed-in at error, anonymous at warn so strangers can't trip alarms). SNS `larchbound-alerts` email: `larchbound-api-errors` (any server error in 5 min), `larchbound-client-errors` (3+ in 15 min), `larchbound-api-down` (Route 53 health check on `/api/health`). End-to-end alarm + OK emails verified. Runbook: README → Production Logging & Alerts.
15. Invite the first couple of friends, watch it for a few days before inviting the rest

---

## 9. Theme pass — handoff (rollout step 13)

> **Status: ✅ done 2026-10-20.** Palette chosen from the preview (https://claude.ai/artifact/UicX7aB1enzVube6H4Cgis): **Slate** — bg `#0b0e13`, surface `#121720`/`#19202b`/`#212a37`, border `#29333f`/`#3a4655`, text `#e6ebf1`/`#95a2b3`/`#7f8b9c`. Contrast improved at every text tier (`text-dim` on surface 4.4 → 5.2:1). New tokens: `--color-amber-hover`, `--color-overlay`/`--color-scrim` (color-mix of `--color-bg`); `--scene-*` promoted to `:root`. Data/status colours and the printable resupply label kept as-is by design. Visual pass signed off by the owner. Known leftover: pine and red text on surfaces sit at ~4.0–4.2:1 (unchanged from before) — fine for pills/icons, borderline for small body text.

**Goal:** bring the whole app into the palette the redesigned sign-in page set up. Today the login scenery is cool night blue and snow, but every surface in the app (including the sign-in card sitting in that scene) is warm brown-black, so the login page reads as a different product from the screens behind it. Do this on a fresh branch off `main` (e.g. `larchbound-theme`), as its own PR, separate from the branding work.

**Direction (agreed 2026-10-20): cool the neutrals, keep the accents.**
- **Neutrals → blue-slate.** `--color-bg`, `--color-surface`, `-surface-2`, `-surface-3`, `--color-border`, `-border-mid` move from warm brown (`#0f0d0b`, `#181410`, `#352e28`…) to a deep blue-slate family related to the scene tokens (`--scene-sky-top #0a0d16`, `--scene-near #111817`, `--scene-mid #1f2b3e`). Stay dark and quiet; tinted, not saturated.
- **Text → snow.** `--color-text` from cream `#ede5db` toward the scene snow (`#e4ebf2`); `-text-mid` / `-text-dim` from tan to cool greys. Recheck contrast; `text-dim` is used for small labels.
- **Accents stay.** Amber (= larch gold) stays the primary accent, pine the secondary, sky/red keep their meanings. Check how amber/pine read on blue vs brown; `-dim`/`-glow`/`-border` rgba variants may need alpha tweaks.
- **Don't warm the scenery to match the app** — the snowy blue is the part we like.
- **Tie the scene to the app.** Where a `--scene-*` value equals an app token, point it at the token (`--scene-ground` already uses `--color-bg`). Remember the Keycloak CSS (`keycloak-themes/larchbound/login/resources/css/larchbound.css`) keeps its own copy of the base tokens + scene tokens — update it to match.

**Step 1 — preview before touching tokens.** Build an artifact (like the wordmark font preview, https://claude.ai/artifact/Exv1miJMAwKBwMNoSBWv4A) showing current vs proposed palettes side by side on real app components: trip list item + `TripHero`, a plan-wizard stage card with `Pill`/`Ring`/`CheckItem`, a modal/`ConfirmDialog`, buttons (amber primary, ghost), form inputs, a badge/chip row, and the sign-in card in front of the scenery. Pick a palette there, then implement.

**Step 2 — swap the tokens.** Core palette is the `@theme` block at the top of `src/index.css`; the `:root` backwards-compat aliases (`--bg`, `--surface`…) already point at it, so changing ~12 values repaints most of the app.

**Step 3 — sweep hard-coded colours.** ~145 hex literals in 17 files bypass the tokens (counts as of 2026-10-20; rerun `grep -rEc "#[0-9a-fA-F]{6}" src --exclude=index.css | grep -v ":0$"`):
- *Warm-brown leftovers that will clash — move onto tokens:* the most common is `#0f0d0b` (= old `--color-bg`, 10 uses), plus browns like `#7a4820`, `#2a1008`. Also `TripHeroBackground.tsx`, `MoonLoader.tsx`, `HikerOverlay.tsx`, `ElevationChartSvg.tsx`.
- *Illustrations — retint deliberately:* `plan/BearJailIllustration.tsx` (30), `WmoConditionIcon.tsx`.
- *Map styling — review, probably keep with tweaks:* `map/constants.ts` (17), `map/leafletIcons.ts` (10), `trip/gpxMapSection.helpers.ts` (9), `WaypointIcon.tsx`, route-stage `ZonesOverlay.tsx`, `routeStage.helpers.ts`, `routeStage.hooks.ts`, `DrawPreviewLayer.tsx`, `TrailheadRow.tsx`, `CampRowStats.tsx`. Map lines sit on CARTO dark tiles, which won't change.
- *Semantic/status colours — keep:* Tailwind-palette greens/reds/violets (`#4ade80`, `#f87171`, `#a78bfa`, `#60a5fa`, `#f472b6`, `#fb923c`), e.g. `food/resupplyLabel.tsx`. They signal state, not theme.
- `src/index.css` itself has ~22 literals below the token block (e.g. the `#fbb040` amber hover) — fold into tokens where they're theme colours.

**Step 4 — visual pass on every screen.** Trips list + detail, all seven plan-wizard stages, map page, gear, account/notification popovers, modals, login/register, plus the Keycloak templates (render approximation: expand `larchbound.ftl` macros into `login.ftl` with sample values — Docker isn't installed on the dev machine). Watch contrast on `text-dim`, amber-on-surface, and pine-on-surface.

**Out of scope:** the app icon/favicon (separate design task, next up after this per the branding discussion) and phone-width layout (low-priority item in `TODO.md`).
