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
