# BrainDeck Repository — Comprehensive Issues Audit

*Audit performed on 2026-12-23 against commit `cda7d07` ("Image upload is handled")*

---

## 🔴 CRITICAL — Security & Authorization

| # | Issue | File:Line | Impact |
|---|-------|-----------|--------|
| **C1** | **No ownership check on `/api/sets/:id`** — any authenticated or guest user can read any study set by sequential integer ID | `backend/src/index.ts:313–329` | Data leakage; PII/study content exposed |
| **C2** | **JWT default secret fallback** — `process.env.JWT_SECRET \|\| 'dev_secret_key_change_me'` in both auth routes and middleware; if env unset, tokens signed/verified with public constant | `backend/src/routes/auth.ts:9`, `backend/src/middleware/auth.ts:4` | Auth bypass; token forgery; privilege escalation |
| **C3** | **`/api/jobs/:id` fully unauthenticated** — returns full job result (study set + OCR text/metrics) and error details | `backend/src/index.ts:277–311` | Job result hijacking; information disclosure |
| **C4** | **`/api/queue-status` unauthenticated** — exposes internal queue counts (waiting/active/completed/failed) | `backend/src/index.ts:293–308` | Operational intel leakage; DoS targeting aid |
| **C5** | **`/api/ocr` unauthenticated & unrate-limited** — accepts any `image/*` mimetype (spoofable, no magic-byte check), spawns Tesseract worker per call (~5 MB model load) | `backend/src/index.ts:256–275`, `backend/src/services/ocr.ts:56` | CPU/memory exhaustion; billable API abuse |
| **C6** | **User enumeration on signup** — `"Email already in use"` reveals registered emails | `backend/src/routes/auth.ts:32` | Account enumeration; privacy violation |
| **C7** | **Google OAuth missing `email_verified` check** — accepts ID token without verifying Google confirmed email ownership | `backend/src/routes/auth.ts:110–130` | Account takeover via unverified emails |
| **C8** | **Error detail leakage on `/api/generate`** — returns `details: error.message` to client (internal stack traces, DB errors) | `backend/src/index.ts:153` | Information disclosure; debugging aid for attackers |
| **C9** | **CORS rejection throws 500** — `callback(new Error('Not allowed by CORS'))` becomes unhandled Express error instead of proper 403 | `backend/src/index.ts:63` | Internal error exposure; potential stack traces |
| **C10** | **`X-Forwarded-For` rate-limit spoofing** — `trust proxy: 1` + client-supplied header without trusted-proxy validation | `backend/src/index.ts:50`, `backend/src/middleware/rateLimiter.ts:6` | IP-based limit bypass behind misconfigured proxies |

---

## 🟠 HIGH — Correctness, Crashes & Data Integrity

| # | Issue | File:Line | Impact |
|---|-------|-----------|--------|
| **H1** | **`parseInt(req.params.id)` without validation** — non-numeric IDs produce `NaN` → Postgres integer syntax error → 500 instead of 400/404 | `backend/src/index.ts:315` | Crash on malformed requests; poor UX |
| **H2** | **`StudySetRepository.getById` omits `id`, `ocr`, `cacheHit`** — returns only `{topic, summary, time, flashcards, quiz}` | `backend/src/repositories/StudySetRepository.ts:81–114` | UI contract breach: badges disappear on reload/bookmark; `StudySet.id` undefined |
| **H3** | **Frontend crashes when `questions` array is empty** — `currentQuestion = questions[0]` → `undefined` → render accesses `.question` | `frontend/src/components/Quiz.tsx:17` | Runtime error; blank screen on empty quiz |
| **H4** | **Quiz allows `answer_index` out of range** — no validation that `answer_index < choices.length`; Zod schema lacks min choices/answer constraints | `backend/src/services/ai.ts:30–35`, `frontend/src/types.ts:9–13` | Unanswerable questions; score logic breaks |
| **H5** | **Home page `item.summary.substring(0, 60)` crashes if `summary` is null/undefined** — DB allows nullable summary | `frontend/src/pages/HomePage.tsx:225` | Runtime error on history load |
| **H6** | **`/api/generate/file` has no cache check at all** — text PDFs skip semantic cache entirely; only image OCR path in worker checks cache | `backend/src/index.ts:180–255`, `backend/src/services/queue.ts` | Duplicate work; wasted Gemini calls; slower responses |
| **H7** | **`instructions` from file upload body unbounded & unvalidated** — passed directly to AI prompt (prompt injection vector) | `backend/src/index.ts:220–230` | Prompt injection; output manipulation |
| **H8** | **Scanned PDFs report fabricated OCR metrics** — `confidence: 99`, `wordCount: 0`, fake text shown in UI | `backend/src/services/queue.ts:113–114` | Misleading UI; trust erosion |
| **H9** | **Worker polling has no abort on unmount** — `pollForJob` swallows all errors, retries indefinitely, leaks after navigation | `frontend/src/api/client.ts:112–180` | Memory leaks; ghost requests; race conditions |
| **H10** | **`authProvider = 'google'` users can have `password_hash = NULL` but CHECK constraint permits it; email login path rejects Google accounts** — schema allows, code rejects, UX inconsistent | `backend/migrations/1739000000002_add-users-auth.js:18–22`, `backend/src/routes/auth.ts:40–44` | Confusing UX; locked-out accounts if password never set |
| **H11** | **No graceful shutdown for BullMQ worker/queue** — `SIGTERM`/`SIGINT` not handled; in-flight jobs lost on deploy/restart | `backend/src/services/queue.ts` (no signal handlers) | Job loss; inconsistent state |
| **H12** | **No retryability classification** — validation failures (permanent) burn retries and Gemini quota alongside transient errors | `backend/src/services/queue.ts:30–35` | Wasted quota; stuck retries |
| **H13** | **Email case-sensitivity mismatch** — Postgres unique index is case-sensitive; Google emails lowercase; signup/login case-sensitive → duplicate accounts possible | `backend/src/routes/auth.ts:25–35`, `backend/migrations/...add-users-auth.js:14` | Account fragmentation; login failures |

---

## 🟡 MEDIUM — Reliability, Performance & Maintainability

| # | Issue | File:Line | Impact |
|---|-------|-----------|--------|
| **M1** | **Tesseract worker created & terminated per OCR call** — no pooling; `createWorker('eng')` loads ~5 MB model each request; with `concurrency: 5` up to 5 simultaneous loads | `backend/src/services/ocr.ts:56`, `backend/src/services/queue.ts:15` | High CPU/memory; slow cold starts; OOM risk |
| **M2** | **`eng.traineddata` (5 MB) committed to repo** — tesseract.js defaults to CDN worker/lang unless `workerPath`/`langPath` configured; file unused | `backend/eng.traineddata`, `backend/src/services/ocr.ts:56` | Repo bloat; wasted bandwidth; not actually used |
| **M3** | **`backend/dist/` committed (3 files, 28 KB)** — stale builds risk; `npm run start` runs `dist/index.js` without requiring rebuild; README omits `build` step | `backend/dist/`, `backend/package.json:6`, `README.md` | Stale code in prod; confusing deploy |
| **M4** | **Partial `backend/node_modules/.package-lock.json` tracked** — `node_modules` should be gitignored entirely | `backend/node_modules/.package-lock.json`, `.gitignore` missing entry | Repo pollution; noise |
| **M5** | **`backend/schema.sql` corrupt (19 bytes, UTF-16/UTF-32 NUL bytes)** — unreadable, not used by migrations, stale duplicate | `backend/schema.sql` | Confusion; git bloat; can't inspect |
| **M6** | **Root `package.json` corrupt/merged** — mixes frontend/backend deps, conflicting Vite versions (`^7.2.7` vs `^6.2.0`), missing `react-router-dom`, `@react-oauth/google`; `frontend/package.json` is actual manifest | `package.json` (root) | Build failures if root manifest used; dependency confusion |
| **M7** | **`@google/genai: "latest"` floating dependency** — supply-chain risk; non-reproducible builds | `backend/package.json:13` | Unexpected breaking changes |
| **M8** | **`text-embedding-004` deprecated model** — hardcoded in AI service and `vector(768)` in migration; migration needed for dimension change | `backend/src/services/ai.ts:94`, `backend/migrations/...init-schema.js:13` | Future breakage; dimension mismatch |
| **M9** | **No DB indexes on FK columns (`flashcards.set_id`, `quiz_questions.set_id`)** — Postgres doesn't auto-index FKs; joins scan | `backend/migrations/...init-schema.js` | Slow queries as data grows |
| **M10** | **No index supporting `LOWER(topic)` for exact/ semantic cache lookups** — sequential scans on cache checks | `backend/src/repositories/StudySetRepository.ts:140,173` | Cache lookup latency grows with data |
| **M11** | **Redis connection at module level without error handling/reconnect** — `new IORedis(...)` outside request scope; outage breaks rate limiting | `backend/src/middleware/rateLimiter.ts:3–5` | Cascade failures; 500s on Redis blips |
| **M12** | **No test script/runner despite `ocr.test.ts` existing** — `backend/package.json` lacks `test` command; `vitest` not in deps | `backend/package.json`, `backend/src/services/__tests__/ocr.test.ts` | No CI validation; untested code |
| **M13** | **No security headers (Helmet/CSP/HSTS)** — Express 4 without hardening | `backend/src/index.ts` | XSS/clickjacking surface |
| **M14** | **No email verification, password reset, refresh tokens, or token revocation** — JWT-only stateless auth with 7d expiry | `backend/src/routes/auth.ts`, `backend/src/middleware/auth.ts` | Account recovery impossible; long-lived tokens |
| **M15** | **`generationLimiter` uses Redis store but no health check** — rate limiter can become unavailable silently | `backend/src/middleware/rateLimiter.ts:15–25` | Open/blocked unpredictably |
| **M16** | **Logger logs full error objects (may include buffers/PII)** — Winston JSON to console only, no rotation | `backend/src/utils/logger.ts:15–25` | Log spam; PII leakage in logs |
| **M17** | **Frontend has no Tailwind config file** — uses CDN `cdn.tailwindcss.com` in `index.html` (no JIT, larger bundle, no custom config) | `frontend/index.html:9–21`, missing `tailwind.config.js` | Larger CSS; no purge; dev dependency on CDN |
| **M18** | **Frontend `localStorage` stores JWT + user (XSS exfiltration risk)** — no HttpOnly cookie option; no expiry validation on load | `frontend/src/context/AuthContext.tsx:20–35` | Token theft via XSS; stale sessions |
| **M19** | **No global 401 interceptor / auto-logout** — expired token only fails on next API call; UI shows logged-in until then | `frontend/src/api/client.ts`, `frontend/src/context/AuthContext.tsx` | Confusing UX; ghost auth state |
| **M20** | **No ErrorBoundary in React tree** — any render crash (empty quiz, null summary) blanks entire app | `frontend/src/App.tsx` | Unrecoverable white screen |

---

## 🟢 LOW — Documentation, Hygiene & Polish

| # | Issue | File:Line | Impact |
|---|-------|-----------|--------|
| **L1** | **README brands app "FlashMind AI"** but repo is `BrainDeck`; clone URL wrong (`yourusername/flashmind-ai`); `cd flashmind-ai` | `README.md:1,3,49–50` | Misleading docs; clone fails |
| **L2** | **README omits `npm run build` before `npm run start`** — backend requires compiled `dist/` | `README.md:55–60` | Deploy confusion |
| **L3** | **README missing required env vars** — `JWT_SECRET`, `GOOGLE_CLIENT_ID` behavior not documented | `README.md` | Setup failures |
| **L4** | **README omits endpoints** — `/api/ocr`, `/api/queue-status`, `/api/sets/:id`, `/api/history` not listed | `README.md` | API discoverability |
| **L5** | **PROJECT_MAP claims `backend/.env` present** — it's gitignored; also missing queue-status, sets endpoint docs | `PROJECT_MAP.md:36` | Stale architecture doc |
| **L6** | **Commit `f879baa` has corrupted message** — `sh: line 1: wq: command not found` (editor quit error) merged into history | `git log --oneline` | Dirty history; confusion |
| **L7** | **`metadata.json` unused** — 172 bytes, no references in codebase | `metadata.json` | Dead file |
| **L8** | **`frontend/public/images/brain-cube.png` 728 KB** — uncompressed; no WebP/AVIF; logo loads on every page | `frontend/public/images/brain-cube.png` | Page weight; slow LCP |
| **L9** | **Header logo uses relative path** — `<img src="images/brain-cube.png">` breaks on `/set/:id` (resolves to `/set/images/...`) | `frontend/src/components/Header.tsx:37` | Broken logo on study pages |
| **L10** | **No `.env.example` files** — neither backend nor frontend documents required variables | (missing) | Onboarding friction |
| **L11** | **`Flashcard` flip uses clickable `div` without keyboard/ARIA** — inaccessible; duplicate tags as React keys (warning if AI returns duplicates) | `frontend/src/components/Flashcard.tsx` | A11y violation; key warnings |
| **L12** | **`backend/src/utils/logger.ts` service name `flashmind-backend`** — mismatched with actual repo name | `backend/src/utils/logger.ts:8` | Log filtering confusion |
| **L13** | **No lint/format/test config anywhere** — neither ESLint, Prettier, nor Husky | (missing) | Code quality drift |

---

## 📋 Summary by Category

| Category | Count |
|----------|-------|
| 🔴 Critical (Security/Auth) | 10 |
| 🟠 High (Correctness/Crashes) | 13 |
| 🟡 Medium (Reliability/Perf) | 20 |
| 🟢 Low (Docs/Hygiene) | 13 |
| **Total** | **56** |

---

## 🎯 Recommended Fix Order

1. **C2, C3, C4, C5, C7** — Auth bypass & data leakage (immediate)
2. **C1, C6, C8, C9** — Authorization & error handling
3. **H1–H5, H9** — Crash bugs affecting users now
4. **H6, H7, H8, H10–H13** — Correctness & background job reliability
5. **M1–M12** — Performance, build hygiene, testability
6. **M13–M20** — Hardening & UX polish
7. **L1–L13** — Documentation & repo cleanup

---

## 📁 Files Needing Changes (Priority)

| File | Primary Issues |
|------|----------------|
| `backend/src/index.ts` | C1, C3, C4, C5, C8, C9, H1, H6 |
| `backend/src/routes/auth.ts` | C2, C6, C7, H10, H13 |
| `backend/src/middleware/auth.ts` | C2, C9 |
| `backend/src/middleware/rateLimiter.ts` | C10, M11, M15 |
| `backend/src/services/queue.ts` | H8, H11, H12, M1 |
| `backend/src/services/ocr.ts` | C5, M1, M2 |
| `backend/src/repositories/StudySetRepository.ts` | H2, M9, M10 |
| `backend/src/utils/logger.ts` | M16, L12 |
| `backend/package.json` | M7, M12 |
| `backend/migrations/...init-schema.js` | M8, M9, M10 |
| `backend/eng.traineddata` | M2 (delete) |
| `backend/dist/` | M3 (gitignore + remove) |
| `backend/node_modules/.package-lock.json` | M4 (gitignore + remove) |
| `backend/schema.sql` | M5 (delete or regenerate) |
| `frontend/src/components/Quiz.tsx` | H3, H4 |
| `frontend/src/pages/HomePage.tsx` | H5 |
| `frontend/src/api/client.ts` | H9 |
| `frontend/src/components/Header.tsx` | L9 |
| `frontend/src/components/Flashcard.tsx` | L11 |
| `frontend/src/context/AuthContext.tsx` | M18, M19 |
| `frontend/src/App.tsx` | M20 |
| `frontend/index.html` | M17 (add Tailwind config) |
| `frontend/package.json` | (verify deps — OK) |
| `README.md` | L1–L4 |
| `PROJECT_MAP.md` | L5 |
| `.gitignore` / `backend/.gitignore` | M3, M4, M5 |
| `package.json` (root) | M6 (delete or fix) |
| `metadata.json` | L7 (delete) |
| `frontend/public/images/brain-cube.png` | L8 (compress/convert) |