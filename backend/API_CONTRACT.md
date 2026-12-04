# HappenU Java Backend — Run Guide & Frontend API Contract

## 1. Quick Start (Compile & Run with Zero Dependencies)

Requires standard JDK (Java 11+). No Maven, Gradle, Spring Boot, or external JARs needed.

From the repository root (`FOP Hackathon/`):

```powershell
# 1. Compile all Java backend source files
New-Item -ItemType Directory -Force -Path backend\out | Out-Null
$sources = Get-ChildItem -Path backend\src -Recurse -Filter *.java | ForEach-Object { $_.FullName }
javac -encoding UTF-8 -d backend\out $sources

# 2. Start the HTTP REST API server (for HTML/CSS/JS or React frontend)
java -cp backend\out com.happenu.Main

# (Optional) Start on a custom port
java -cp backend\out com.happenu.Main --port=9090

# (Optional) Launch the interactive Scanner text menu
java -cp backend\out com.happenu.Main --console

# (Optional) Run the automated verification suite
java -cp backend\out com.happenu.test.BackendSelfTest
```

Base URL: **`http://localhost:8080/api`** (CORS enabled for all origins).

---

## 2. Setting Up Live AI (`backend/config.txt`)

To enable live AI replies using Malaysia's **ILMU API** (or any OpenAI-compatible provider), create **`backend/config.txt`** locally (gitignored — **never commit this file**):

```properties
API_URL=https://api.ilmu.ai/v1/chat/completions
API_KEY=<paste-your-ilmu-key-here>
MODEL=ilmu/nemo-super
TIMEOUT_MS=15000
```

- If `backend/config.txt` is missing or offline, `AIHelper.ask(prompt)` throws `AIServiceException`, and HappenU automatically falls back cleanly without crashing.
- Append `?strict=true` to any AI endpoint to demonstrate the raw `AIServiceException` (HTTP `503 AI_SERVICE_UNAVAILABLE`) during testing or your video demo.

---

## 3. Seeded Demo Accounts (First Launch)

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@happenu.um.edu.my` | `Admin123!` | Review organiser applications, AI assessments, moderate events, revoke badges, platform SDG report |
| **Verified Organiser** | `pekom@um.edu.my` | `Pekom123!` | Certified badge (`PEKOM`), priority feed boost (`+100`), `OFFICIAL` events up to 5,000 seats, AI impact report |
| **Verified Organiser** | `volunteer@um.edu.my` | `Volunteer123!` | Certified badge (`UM Community Care`), priority feed boost (`+100`), `OFFICIAL` events |
| **Normal Student** | `kasun@siswa.um.edu.my` | `Student123!` | Browse, register, favourite, AI recommendations, publish `COMMUNITY` events (up to 5 active / 100 seats), apply for verification |
| **Normal Student** | `aisyah@siswa.um.edu.my` | `Student123!` | Same as student + has a pre-seeded `PENDING` verification application (`A0001`) ready for Admin demo |

---

## 4. Response Format & Error Codes

Every endpoint returns one consistent JSON envelope:

- **Success:** `{"ok": true, "data": ...}`
- **Error:** `{"ok": false, "error": {"code": "EVENT_FULL", "message": "..."}}`

| HTTP Status | Error Code | Java Custom Exception |
|---|---|---|
| `400` | `INVALID_INPUT` | `InvalidInputException` |
| `400` | `REGISTRATION_CLOSED` | `RegistrationClosedException` |
| `401` | `AUTHENTICATION_FAILED` | `AuthenticationException` |
| `403` | `UNAUTHORIZED_ACTION` | `UnauthorizedActionException` |
| `404` | `ENTITY_NOT_FOUND` | `EntityNotFoundException` |
| `409` | `DUPLICATE_REGISTRATION` | `DuplicateRegistrationException` |
| `409` | `EVENT_FULL` | `EventFullException` |
| `409` | `SCHEDULE_CONFLICT` | `ScheduleConflictException` |
| `500` | `DATA_PERSISTENCE_ERROR` | `DataPersistenceException` |
| `503` | `AI_SERVICE_UNAVAILABLE` | `AIServiceException` |

For authenticated endpoints, pass header:
```http
Authorization: Bearer <token-from-login-or-register>
```

---

## 5. REST API Endpoints

### Health & Metadata
- `GET /api/health` — Server status, AI configuration status, and platform stats.
- `GET /api/meta` — Allowed `categories`, `communityIntents`, `eventTiers`, and `roles`.

### Authentication & Profile
- `POST /api/auth/register` — Register a new normal student account.
  ```json
  {"fullName":"Ali Ahmad","email":"ali@siswa.um.edu.my","password":"Password123","faculty":"FSKTM","interests":"Technology,Volunteering"}
  ```
- `POST /api/auth/login` — Log in and receive `{token, user}`.
  ```json
  {"email":"kasun@siswa.um.edu.my","password":"Student123!"}
  ```
- `POST /api/auth/logout` *(Auth)* — Invalidate current session token.
- `GET /api/users/me` *(Auth)* — Get current user profile, role badge, quotas, and application status.
- `PATCH /api/users/me` *(Auth)* — Update `fullName`, `faculty`, or `interests`.
- `GET /api/users/me/events` *(Auth)* — List events hosted by current user.
- `GET /api/users/me/registrations` *(Auth)* — List current user's registrations (with full `event` objects). Optional `?activeOnly=false`.
- `GET /api/users/me/favourites` *(Auth)* — List current user's favourited events (with full `event` objects).

### Event Discovery & Management (Open Community + Certified Official)
- `GET /api/events` *(Public or Auth)* — Discover published events.
  - Query params:
    - `q` (keyword across title/description/venue/host/org)
    - `category` (`Academic`, `Technology`, `Sports`, `Career`, `Cultural`, `Community`, `Volunteering`, `Other`)
    - `intent` (`GENERAL`, `RECRUITMENT`, `SEEKING_HELP`, `SHARING`, `STUDY_GROUP`, `VOLUNTEERING`, `SOCIAL`, `WORKSHOP`, `COMPETITION`)
    - `tier` (`OFFICIAL` or `COMMUNITY`)
    - `verifiedOnly=true`
    - `dateFrom=YYYY-MM-DD`, `dateTo=YYYY-MM-DD`
    - `sortBy=priority` *(default — verified official events boosted)* | `popular` | `recent` | `date`
- `POST /api/events` *(Auth — any logged-in student for `COMMUNITY`, Verified Organiser/Admin for `OFFICIAL`)*
  ```json
  {
    "title": "Looking for 2 UI Designers for UM Hackathon",
    "description": "Student team seeking Figma/CSS teammates.",
    "category": "Technology",
    "communityIntent": "RECRUITMENT",
    "eventTier": "COMMUNITY",
    "eventDate": "2026-12-18",
    "startTime": "19:00",
    "endTime": "21:00",
    "venue": "FSKTM Study Lounge",
    "targetAudience": "All UM students",
    "registrationDeadline": "2026-12-17",
    "registrationInfo": "Register on HappenU with your portfolio note.",
    "capacity": 4
  }
  ```
- `GET /api/events/{id}` *(Public or Auth)* — Event detail + increments view count + returns `isRegistered` & `isFavourited`.
- `PATCH /api/events/{id}` *(Host or Admin)* — Partial update of event fields or `status` (`PUBLISHED`/`CANCELLED`/`REMOVED`).
- `DELETE /api/events/{id}` *(Host or Admin)* — Delete event.

### Registrations & Favourites
- `POST /api/events/{id}/register` *(Auth)* — Body: `{"note":"Optional note"}`. Enforces deadline, duplicate, capacity, and schedule-clash checks.
- `DELETE /api/events/{id}/register` *(Auth)* — Cancel active registration and free seat.
- `GET /api/events/{id}/registrations` *(Host or Admin)* — View attendee roster.
- `POST /api/events/{id}/favourite` *(Auth)* — Bookmark event.
- `DELETE /api/events/{id}/favourite` *(Auth)* — Remove bookmark.

### AI Features (All routed through `AIHelper.ask(prompt)` + logged to `ai_log.txt`)
- `POST /api/events/{id}/ai-summary` *(Public or Auth)* — Structured event summary.
- `POST /api/ai/recommendations` *(Auth)* — Behaviour-aware personalised recommendations grounded in live `Event[]`. Optional body: `{"interests":"AI,Badminton"}`.
- `POST /api/ai/classify-event` *(Auth)* — Suggests category, community intent, and completeness tip. Body: `{"title":"...","description":"..."}`.
- `POST /api/ai/impact-report` *(Verified Organiser or Admin)* — Generates Community & SDG 11/4/10 Impact Report and saves `.txt` file under `backend/reports/`.

### Optional Verified Organiser Certification & Admin Dashboard
- `POST /api/organiser-applications` *(Auth — Normal Student)* — Apply for Certified Organiser badge.
  ```json
  {
    "organisationName": "UM Robotics Society",
    "roleInOrganisation": "President",
    "verificationCodeRef": "HEPA-UM-ROB-2026",
    "pastTrackRecord": "Hosted 3 campus workshops",
    "proofLink": "https://instagram.com/umrobotics",
    "statement": "Applying for Verified Organiser certification for flagship campus events."
  }
  ```
- `GET /api/organiser-applications/me` *(Auth)* — View your submitted verification applications.
- `GET /api/admin/organiser-applications` *(Admin)* — List applications (optional `?status=PENDING`).
- `POST /api/admin/organiser-applications/{id}/ai-assess` *(Admin)* — Run AI credibility & completeness checklist (zero PII, human still decides).
- `POST /api/admin/organiser-applications/{id}/review` *(Admin)* — Approve or reject: `{"approve": true, "adminNotes": "HEPA code verified."}`.
- `GET /api/admin/users` *(Admin)* — List all user accounts.
- `POST /api/admin/users/{id}/revoke-verification` *(Admin)* — Revoke Verified Organiser badge (returns user to `STUDENT`).
- `PATCH /api/admin/users/{id}/status` *(Admin)* — Suspend/reactivate account: `{"active": false}`.
- `GET /api/admin/stats` *(Admin)* — Platform & SDG overview stats.
- `GET /api/admin/ai-logs` *(Admin)* — Read `ai_log.txt` audit history.
