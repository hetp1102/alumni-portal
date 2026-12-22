<<<<<<< HEAD
# Alumni Mentorship & Job Referral Portal

Students book mock interviews with verified alumni and ask them for job referrals. Every step is tracked in the app instead of scattered LinkedIn DMs.

**Stack:** Next.js 15 (App Router) · TypeScript (strict) · Tailwind + shadcn-style components · PostgreSQL + Prisma · Auth.js (email OTP) · Zod · Cloudflare R2 · Resend · pg-boss · Vitest · Playwright · GitHub Actions · Vercel + Neon.

> **Status:** all 8 modules are implemented, but this code was written without being able to run `npm install`, lint, typecheck or the tests (the build environment had no network). Run the checklist under [First run](#first-run) before relying on it, and expect to fix a few small compile errors.

## Features by module

| # | Module | What it does |
|---|--------|--------------|
| 1 | Auth, roles, verification | Email OTP sign-in. Roles STUDENT, ALUMNI, ADMIN. Alumni must use a college-domain email, then wait in an admin approval queue. Rejected alumni see the reason and can re-apply. |
| 2 | Profiles + resume | Skills, target roles/companies, batch, time zone. PDF-only resume (max 5 MB) uploaded straight to R2 with a signed URL, then verified server-side. |
| 3 | Search + matching | Weighted score (skills 35, company 25, role 20, batch 10, availability 10) with the reasons shown for every match. |
| 4 | Slots + booking | Slots stored in UTC, shown in each user's time zone. Double-booking is prevented by `SELECT … FOR UPDATE` plus a unique constraint. `.ics` invite is emailed to both people. |
| 5 | Jobs + referrals | State machine with transition checks, `referral_events` audit log, resume snapshot taken at application time, max 3 active requests per student. |
| 6 | Reminders | pg-boss jobs send emails 24 h and 15 min before each session. |
| 7 | Feedback | Star rating plus a structured form after each session. |
| 8 | Notifications + analytics | Live notifications over server-sent events. Admin dashboard with usage numbers, reports queue and job moderation. |

## First run

```bash
cp .env.example .env          # then fill it in (see table below)
openssl rand -base64 32       # paste into AUTH_SECRET
npm install                   # also runs `prisma generate`
npx prisma db push            # or: npm run db:migrate -- --name init (recommended, creates migration files)
npm run db:seed               # demo data (never run against production)
npm run dev                   # http://localhost:3000
```

Without `RESEND_API_KEY`, emails (including the sign-in code) are printed in the terminal running `npm run dev`. Sign in as `admin@college.edu` (or whatever is in `ADMIN_EMAILS`).

Then verify the code compiles and passes:

```bash
npm run lint && npm run typecheck && npm test
TEST_DATABASE_URL=postgresql://… npm test      # adds the DB integration tests (see Testing)
npm run build
```

Commit `package-lock.json` after the first install, then CI can use `npm ci`.

## Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | yes | Postgres connection (Neon: the pooled URL) |
| `DIRECT_URL` | yes | Direct, non-pooled URL used by Prisma migrations and pg-boss. Locally, same as `DATABASE_URL` |
| `AUTH_SECRET` | yes | Signs sessions and hashes OTP codes. 32+ random characters |
| `APP_URL` | yes | Public base URL, used in email links |
| `ALUMNI_EMAIL_DOMAINS` | yes | Comma-separated domains alumni must sign in with |
| `STUDENT_EMAIL_DOMAINS` | no | If set, only these (plus alumni domains) can sign in. Empty = any email can register as a student |
| `ADMIN_EMAILS` | yes | Addresses that become ADMIN on first login. No admin sign-up UI exists |
| `RESEND_API_KEY`, `EMAIL_FROM` | prod | Email delivery. Production refuses to start sending without a key |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | for resumes | Cloudflare R2. Without them, the resume upload shows a clear "not configured" message |
| `CRON_SECRET` | for reminders on Vercel | Bearer token for `/api/jobs/run` |
| `OTP_IP_LIMIT_PER_HOUR`, `VERIFY_IP_LIMIT_PER_15M` | no | Per-IP rate limits (defaults 10 and 10) |
| `E2E_FIXED_OTP`, `TEST_DATABASE_URL` | tests only | `E2E_FIXED_OTP` is ignored when `NODE_ENV=production` |

### Cloudflare R2 setup

1. Create a **private** bucket and an API token with Object Read & Write on it.
2. Add a CORS rule so the browser can `PUT` directly (replace the origins):

```json
[{ "AllowedOrigins": ["http://localhost:3000", "https://your-app.vercel.app"],
   "AllowedMethods": ["PUT"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
```

## Architecture

```
Browser ──► Next.js (Vercel)
             ├─ middleware.ts        coarse route protection (JWT, edge-safe)
             ├─ Server Components    read data, call requireActive(role)
             ├─ Server Actions       validate with Zod → service → Prisma
             ├─ /api/notifications/stream   SSE
             ├─ /api/resume                 authorise → 60 s signed R2 URL
             └─ /api/jobs/run               cron entry for pg-boss
Neon Postgres ◄── Prisma (app data) and pg-boss (job queue, same database)
Cloudflare R2 ◄── browser PUT (signed URL); server verifies, copies snapshots
Resend        ◄── OTP, invites, reminders
```

```
src/
  auth.ts, auth.config.ts, middleware.ts   Auth.js (edge-safe config split from the DB-backed one)
  lib/
    authz.ts            evaluateAccess() + requireActive(): every guard goes through one tested function
    otp.ts, rate-limit.ts, env.ts, storage.ts, email.ts, ics.ts, matching.ts, referral-machine.ts, queue.ts, reminders.ts
    services/           bookings, referrals, notifications (transactions live here, UI-free and testable)
    validation/         Zod schemas shared by forms and actions
  components/           ui/ primitives, ActionForm + Field (pending, error and success states), shell
  app/(auth) (onboarding) (app) (admin)   route groups; each layout enforces its own role
prisma/schema.prisma, prisma/seed.ts
tests/unit, tests/integration, tests/e2e
```

### Security notes

- **Permissions are checked on the server.** `getCurrentUser()` reads role and status from the database on every call (not from the JWT), so approvals, suspensions and role changes apply immediately. Middleware is only a first filter.
- **OTP:** 6 digits, HMAC-hashed, 10-minute expiry, single use, 5 attempts per code, new code invalidates old ones. Errors never say whether an address exists.
- **Rate limits** (Postgres table, atomic upsert): 5 OTP requests/hour per email and 10 per IP; 10 verification attempts per 15 min per email and per IP.
- **CSRF:** all mutations are Server Actions, which Next.js protects with Origin checks. The only non-GET route handler (`/api/jobs/run`) requires a bearer secret.
- **Uploads:** content type and size checked before signing, then the real size and the `%PDF-` magic bytes are checked after upload; bad files are deleted. Keys are namespaced per user and confirmed against the caller. Downloads are authorised per request and redirect to a 60-second signed URL.
- **Headers:** `nosniff`, `X-Frame-Options: DENY`, HSTS, referrer and permissions policies. A strict CSP is not set because Next.js inline scripts need nonces. Add one before launch if your reviewers require it.
- **Secrets** come only from environment variables, validated by Zod at first use.

### Booking concurrency

`bookSlot()` runs in one transaction: `SELECT … FOR UPDATE` on the slot row serialises competing requests, the loser sees an existing booking, and `bookings.slot_id UNIQUE` is a second line of defence. `tests/integration/booking-concurrency.test.ts` fires 100 simultaneous bookings and asserts exactly one wins. Cancelling a session deletes the booking row, which frees the slot.

### Referral state machine

`APPLIED → RESUME_REVIEWED → REFERRED → INTERVIEWING → HIRED | REJECTED`, with `WITHDRAWN` allowed from any non-final state. `transitionReferral()` locks the row, checks who is acting (only the job's alumnus moves it forward, only the student withdraws), rejects invalid moves and writes a `referral_events` row in the same transaction. The transition table is in `src/lib/referral-machine.ts`.

## Reminders (pg-boss)

Booking a slot enqueues two delayed jobs. Something has to process them:

- **Always-on host (recommended):** run `npm run worker` on Railway, Fly.io, Render or a small VPS with the same env vars.
- **Vercel only:** call `GET /api/jobs/run` every minute with `Authorization: Bearer $CRON_SECRET`. Vercel Cron does this automatically when `CRON_SECRET` is set, but the Hobby plan only allows daily crons, so on Hobby use a free external pinger (for example cron-job.org). The endpoint also deletes expired OTP and rate-limit rows.

Use the **direct** (non-pooled) Neon URL as `DIRECT_URL`; pg-boss needs session-level features.

## Testing

| Command | What runs |
|---------|-----------|
| `npm test` | Unit tests: OTP, authorisation matrix, matching, state machine, ICS, time zones, validation. DB integration tests run only when `TEST_DATABASE_URL` is set (use a throwaway database with the schema pushed) |
| `npm run test:e2e` | Playwright on desktop and a Pixel 7 profile. Needs a seeded database and `ADMIN_EMAILS` / `ALUMNI_EMAIL_DOMAINS` matching `E2E_ADMIN_EMAIL` / `E2E_DOMAIN` (defaults `admin@college.edu`, `college.edu`) |

## Deploy (Vercel + Neon)

1. Create a Neon project. Copy the pooled string to `DATABASE_URL` and the direct string to `DIRECT_URL`.
2. Run the schema against Neon once: `DATABASE_URL=… DIRECT_URL=… npx prisma migrate deploy` (after creating migrations with `npm run db:migrate`), or `npx prisma db push` for a quick start.
3. Import the repo in Vercel, add every variable from the table, deploy.
4. Add the production URL to the R2 CORS rule, set `APP_URL`, verify your sending domain in Resend.
5. Start the reminder worker or the cron pinger (see above).
6. Do **not** run the seed script against production.

## Decisions and open questions

These were assumptions, because the brief left them open. Each is a small change:

1. **Who can register as a student:** any email, unless `STUDENT_EMAIL_DOMAINS` is set.
2. **One role per account.** An alumnus who is also a student would need a second email.
3. **REJECTED in the referral flow** is allowed from every non-final state (an alumnus can decline at any point). To allow it only after INTERVIEWING, edit three rows in `referral-machine.ts`.
4. **No separate audit log table.** Admin decisions are recorded on the verification request (reviewer, note, time); referral changes in `referral_events`. A general `audit_logs` table was proposed but not added, since it was not in the table list.
5. **Applying twice to the same job is blocked**, even after withdrawing.
6. **Cancelled bookings are deleted** (the notification keeps the record), so a slot can be rebooked.
7. **Seed resumes are placeholders:** demo "View resume" links return an error until a real PDF exists at `seed/demo-resume.pdf` in the bucket.
8. **Search runs in memory** over up to 300 active alumni. That is fine for a campus; move it to SQL if the alumni count grows into the thousands.
9. **UI components** are hand-written in the shadcn style (`components.json` is included), so you can add more with `npx shadcn add`.
=======
# alumni-portal
>>>>>>> fb17efb7bcfaac96b2ea5c4a1a22475da1ea33d1
