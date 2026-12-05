# HappenU Java Backend — Run Guide & Frontend API Contract

## 1. Quick Start (Compile & Run with Zero Dependencies)

Requires standard JDK (Java 11+). No Maven, Gradle, Spring Boot, or external JARs needed.

From the repository root (`FOP Hackathon/`):

```powershell
# 1. Compile all Java backend source files
New-Item -ItemType Directory -Force -Path backend\out | Out-Null
$sources = Get-ChildItem -Path backend\src -Recurse -Filter *.java | ForEach-Object { $_.FullName }
javac -encoding UTF-8 -d backend\out $sources

# 2. Start the HTTP REST API server (also serves Live Playground at http://localhost:8080/)
java -cp backend\out com.happenu.Main

# (Optional) Launch the interactive Scanner text menu
java -cp backend\out com.happenu.Main --console

# (Optional) Run the automated verification suite
java -cp backend\out com.happenu.test.BackendSelfTest
```

- **API Base URL:** `http://localhost:8080/api` (CORS enabled + security headers + 8-thread concurrent pool)
- **Live Browser Playground:** Open `http://localhost:8080/` in Chrome after starting the Java server to test every endpoint visually!
- **Plug-and-Play Frontend Connector:** Import or include `frontend/happenu-api.js` (also served at `http://localhost:8080/happenu-api.js`) so your frontend teammates can call `await HappenU.login(email, pw)`, `await HappenU.getEvents()`, `await HappenU.parseAnnouncement(text)`, etc. without manually crafting `fetch()` URLs or headers!

---

## 2. Setting Up Live AI (`backend/config.txt`)

To enable live AI replies using Malaysia's **ILMU API** (or any OpenAI-compatible provider), create **`backend/config.txt`** locally (gitignored — **never commit this file**):

```properties
API_URL=https://api.ilmu.ai/v1/chat/completions
API_KEY=<paste-your-ilmu-key-here>
MODEL=ilmu/nemo-super
TIMEOUT_MS=15000
```

- Missing key or offline network triggers `AIServiceException`, handled gracefully with deterministic offline fallbacks while logging every response to `backend/data/ai_log.txt`.
- Append `?strict=true` to any AI endpoint to demonstrate the raw `AIServiceException` (HTTP `503 AI_SERVICE_UNAVAILABLE`).

---

## 3. Seeded Demo Accounts (First Launch)

| Role | Email | Password | Capabilities |
|---|---|---|---|
| **Admin** | `admin@happenu.um.edu.my` | `Admin123!` | Review organiser applications, AI assessments, resolve community flags, revoke badges, export platform SDG report |
| **Verified Organiser** | `pekom@um.edu.my` | `Pekom123!` | Certified badge (`PEKOM`), `+100` Discover priority boost, `OFFICIAL` events (up to 5,000 seats), pass-code check-in, AI impact report |
| **Verified Organiser** | `volunteer@um.edu.my` | `Volunteer123!` | Certified badge (`UM Community Care`), `+100` priority boost, `OFFICIAL` events |
| **Normal Student** | `kasun@siswa.um.edu.my` | `Student123!` | Discover, register (with pass code), FIFO waitlist, favourites, publish open `COMMUNITY` events (5 active / 100 seats), apply for certification |
| **Normal Student** | `aisyah@siswa.um.edu.my` | `Student123!` | Same as student + pre-seeded `PENDING` verification application (`A0001`) ready for Admin demo |

---

## 4. Response Format & Error Codes

Every JSON endpoint returns one consistent shape:
- **Success:** `{"ok": true, "data": ...}`
- **Error:** `{"ok": false, "error": {"code": "EVENT_FULL", "message": "..."}}`

| HTTP | Error Code | Java Custom Exception |
|---|---|---|
| `400` | `INVALID_INPUT` | `InvalidInputException` |
| `400` | `REGISTRATION_CLOSED` | `RegistrationClosedException` |
| `401` | `AUTHENTICATION_FAILED` | `AuthenticationException` |
| `403` | `UNAUTHORIZED_ACTION` | `UnauthorizedActionException` |
| `404` | `ENTITY_NOT_FOUND` | `EntityNotFoundException` |
| `409` | `DUPLICATE_REGISTRATION` | `DuplicateRegistrationException` |
| `409` | `EVENT_FULL` | `EventFullException` |
| `409` | `SCHEDULE_CONFLICT` | `ScheduleConflictException` |
| `429` | `RATE_LIMIT_EXCEEDED` | `RateLimitExceededException` |
| `500` | `DATA_PERSISTENCE_ERROR` | `DataPersistenceException` |
| `503` | `AI_SERVICE_UNAVAILABLE` | `AIServiceException` |

Attach `Authorization: Bearer <token>` on authenticated routes.

---

## 5. Complete REST API Endpoints

### Health & Metadata
- `GET /api/health` — Server status, AI readiness, platform & SDG stats.
- `GET /api/meta` — Allowed `categories`, `communityIntents`, `eventTiers`, `roles`, `safetyLevels`.

### Authentication, Profile, Notifications & Reputation
- `POST /api/auth/register` — Register new student (`fullName`, `email`, `password`, `faculty`, `interests`).
- `POST /api/auth/login` — Login (rate-limited: max 10 failed attempts / 5 min). Returns `{token, user}`.
- `POST /api/auth/logout` *(Auth)* — Revoke session token.
- `GET /api/users/me` *(Auth)* — Current user profile, badges, quotas.
- `PATCH /api/users/me` *(Auth)* — Update `fullName`, `faculty`, `interests`.
- `GET /api/users/me/events` *(Auth)* — Hosted events.
- `GET /api/users/me/registrations` *(Auth)* — Active registrations with `checkInCode` & full `event`.
- `GET /api/users/me/favourites` *(Auth)* — Bookmarked events.
- `GET /api/users/me/waitlist` *(Auth)* — Current user's FIFO waitlist positions.
- `GET /api/users/me/notifications` *(Auth)* — In-app notifications (`unreadCount`, `notifications[]`).
- `POST /api/users/me/notifications/{id}/read` *(Auth)* — Mark notification read.
- `GET /api/users/{id}/reputation` *(Public)* — Host Community Trust Score (`0-100`), badge, real check-ins, and flag count.

### Events (Open Community + Certified Official, Paginated)
- `GET /api/events` — Query params: `q`, `category`, `intent`, `tier` (`OFFICIAL`/`COMMUNITY`), `verifiedOnly=true`, `dateFrom`, `dateTo`, `sortBy` (`priority`|`popular`|`recent`|`date`), `page=1`, `pageSize=20`. Returns `{count, pagination, events}`.
- `POST /api/events` *(Auth)* — Publish event (any student for `COMMUNITY`; Verified Organiser/Admin for `OFFICIAL`). Auto-tags baseline `safetyStatus`.
- `GET /api/events/{id}` — Event detail + increments views + returns `isRegistered`, `myCheckInCode`, `isFavourited`, `waitlistCount`, `myWaitlistPosition`.
- `PATCH /api/events/{id}` *(Host or Admin)* — Partial update.
- `DELETE /api/events/{id}` *(Host or Admin)* — Delete event.
- `GET /api/events/{id}/calendar.ics` *(Public)* — Downloads RFC 5545 `.ics` invite for Google/Apple/Outlook Calendar.

### Registrations, Venue Check-In, FIFO Waitlist & Safety Flagging
- `POST /api/events/{id}/register` *(Auth)* — Registers student & generates unique `checkInCode` (`HU-XXXXXX`). Guards duplicate, deadline, capacity, and schedule clashes.
- `DELETE /api/events/{id}/register` *(Auth)* — Cancels registration & **automatically promotes #1 FIFO waitlisted student** into the freed seat with an in-app notification!
- `GET /api/events/{id}/registrations` *(Host or Admin)* — Attendee roster + `checkedInCount`.
- `POST /api/events/{id}/check-in` *(Host or Admin)* — Body: `{"checkInCode":"HU-XXXXXX"}`. Records verified venue attendance.
- `POST /api/events/{id}/waitlist` *(Auth)* — Join FIFO waitlist when an event is full.
- `DELETE /api/events/{id}/waitlist` *(Auth)* — Leave waitlist.
- `GET /api/events/{id}/waitlist` — Waitlist count & caller's 1-based position.
- `POST /api/events/{id}/favourite` / `DELETE /api/events/{id}/favourite` *(Auth)* — Save/remove bookmark.
- `POST /api/events/{id}/flag` *(Auth)* — Report suspicious post (`{"reason":"..."}`). Unverified posts auto-quarantine to `UNDER_REVIEW` at 3 distinct flags.

### All 7 AI Features (Routed via `AIHelper.ask(prompt)` + Logged to `ai_log.txt`)
- `POST /api/ai/parse-announcement` *(Auth)* — **WhatsApp / BM / Manglish Magic Parser**: body `{"rawText":"..."}` → returns ready-to-publish `parsedEvent` JSON!
- `POST /api/events/{id}/ai-summary` — Structured 5-bullet event summary.
- `POST /api/events/{id}/ai-safety` — **AI Scam & Safety Shield**: returns `riskLevel` (`SAFE`/`CAUTION`/`HIGH_RISK`) + explanation.
- `POST /api/ai/recommendations` *(Auth)* — Behaviour-aware recommendations grounded strictly in live `Event[]`.
- `POST /api/ai/classify-event` *(Auth)* — Suggests category, community intent, and completeness tip.
- `POST /api/ai/impact-report` *(Verified Organiser or Admin)* — Generates Community & SDG 11/4/10 Impact Report (including real check-in turnout % & waitlist demand) and saves `.txt` file to `backend/reports/`.
- `POST /api/admin/organiser-applications/{id}/ai-assess` *(Admin)* — Zero-PII verification credibility checklist (human Admin still decides).

### Optional Verified Organiser Certification & Admin Moderation
- `POST /api/organiser-applications` *(Auth)* — Apply for Verified Organiser certification.
- `GET /api/organiser-applications/me` *(Auth)* — View own applications.
- `GET /api/admin/organiser-applications` *(Admin)* — List applications (`?status=PENDING`).
- `POST /api/admin/organiser-applications/{id}/review` *(Admin)* — Body: `{"approve":true,"adminNotes":"..."}`.
- `GET /api/admin/events/{id}/flags` *(Admin)* — View community flags on an event.
- `POST /api/admin/events/{id}/resolve-flags` *(Admin)* — Body: `{"restorePublished":true,"adminNote":"..."}`.
- `GET /api/admin/users` *(Admin)* — List all users.
- `POST /api/admin/users/{id}/revoke-verification` *(Admin)* — Revoke Verified Organiser badge.
- `PATCH /api/admin/users/{id}/status` *(Admin)* — Suspend/reactivate account (`{"active":false}`).
- `GET /api/admin/stats` & `GET /api/admin/ai-logs` *(Admin)* — Platform stats & AI audit log.
