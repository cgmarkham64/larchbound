# LarchBound

An outdoor and hiking trip planning and logging app. Plan trips through a seven-stage wizard (route, weather, permits, food, gear, departure, journal), log completed trips, import GPX tracks, manage gear loadouts, and browse photos — all in one place.

---

## Tech Stack

**Frontend** (`/src`)
- React 19 + TypeScript
- Vite 8
- TanStack Router — code-based routing with auth-guard layout route
- TanStack Query — server state, caching, and mutations
- Axios — HTTP client with JWT interceptor
- Zustand — auth state, persisted to `localStorage`
- React Hook Form + Zod — forms and validation
- Tailwind CSS v4

**Backend** (`/server`)
- Node.js + Express 4
- MongoDB 8 via Mongoose
- TypeScript compiled with `tsx` (dev) / `tsc` (prod)

---

## Getting Started

### Docker (recommended)

Spins up the full stack — frontend (nginx), API, MongoDB, and Keycloak — in one command.

**Auth:** Keycloak handles login via OIDC/PKCE. The app redirects to Keycloak at http://localhost:8080 instead of using the built-in login page. API tokens are RS256 JWTs verified via Keycloak's JWKS endpoint.

**Prerequisites:** Docker + Docker Compose

```bash
# Copy and fill in secrets
cp server/.env.example server/.env

# Build images and start all services
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:8000 |
| Keycloak admin | http://localhost:8080 (admin / admin) |

**First-time Keycloak setup** (only needed once — persists across restarts as long as the `keycloak-data` volume exists):
1. Visit http://localhost:8080, sign in as `admin / admin`
2. Create realm: `LarchBound`
3. Create client: `larchbound-app` (OpenID Connect, public, PKCE S256 enabled)
4. Set valid redirect URIs to `http://localhost:3000/*` and web origins to `http://localhost:3000`

To stop: `docker compose down`  
To wipe volumes (clears the database and Keycloak realm): `docker compose down -v`

---

### Local Development

**Auth:** Uses the built-in login page (`/login`) with JWT/HS256 tokens signed by `JWT_SECRET`. No Keycloak required — leave `KEYCLOAK_JWKS_URI` and `KEYCLOAK_ISSUER` commented out in `server/.env` (the default).

**Prerequisites:** Node.js 20+, MongoDB Community 8.0

```bash
# Install MongoDB via Homebrew (first time only)
brew tap mongodb/brew
brew install mongodb-community@8.0

# Install dependencies
npm install
cd server && npm install && cd ..

# Copy and fill in secrets (keep KEYCLOAK_* lines commented out)
cp server/.env.example server/.env

# Start MongoDB, then run frontend + backend
npm run mongodb:start
npm run dev:all
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8000 |

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server (frontend only) |
| `npm run api:dev` | Start the Express API server (backend only) |
| `npm run dev:all` | Run frontend and backend concurrently |
| `npm run build` | Type-check and build for production |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production build locally |
| `npm run mongodb:start` | Start MongoDB via Homebrew services |
| `npm run mongodb:stop` | Stop MongoDB via Homebrew services |

---

## Project Structure

```
larchbound/
├── src/                        # Frontend
│   ├── components/
│   │   ├── journal/            # DaySelector, JournalSection
│   │   ├── layout/             # IconRail, AccountDialog, NotificationBell
│   │   ├── map/                # MapTab, WaypointForm, WaypointChip, leafletIcons
│   │   ├── plan/               # PlanWizard, StageRail, StageHeader, PlanOverview,
│   │   │                       #   Ring, Pill, JumpChip, ProgressBar, CheckItem
│   │   │   └── stages/         # RouteStage ✅, WeatherStage ✅, PermitsStage ✅,
│   │   │                       #   FoodStage ✅, GearStage ✅, DepartStage ✅, JournalStage ✅
│   │   ├── trip/               # TripSidebar, TripDetail, ShareDialog, ConfirmDialog
│   │   └── ui/                 # HikerOverlay, MoonLoader
│   ├── hooks/                  # useTrips, useJournalDays, useNotifications, useDebounce, usePlans
│   ├── lib/                    # api.ts (axios), auth.ts, trips.ts, plans.ts, users.ts, notifications.ts, permits.ts, utils.ts
│   ├── pages/                  # HomePage, MapPage, PhotosPage, GearPage, PlanPage, LoginPage, RegisterPage
│   ├── routes/                 # TanStack Router route definitions
│   ├── store/                  # auth.ts (Zustand)
│   └── types/                  # Trip, JournalDay, GearItem, Loadout, Photo, Notification
│
├── server/                     # Backend
│   ├── Dockerfile
│   ├── .env.example
│   └── src/
│       ├── middleware/         # requireAuth (JWT → Keycloak-ready)
│       ├── models/             # Trip (+ planStages), JournalDay, UserProfile, Loadout, GearItem, Notification
│       └── routes/             # trips (+ permit suggest/lookup), journalDays, loadouts, gearItems, users, notifications, auth
│
├── Dockerfile                  # Frontend — Node build → nginx
├── docker compose.yml          # Full stack: frontend, API, MongoDB, Keycloak
└── nginx.conf                  # SPA routing + /api proxy to backend container
```

---

## API

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, returns JWT |
| POST | `/api/auth/login` | Verify credentials, return JWT |
| GET / PUT | `/api/auth/me` | Get or update current user profile |
| PUT / DELETE | `/api/auth/me/avatar` | Upload or remove avatar |
| PUT | `/api/auth/me/preferences` | Update user preferences (weather tolerances, default times, units) |
| GET / POST | `/api/trips` | List owned+shared trips / create trip |
| GET / PUT / DELETE | `/api/trips/:id` | Read / update / delete trip |
| POST | `/api/trips/:id/share` | Send collaboration invite |
| DELETE | `/api/trips/:id/share/:sub` | Remove collaborator |
| POST | `/api/trips/:id/permits/suggest` | AI scan — returns permit resource links for the trip area |
| POST | `/api/trips/:id/permits/lookup` | AI lookup — returns pre-filled permit fields by name |
| GET / POST | `/api/journal-days?tripId=` | List / create journal entries for a trip |
| PUT / DELETE | `/api/journal-days/:id` | Update / delete a journal entry |
| GET / POST | `/api/loadouts` | List / create loadouts |
| GET / PUT / DELETE | `/api/loadouts/:id` | Read / update / delete loadout |
| GET / POST | `/api/gear-items` | List / create gear items |
| GET / PUT / DELETE | `/api/gear-items/:id` | Read / update / delete gear item |
| GET | `/api/users/search?q=` | Search users by name or email |
| GET | `/api/notifications` | List notifications for current user |
| POST | `/api/notifications/:id/accept` | Accept a trip invite |
| POST | `/api/notifications/:id/decline` | Decline a trip invite |
| DELETE | `/api/notifications/:id` | Dismiss a notification |
| PATCH | `/api/notifications/read-all` | Mark all non-pending notifications as read |
| POST | `/api/journal-scan` | AI scan of a journal image → structured JSON (title, body, mileage, elevation, temps, weather) |
---

## Production Secrets & Key Rotation

Production config lives in **AWS SSM Parameter Store** (us-east-1) under `/larchbound/prod/`. Nothing secret is committed to this repo. `deploy/fetch-env.sh` runs on the Lightsail box, reads every parameter with the scoped `larchbound-api-ssm-reader` IAM user, and regenerates `server/.env` (mode `600`). The API container picks up `server/.env` via `env_file` in `docker-compose.prod.yml`.

| Parameter | Type | Rotated where |
|---|---|---|
| `JWT_SECRET` | SecureString | Self-generated |
| `MONGODB_URI` | SecureString | MongoDB Atlas → Database Access |
| `CORS_ORIGIN` | SecureString | — (config, not a secret) |
| `ORIGIN_VERIFY_SECRET` | SecureString | Self-generated; must match the CloudFront origin custom header |
| `AI_FEATURES_ENABLED` | String | — (kill switch: `true` / `false`) |
| `ANTHROPIC_API_KEY` | SecureString | Anthropic Console → `larchbound-prod` workspace → API Keys |
| `USDA_FDC_API_KEY` | SecureString | api.data.gov/signup |
| `MAX_BETA_USERS` | String | — (beta signup cap, e.g. `20`) |
| `BETA_CAP_EXEMPT_EMAILS` | String | — (comma-separated emails that don't count toward the cap) |

`fetch-env.sh` stops on the first missing parameter, so a new parameter must exist in SSM before you add it to the script.

### General rotation procedure

1. **Issue the new credential** at its source (see table). Leave the old one active.
2. **Write it to SSM from your laptop.** Use `read -rs` so the value stays out of your shell history and off the screen:
   ```bash
   read -rs NEW_VALUE   # paste, press Enter (nothing echoes)
   aws ssm put-parameter --name /larchbound/prod/<PARAM_NAME> \
     --type SecureString --value "$NEW_VALUE" --overwrite --region us-east-1
   unset NEW_VALUE
   ```
   SSM keeps the previous value as an older version (`aws ssm get-parameter-history`).
3. **Reload on the box:**
   ```bash
   ssh -i ~/.ssh/<lightsail-key>.pem ubuntu@<lightsail-ip>
   bash ~/larchbound/deploy/fetch-env.sh
   docker compose -f ~/larchbound/docker-compose.prod.yml up -d --force-recreate
   ```
4. **Verify** the new value loaded. This prints only a prefix, never the full secret:
   ```bash
   docker compose -f ~/larchbound/docker-compose.prod.yml exec larchbound-api printenv <PARAM_NAME> | cut -c1-6
   ```
   Then exercise one feature that uses it on the live site.
5. **Revoke the old credential** at its source once traffic is clean (about a day for API keys, immediately if it leaked).

To check a parameter's metadata without decrypting it:
```bash
aws ssm get-parameter --name /larchbound/prod/<PARAM_NAME> --region us-east-1 \
  --query 'Parameter.[Name,Type,Version,LastModifiedDate]'
```

### Per-secret notes

- **`ANTHROPIC_API_KEY`**: Create the new key in the same `larchbound-prod` workspace so the workspace spend limit still applies. Name it with a date, e.g. `larchbound-prod-lightsail-<YYYY-MM>`. The old and new keys overlap, so rotation causes no downtime. Disable the old key before deleting it. Test with one food macro lookup (cheapest AI call).
- **`USDA_FDC_API_KEY`**: Request a new key at api.data.gov/signup (it arrives by email). The old key can't be revoked from a dashboard, so simply stop using it.
- **`JWT_SECRET`**: Generate with `openssl rand -base64 48`. **Rotating this logs every user out:** all existing tokens become invalid immediately, because there's no dual-key verification. Do it off-hours, or right away if it leaked.
- **`MONGODB_URI`**: In Atlas, edit the app's database user → *Edit Password* → autogenerate. Update the password inside the full URI (`mongodb+srv://<db-user>:<new-password>@<cluster-host>/<db-name>?...`), then follow the general procedure. The old password stops working the moment Atlas saves the change, so do steps 2–3 right after.
- **`ORIGIN_VERIFY_SECRET`**: Generate with `openssl rand -hex 32`. The middleware accepts only one value, so expect a short window of 403s. Update SSM first, then edit the header in CloudFront → distribution → Origins → API origin → *Add custom header* `X-Origin-Verify`. Wait for the distribution to finish deploying, then immediately reload the box.
- **`AI_FEATURES_ENABLED`**: Not a secret. Set it to `false` with `--type String --overwrite` and reload the box to disable all AI endpoints (they return 503).

### Rotating the SSM reader's AWS access key

The box authenticates to SSM with a long-lived access key for `larchbound-api-ssm-reader`. Lightsail doesn't support IAM instance roles. Rotate it periodically and whenever someone new gets SSH access:

1. IAM → Users → `larchbound-api-ssm-reader` → Security credentials → **Create access key** (a user can hold two at once).
2. On the box: `aws configure` and paste the new key ID and secret.
3. Run `bash ~/larchbound/deploy/fetch-env.sh` to confirm the new key can read SSM.
4. In IAM, **Deactivate** the old key, wait a day, then **Delete** it.

### If a secret leaks

Rotate it immediately (skip the overlap period), check the source's usage/billing dashboard for abuse, and for `ANTHROPIC_API_KEY` consider setting `AI_FEATURES_ENABLED=false` until the new key is live.

## Production Logging & Alerts

The API logs one JSON line per request (`pino-http`: request id, method, url, status, duration, client IP, `userSub`) plus anything unexpected (500s with stack traces, unhandled rejections, MongoDB disconnects). Browser crashes are POSTed to `/api/client-errors` and logged at error level with `"source":"client"`. Every response carries an `X-Request-Id` header that matches its log line. Request bodies and auth headers are never logged.

Docker's `awslogs` driver ships the container's stdout to the CloudWatch Logs group `/larchbound/prod/api`. Two metric filters split errors by source: any server error (`level >= 50`, no `source` field) triggers an alarm immediately, while browser errors (`source: "client"`) only alarm at 3+ in 15 minutes, so one flaky browser extension doesn't page you. `/api/client-errors` is public so login-page crashes still get logged, but only **signed-in** reports log at error level. Anonymous ones log at warn, so a stranger with curl can't trip the alarm. A separate Route 53 health check pings `https://larchbound.com/api/health`, which returns 503 if MongoDB is disconnected, and a second alarm emails you if it fails.

| Signal | Where it lands | Alert |
|---|---|---|
| Server 500s, crashes, Mongo errors | CloudWatch Logs, `level` 50/60 | `larchbound-api-errors`: any 1 in 5 min → email |
| Browser crashes from signed-in users | CloudWatch Logs, `source: "client"`, level 50 | `larchbound-client-errors`: 3+ in 15 min → email |
| Browser crashes from anonymous visitors (login/register) | CloudWatch Logs, `source: "client"`, level 40 | none, query when needed |
| API down / DB unreachable | Route 53 health check | `larchbound-api-down` alarm → email |
| 4xx (expired tokens, validation) | CloudWatch Logs, level 40 | none, query when needed |

### One-time setup (do this before the first deploy that includes the `logging:` block)

If `docker-compose.prod.yml` deploys before the Docker daemon on the box has credentials, the container **fails to start**. Do steps 1–3 first, then merge.

```bash
# 1. Log group with 30-day retention (from your laptop)
aws logs create-log-group --log-group-name /larchbound/prod/api --region us-east-1
aws logs put-retention-policy --log-group-name /larchbound/prod/api --retention-in-days 30 --region us-east-1

# 2. Dedicated IAM user that can only write to that group.
#    The policy file keeps an <ACCOUNT_ID> placeholder (IAM rejects it as-is with
#    "MalformedPolicyDocument … failed legacy parsing"), so substitute it at run time.
#    Check ACCOUNT_ID is the LarchBound account before continuing.
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
aws iam create-user --user-name larchbound-api-log-writer
aws iam put-user-policy --user-name larchbound-api-log-writer \
  --policy-name write-larchbound-api-logs \
  --policy-document "$(sed "s/<ACCOUNT_ID>/$ACCOUNT_ID/" deploy/cloudwatch-logs-writer-policy.json)"
aws iam create-access-key --user-name larchbound-api-log-writer   # note the key id + secret
```

**3. On the box** (the Lightsail `larchbound-api` instance — SSH in first), give the Docker daemon those credentials. It runs as root under systemd, so it doesn't see the `aws configure` profile the SSM reader uses:

```bash
sudo mkdir -p /etc/systemd/system/docker.service.d
sudo tee /etc/systemd/system/docker.service.d/aws-credentials.conf > /dev/null <<'CONF'
[Service]
Environment="AWS_ACCESS_KEY_ID=<key id>"
Environment="AWS_SECRET_ACCESS_KEY=<secret>"
CONF
sudo chmod 600 /etc/systemd/system/docker.service.d/aws-credentials.conf
sudo systemctl daemon-reload && sudo systemctl restart docker   # ~10s API blip; container auto-restarts
```

**4.** Merge and deploy. Then confirm logs are arriving:

```bash
aws logs tail /larchbound/prod/api --follow --region us-east-1
```

**5. Alerts** (from your laptop; everything is in us-east-1, which is also where Route 53 publishes its metrics):

```bash
# Email topic. Click the confirmation link AWS emails you, or nothing is delivered.
TOPIC=$(aws sns create-topic --name larchbound-alerts --region us-east-1 --query TopicArn --output text)
aws sns subscribe --topic-arn "$TOPIC" --protocol email --notification-endpoint <you@example.com> --region us-east-1

# Server errors: level >= 50 with no `source` field. Alarm on any in a 5-minute window.
# (Re-running put-metric-filter / put-metric-alarm with the same name overwrites, so this is safe to repeat.)
aws logs put-metric-filter --region us-east-1 --log-group-name /larchbound/prod/api \
  --filter-name api-errors --filter-pattern '{ $.level >= 50 && $.source NOT EXISTS }' \
  --metric-transformations metricName=ApiErrors,metricNamespace=LarchBound,metricValue=1,defaultValue=0
aws cloudwatch put-metric-alarm --region us-east-1 --alarm-name larchbound-api-errors \
  --namespace LarchBound --metric-name ApiErrors --statistic Sum --period 300 \
  --evaluation-periods 1 --threshold 1 --comparison-operator GreaterThanOrEqualToThreshold \
  --treat-missing-data notBreaching --alarm-actions "$TOPIC" --ok-actions "$TOPIC"

# Browser errors from signed-in users: alarm at 3+ in a 15-minute window
aws logs put-metric-filter --region us-east-1 --log-group-name /larchbound/prod/api \
  --filter-name client-errors --filter-pattern '{ $.level >= 50 && $.source = "client" }' \
  --metric-transformations metricName=ClientErrors,metricNamespace=LarchBound,metricValue=1,defaultValue=0
aws cloudwatch put-metric-alarm --region us-east-1 --alarm-name larchbound-client-errors \
  --namespace LarchBound --metric-name ClientErrors --statistic Sum --period 900 \
  --evaluation-periods 1 --threshold 3 --comparison-operator GreaterThanOrEqualToThreshold \
  --treat-missing-data notBreaching --alarm-actions "$TOPIC" --ok-actions "$TOPIC"

# Sanity-check the patterns: expect the server filter to match only line 1 and the client filter only line 2
for P in '{ $.level >= 50 && $.source NOT EXISTS }' '{ $.level >= 50 && $.source = "client" }'; do
  aws logs test-metric-filter --region us-east-1 --filter-pattern "$P" --log-event-messages \
    '{"level":50,"msg":"request errored"}' '{"level":50,"source":"client","msg":"Client error: x"}' \
    '{"level":40,"source":"client","msg":"Client error: anon"}' '{"level":30,"msg":"request completed"}' \
    --query 'matches[].eventNumber' --output text
done

# Uptime: Route 53 checks /api/health through CloudFront from 3 regions every 30s
HC=$(aws route53 create-health-check --caller-reference "larchbound-api-$(date +%s)" \
  --health-check-config '{"Type":"HTTPS","FullyQualifiedDomainName":"larchbound.com","ResourcePath":"/api/health","Port":443,"RequestInterval":30,"FailureThreshold":3,"EnableSNI":true,"Regions":["us-east-1","us-west-2","eu-west-1"]}' \
  --query HealthCheck.Id --output text)
aws cloudwatch put-metric-alarm --region us-east-1 --alarm-name larchbound-api-down \
  --namespace AWS/Route53 --metric-name HealthCheckStatus --dimensions Name=HealthCheckId,Value="$HC" \
  --statistic Minimum --period 60 --evaluation-periods 2 --threshold 1 \
  --comparison-operator LessThanThreshold --treat-missing-data breaching \
  --alarm-actions "$TOPIC" --ok-actions "$TOPIC"
```

After a few minutes, check that the health check reports *Healthy* in the Route 53 console. If it doesn't, check two things: that the CloudFront `/api/*` behavior isn't caching `/api/health`, and that the WAF isn't blocking the Route 53 checkers.

**6. Test the alarm end to end.** Anonymous reports don't alarm, so send this one signed in. Sign in at larchbound.com, open DevTools → Console, and run `JSON.parse(localStorage['larchbound-auth']).state.token` to copy your token. Then send 3 reports to cross the client-error threshold:

```bash
TOKEN='<paste token>'
for i in 1 2 3; do
  curl -s -o /dev/null -w '%{http_code}\n' -X POST https://larchbound.com/api/client-errors \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d "{\"kind\":\"uncaught\",\"message\":\"alarm test $i\",\"url\":\"/\"}"
done
```

Each should print `204`. A `larchbound-client-errors` ALARM email should arrive within about 15 minutes, and an OK email after the next quiet 15-minute window. This exercises the log pipeline, the SNS topic and the email subscription. The server-error alarm shares all of those, and the step 5 sanity check covers its filter pattern.

### Reading logs

- **Live tail:** `aws logs tail /larchbound/prod/api --follow --region us-east-1` (add `--filter-pattern '{ $.level >= 50 }'` for errors only).
- **On the box:** `docker compose -f ~/larchbound/docker-compose.prod.yml logs --tail 100` still works via Docker's local cache.
- **CloudWatch → Logs Insights**, group `/larchbound/prod/api`:

  ```
  # Recent errors, server and client
  fields @timestamp, source, req.method, req.url, userSub, err.message, report.message
  | filter level >= 50 | sort @timestamp desc | limit 50

  # Everything one request did (from an X-Request-Id a friend sends you)
  filter req.id = "<request id>"

  # Slowest endpoints
  filter ispresent(responseTime) | stats avg(responseTime), max(responseTime), count() by req.method, req.url
  | sort max(responseTime) desc | limit 20
  ```

### Rotating the log writer's access key

Same as the SSM reader: create a second key for `larchbound-api-log-writer`, replace both values in `/etc/systemd/system/docker.service.d/aws-credentials.conf`, run `sudo systemctl daemon-reload && sudo systemctl restart docker`, confirm `aws logs tail` shows new lines, then deactivate and delete the old key.
