# Decisions

Choices made where the spec was open or ambiguous. Each uses the safest reading.

## Phase 1

| # | Topic | Decision | Why |
|---|---|---|---|
| 1 | Git repo | `sethu/` is its own git repo (`git init`), not part of the parent folder's repo | The enclosing repo's root is the user's home directory; committing there would be wrong. |
| 2 | Auth library | Hand-rolled HS256 JWT (`jose`) in an httpOnly cookie, not Auth.js v5 | Allowed by the spec; smaller, fully testable, and Edge-safe for middleware. |
| 3 | Password hashing | `bcryptjs`, cost 12; passwords capped at 72 bytes | Pure JS (no native build on Windows). bcrypt ignores bytes past 72, so longer ones are rejected instead of silently truncated. |
| 4 | Rate limit meaning | "5 attempts / 15 min" = 5 **failed** attempts per (email + IP) in a sliding window. Once reached, **every** attempt for that key gets 429 (even the right password) until the window passes. A success clears the counter. | Counting only failures avoids locking out normal users; refusing a correct password after the limit stops brute-force without leaking which guess was right. |
| 5 | Rate-limit storage | In process memory | Single-process demo. Next step: move to a PostgreSQL table if the app ever runs on more than one instance. |
| 6 | Session freshness | Each page and API call re-reads the parent from the DB | A deleted account is logged out everywhere at once; role changes apply immediately. |
| 7 | Self-promotion | `PUT /api/me` is `.strict()`; `role`, `email` and `passwordHash` can't be changed | Prevents a parent from making themselves admin. |
| 8 | Delete account | `DELETE /api/me` needs `{ "confirm": true }` plus a two-step button in Settings; DB cascades remove everything | Guards against accidental deletion. |
| 9 | Location precision | "Use my location" rounds to 3 decimals (~100 m) before saving | Enough for "near me", less precise than a home address. |
| 10 | Pre-login language | Stored in a non-httpOnly `sethu_lang` cookie (not sensitive). After login, `Parent.preferredLang` is used. | Lets the sign-up and log-in pages switch language. |
| 11 | Login `next` redirect | Only same-site relative paths are allowed (`lib/safe-redirect.ts`) | Prevents open redirects. |
| 12 | Banned-word list | The spec's EN words plus Hindi/Telugu equivalents (असामान्य, लक्षण, विकार, అసాధారణ, లక్షణ, రుగ్మత). **TODO: review** | Rule 1 should hold in every UI language. |
| 13 | Translations | HI, Hinglish and TE strings were written by the agent. **TODO: review by native speakers** | No reviewed copy was provided. |
| 14 | Seed data | 6 fake centres (phones `040-0000-00xx`); **one unverified centre and one expired session on purpose**, for the Phase 3 tests. Tips are general and marked `DEMO DATA — TODO: review`. Seed only deletes demo rows. | Never invent real CDC data; the seed is safe to re-run. |
| 15 | Seed admin | `admin@sethu.test` / `Admin@1234` (override with `SEED_ADMIN_PASSWORD`) | The spec asks for an admin but names no credentials. Demo only. |
| 16 | DB checks | Extra SQL CHECK constraints: `count` 1–50, `meals` NULL or 0–10, lowercase email | Defence in depth behind Zod. |
| 17 | PostgreSQL version | Works on 16+; this machine has 17 (port 5433) and 18 (port 5432) | No PG16-only features are used. |
| 18 | Tests without a DB | Auth route tests use an in-memory Prisma fake (`tests/helpers/fake-db.ts`) | Unit tests run anywhere. CI also runs `migrate deploy` + seed against real Postgres. |
| 19 | Placeholders | Track sheet, CDC sessions, Chat and Timeline are placeholder pages in Phase 1 | Filled in Phases 2–5. |
| 20 | LLM provider | `LLM_PROVIDER=groq` (key supplied by the user, kept in `.env` only) | The provider is behind the `LlmProvider` interface in Phase 4. |

## Phase 2

| # | Topic | Decision | Why |
|---|---|---|---|
| 21 | Rule windows | Rules 1 (safety) and 2 (lost skill) look at the **4 weeks ending with the shown week**. Rules 4 and 5 look at the shown week only. | "Came up lately" needs a window; 4 weeks matches the longest export. TODO: review. |
| 22 | Rule 3 "min 5/week" | The two most recent weeks (W-1 and W) must each be ≥ 5, and W-2 must be > 0. Each step must be ≥ +50 % (inclusive, so 6 → 9 counts). | A rise from zero isn't a percentage. TODO: review. |
| 23 | Rule 4 "new behaviour" | New = no entries for that behaviour in the 4 weeks before the shown week; seen on ≥ 4 **distinct days**. **Not applied to `want_more` behaviours.** | A new skill showing up often is good news, not something to flag. TODO: review. |
| 24 | Rule 5 | Counts distinct days with any `strong` entry, not the number of entries. | Matches "on ≥ 3 days". |
| 25 | Part-week trend | For the current week, "vs last week" compares with last week **up to the same weekday**. | Otherwise every Monday would read "↓ fewer". |
| 26 | Grid rows | Rows are tracked behaviours with status `active` or `paused` (paused rows are greyed). `suggested` behaviours (from Manno, Phase 4) are hidden until accepted. Entries without a tracked behaviour get their own row, grouped by name. | Nothing logged is ever hidden. |
| 27 | Delete vs pause | "Stop tracking" deletes the behaviour **and its entries** after a confirm that suggests Pause instead. Pause keeps everything. | Avoids orphaned entries showing up as unexplained rows. |
| 28 | Duplicate names | Quick add with a "new behaviour" whose name matches an existing one (case-insensitive) reuses it. POST `/api/track/behaviours` with a duplicate name returns 409. | One row per behaviour. |
| 29 | Idempotency | Re-sending a `clientMessageId` returns the original entry with **200** and `duplicate: true`. Reusing another parent's id returns **409**, without revealing that entry. | Safe retries, no cross-parent leak. |
| 30 | Behaviour names | Quick add asks for the behaviour name in English (hint shown), because stored data is English and goes into the CDC export. `nameLocal` is kept for a later local label. | Spec: "Stored data is English." |
| 31 | PDF fonts | The export uses PDFKit's built-in Helvetica (Latin only). Text in Telugu/Devanagari is replaced with "(written in another script - see the app)". Next step: embed Noto Sans Telugu / Devanagari. | No bundled font files yet; avoids broken glyphs. |
| 32 | Export range | "Last 2/4 weeks" = the current week plus the previous 1/3 weeks. | Simple, predictable. |
| 33 | Integration tests | API tests run against a separate PostgreSQL database (`DATABASE_URL_TEST`, name must contain "test"). It is migrated and seeded before each run; tests clean up their own rows. Skipped if the variable is unset. | Real SQL behaviour (unique keys, cascades, `mode: insensitive`) can't be faked faithfully. |
| 34 | Seed spread | Seed entries are spread over the week with a fixed mixed order, varied per behaviour. | The earlier "every 3rd day" spread put everything on Mon/Thu. |

## Phase 3

| # | Topic | Decision | Why |
|---|---|---|---|
| 35 | Area → map point | Typed areas are matched against a small built-in list of ~17 Hyderabad localities with approximate coordinates (`lib/cdc/areas.ts`, incl. Telugu/Hindi spellings). If no match, the area is checked against verified centres' `area` field. If still unknown, **all** sessions are shown without distances, with a note. **TODO: review**; next step: a geocoding API. | No geocoding service in the demo; never guess a location. |
| 36 | Default radius | 10 km by default; "Wider area" goes to the 25 km maximum (the MCP limit). | Keeps "near me" meaningful. |
| 37 | Online sessions | Online sessions ignore the radius (no travel needed). Their distance isn't shown and they get no Directions button. | Distance doesn't matter for online. |
| 38 | Date range | "Next 4 weeks" by default. This week = today to Sunday; next week = Mon–Sun; weekends = Sat/Sun in the next 4 weeks. A session shows only if it is valid **and** meets on at least one day in the range; "Next:" shows that first date. | "Valid in the date range" alone would list a Wednesday-only group under "weekends". |
| 39 | Sort | Distance (unknown last), then the soonest date, then start time. | Spec. |
| 40 | Location precedence | URL `lat/lng` → URL `area` → the parent's saved location → their saved area. The area box is prefilled from the profile. "Use my location" passes rounded coordinates in the URL and doesn't change the profile. | Least surprise; location is saved only from Settings. |
| 41 | Saved sessions | Only sessions at verified centres can be saved; saving is idempotent. The "Saved sessions" view ignores filters and shows saved sessions that still meet in the next 4 weeks. | Nothing unverified reaches a parent. |
| 42 | Unverified centres | Hidden from search, centre details and Save. Visible only in `/admin`, marked "(unverified)". | Spec: only verified centres. |
| 43 | Admin editor | English only (internal tool). Admin role is checked in middleware **and** in each handler, re-read from the DB, so a forged token can't help. Tips containing diagnostic words are rejected with 422. | Defence in depth; Rule 1 also covers tips. |
| 44 | Shared search | `lib/cdc/search.ts` (`searchSessions`, `nearestCentre`) and `sessionSearchSchema` are built for reuse by the Phase 4 MCP tools `search_cdc_sessions` and `nearest_cdc`. | One source of truth for directory data. |
| 45 | "Today" | Always computed in Asia/Kolkata (`todayISO()`), including in the admin UI. | The admin table first used UTC and missed an expired session early in the Indian morning. |
