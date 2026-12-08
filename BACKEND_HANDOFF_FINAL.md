# HappenU — Final Frontend Audit & Java Backend Handover (`BACKEND_HANDOFF_FINAL.md`)

- **Project:** HappenU (Universiti Malaya Campus Event Discovery & Management Platform)
- **Frontend Stack:** React 18, TypeScript, Tailwind CSS, Vite 6, React Router, Lucide React
- **Backend Target:** Pure-Java REST API (`com.happenu.server.HttpApiServer` on `http://localhost:8080/api`)
- **Production Build Status:** `npm run build` passes cleanly (`0` TypeScript errors; `dist/assets/index-*.js` ~`726.38 kB` gzip `173.98 kB`).

---

## 1. Executive Summary & Architectural Readiness

- **Decoupled Service Layer:** All React pages interact exclusively with `src/services/*.ts` (`authService`, `eventService`, `registrationService`, `organiserService`, `adminService`, `walletService`) rather than reading mock storage directly.
- **API Toggle (`src/services/apiClient.ts`):** Controlled via `VITE_API_BASE_URL` (default `http://localhost:8080/api`) and `VITE_USE_MOCK_API`.
- **Key Integration Gaps to Resolve Before Switching `VITE_USE_MOCK_API=false`:**
  1. **Response Envelope Alignment:** `backend/backend/API_CONTRACT.md` returns `{"ok": true, "data": ...}` and `{"ok": false, "error": {"code": "...", "message": "..."}}`, whereas `frontend/src/types/api.ts` expects `{"success": boolean, "data": ...}`. Update `apiRequest<T>()` in `src/services/apiClient.ts` to unwrap the Java `{ ok, data, error }` envelope.
  2. **`eventService.ts` Live HTTP Branch:** `eventService.ts` currently reads only from merged local/mock storage; add `if (!USE_MOCK_API)` network calls to `GET /api/events` and `GET /api/events/{id}`.
  3. **Route Path Mapping:** Align minor path/method differences between `src/services/*.ts` and `HttpApiServer.java` (listed in Section 4).
  4. **Endorsement File Persistence:** Frontend file selection, validation (`.pdf`, `.jpg`, `.jpeg`, `.png`, max `10 MB`), and `URL.createObjectURL` preview are implemented in `EndorsementFileUpload.tsx`, but binary files currently live only in browser session memory (`sessionEndorsementFiles`) until the Java backend implements a `multipart/form-data` upload endpoint.

---

## 2. Frontend Module Audit Summary

| Module | Status | Key Findings & Rules Verified |
| :--- | :--- | :--- |
| **Role & Route Guards** (`App.tsx`, `AuthContext.tsx`, `Protected*Route.tsx`) | Complete (Frontend) | `GUEST`, `STUDENT`, `ORGANISER`, and `ADMIN` routes are guarded. Approved organisers retain all student routes (`/discover`, `/my-registrations`, `/favourites`, `/profile`). Server-side role checks remain mandatory in Java. |
| **Homepage 3D Globe & Unfolding Scroll** (`HomePage.tsx`) | Mock-Backed | Interactive 3D globe, markers, connector lines, scroll open/close, and Light/Dark themes work cleanly. Connect globe cards to live `GET /api/events` IDs once `eventService` is wired. |
| **UM Interactive Campus Map** (`HandscrollUmCampusMap.tsx`, `umCampusMapData.ts`) | Complete (Key-Free OSM) | Uses key-free OpenStreetMap tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, zoom `15–18`) with `© OpenStreetMap contributors` attribution. Synchronized Web Mercator plane keeps markers and SVG connector lines locked to WGS84 coordinates during pan/zoom. Clusters by Haversine distance (`360m / 165m / 70m / 0m`), builds category filters dynamically from distinct `event.category` values, and preserves `center`, `zoom`, and `selectedCategories` across scroll close/reopen. |
| **Discover & Event Details** (`DiscoverPage.tsx`, `EventDetailsPage.tsx`) | Mock-Backed | Search, category/date/venue filters, sorting, session scroll restoration, registration/cancellation, capacity guards, and curated "At a Glance" summary work in mock mode. |
| **Student Registrations & Pass Wallet** (`MyRegistrationsPage.tsx`, `walletService.ts`) | Mock-Backed | Enforces capacity and duplicate/deadline rules. `walletService` separates `ATTENDED` from `CONFIRMED` past events (`completedUnverifiedCount`) so merit tiers only count verified check-ins. |
| **Organiser Application & Endorsement Upload** (`BecomeOrganiserPage.tsx`, `EndorsementFileUpload.tsx`) | Frontend Complete / Upload Pending Backend | Real `<input type="file">` supports `.pdf`, `.jpg`, `.jpeg`, `.png` up to `10 MB`, previews images/PDFs via `URL.createObjectURL` (revoked on unmount/change), and keeps upload optional. Requires Java `multipart/form-data` endpoint for permanent disk storage. |
| **Organiser Portal & Check-In** (`pages/organiser/*`, `organiserService.ts`) | Mock-Backed | Dashboard stats, `DRAFT`/`PUBLISHED` creation, edit capacity floor (`capacity >= registeredCount`), cancellation, masked participant emails, and cross-organiser ownership checks work in mock mode. |
| **Admin Console** (`pages/admin/*`, `adminService.ts`) | Mock-Backed | Manual approval/rejection (required rejection reason $\ge 10$ chars, no AI auto-approval), user suspension/reactivation, self-suspension & `ADMIN` promotion guards, event visibility/cancellation moderation, activity logs, and document preview/download links work in mock mode. |

---

## 3. Prioritised Java Backend Integration Checklist

### Priority 1 — Essential
1. **CORS Headers (`HttpApiServer.java`):** Allow `http://localhost:5173` and `http://localhost:4173` with `Authorization` and `Content-Type` headers and `OPTIONS` preflight support.
2. **Authentication & Session (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/users/me`, `PATCH /api/users/me`):** Return `id`, `fullName`/`name`, `email`, `matricNumber`, `faculty`, `role`, `organiserStatus`, `active`, and `interests`.
3. **Public Events (`GET /api/events`, `GET /api/events/{id}`):** Return `PUBLISHED` and `FULL` events (excluding `DRAFT` and `hiddenFromDiscover == true`).
4. **Student Registration & Cancellation (`POST /api/events/{id}/register`, `DELETE /api/events/{id}/register`, `GET /api/users/me/registrations`):** Enforce capacity, duplicate check, deadline check, and seat count updates.

### Priority 2 — Important
5. **Organiser Applications (`POST /api/organiser-applications`, `GET /api/organiser-applications/me`):** Store application in `PENDING` state, block duplicate pending applications per student, and require human admin review.
6. **Endorsement Document Multipart Upload & Admin Access (`POST /api/organiser-applications/upload`, `GET /api/admin/organiser-applications/{id}/document`):** Validate file extension/MIME (`.pdf`, `.jpg`, `.jpeg`, `.png`) and size ($\le 10\text{ MB}$) on the server, persist file to `backend/uploads/`, return `supportingDocumentUrl`, and restrict download/preview to `ADMIN` and the submitting student.
7. **Admin Review (`GET /api/admin/organiser-applications`, `POST /api/admin/organiser-applications/{id}/review`):** Approve (promoting user to `VerifiedOrganiserUser` while preserving student features) or reject with required `rejectionReason` ($\ge 10$ chars).
8. **Organiser Event Management & Check-In (`GET /api/users/me/events`, `POST /api/events`, `PATCH /api/events/{id}`, `POST /api/events/{id}/cancel`, `GET /api/events/{id}/registrations`, `POST /api/events/{id}/check-in`):** Enforce organiser ownership, minimum capacity floor (`capacity >= registeredCount`), and `ATTENDED` check-in verification for merit eligibility.
9. **Admin User & Event Moderation (`GET /api/admin/users`, `PATCH /api/admin/users/{id}/status`, `PATCH /api/admin/events/{id}/visibility`, `GET /api/admin/stats`):** Support user suspension, event hiding/cancellation without deleting registrations, and audit activity logs.

### Priority 3 — Advanced
10. **UM Campus Coordinates (`Event.java` & `data/events.txt`):** Add `latitude`, `longitude`, and `coordinateSource` (`EVENT_EXPLICIT`, `VERIFIED_CAMPUS_LANDMARK`, `DEMO_CAMPUS_APPROXIMATE`) with verified UM Pantai Valley coordinates.
11. **Server Favourites & Calendar (`POST/DELETE /api/events/{id}/favourite`, `GET /api/users/me/favourites`, `GET /api/events/{id}/calendar.ics`):** Persist bookmarks server-side and connect `.ics` calendar export.

---

## 4. API Endpoint Alignment Matrix

| Feature | Frontend Service Call (`src/services/*.ts`) | Existing Java Contract (`API_CONTRACT.md`) | Integration Action |
| :--- | :--- | :--- | :--- |
| Login / Register | `POST /auth/login`, `POST /auth/register` | `POST /api/auth/login`, `POST /api/auth/register` | Unwrap `{ ok, data }` in `apiClient.ts`. |
| Current User / Profile | `GET /auth/me`, `PATCH /auth/profile` | `GET /api/users/me`, `PATCH /api/users/me` | Update `authService.ts` paths to `/users/me`. |
| Public Events | Mock-only in `eventService.ts` | `GET /api/events`, `GET /api/events/{id}` | Add `!USE_MOCK_API` fetch calls in `eventService.ts`. |
| Register / Cancel | `POST /events/{id}/register`, `POST /registrations/{id}/cancel` | `POST /api/events/{id}/register`, `DELETE /api/events/{id}/register` | Align cancellation route to `DELETE /events/{eventId}/register`. |
| My Registrations | `GET /registrations/me` | `GET /api/users/me/registrations` | Update `registrationService.ts` path to `/users/me/registrations`. |
| Apply Organiser | `POST /organiser/apply`, `GET /organiser/application/me` | `POST /api/organiser-applications`, `GET /api/organiser-applications/me` | Update `organiserService.ts` paths to `/organiser-applications`. |
| Upload Endorsement | `organiserService.prepareEndorsementDocument` (session-only) | **Not yet implemented** | Add `POST /api/organiser-applications/upload` (`multipart/form-data`). |
| Admin App Review | `POST /admin/organiser-applications/{id}/approve` & `/reject` | `POST /api/admin/organiser-applications/{id}/review` | Align payload `{ approve, rejectionReason }`. |
| Admin Event Hide | `PATCH /admin/events/{id}/visibility` | **Proposed** | Add `hiddenFromDiscover` flag & endpoint in `HttpApiServer.java`. |

---

## 5. Java Backend Data Model Requirements (WIX1002 Pure-Java Compliant)

Compatible with `backend/backend/CONSTRAINTS.md` (pure JDK, plain arrays + `int` counters, no `java.util.*` object collections, `.txt` persistence):

- **`User` Hierarchy (`abstract class User` $\rightarrow$ `StudentUser`, `VerifiedOrganiserUser`, `AdminUser`):**
  `id`, `fullName`, `email`, `passwordHash`, `matricNumber`, `faculty`, `role` (`STUDENT`/`ORGANISER`/`ADMIN`), `organiserStatus` (`NONE`/`PENDING`/`APPROVED`/`REJECTED`), `active`, `interests[]`.
- **`Event` (`Event[]` + `int eventCount`):**
  `id`, `title`, `description`, `shortDescription`, `category`, `imageUrl`, `startDateTime`, `endDateTime`, `venue`, `venueLocationDetail`, `double latitude`, `double longitude`, `String coordinateSource`, `organiserId`, `organiserName`, `capacity`, `registeredCount`, `status` (`DRAFT`/`PUBLISHED`/`FULL`/`CANCELLED`/`COMPLETED`), `meritProvided`, `hiddenFromDiscover`, `popularityScore`.
- **`OrganiserApplication` (`OrganiserApplication[]` + `int applicationCount`):**
  `id`, `userId`, `applicantName`, `applicantEmail`, `matricNumber`, `faculty`, `organisationName`, `organisationType`, `position`, `purpose`, `supportingInfo`, `contactInfo`, `status` (`PENDING`/`APPROVED`/`REJECTED`), `submittedAt`, `reviewedAt`, `reviewedBy`, `rejectionReason`, `supportingDocumentName`, `supportingDocumentUrl`, `long supportingDocumentSize`, `String supportingDocumentType`.
- **`Registration` (`Registration[]` + `int registrationCount`):**
  `id`, `eventId`, `userId`, `userName`, `userEmail`, `matricNumber`, `userFaculty`, `status` (`CONFIRMED`/`ATTENDED`/`CANCELLED`/`WAITLISTED`), `checkInCode`, `registeredAt`, `checkedInAt`, `cancelledAt`.
