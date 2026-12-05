/**
 * HappenU Frontend-to-Java Backend Connector (Zero Dependencies)
 * Works in plain HTML/CSS/JS (<script src="happenu-api.js">) AND React/Vite.
 *
 * Every function calls your running Java HttpApiServer (default http://localhost:8080/api),
 * automatically attaches the Bearer token, and throws clean Error objects with `.code` and `.status`.
 */
(function (globalScope) {
  const DEFAULT_BASE =
    (typeof window !== "undefined" && window.HAPPENU_API_BASE) ||
    "http://localhost:8080/api";

  let apiBase = DEFAULT_BASE.replace(/\/+$/, "");
  let authToken =
    typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem("happenu_token") || ""
      : "";

  function setApiBase(url) {
    apiBase = String(url || DEFAULT_BASE).replace(/\/+$/, "");
  }

  function setToken(token) {
    authToken = token || "";
    if (typeof sessionStorage !== "undefined") {
      if (authToken) sessionStorage.setItem("happenu_token", authToken);
      else sessionStorage.removeItem("happenu_token");
    }
  }

  function getToken() {
    return authToken;
  }

  async function request(method, path, body, queryParams) {
    let url = apiBase + path;
    if (queryParams) {
      const qs = new URLSearchParams();
      Object.keys(queryParams).forEach((k) => {
        const v = queryParams[k];
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
      });
      const built = qs.toString();
      if (built) url += "?" + built;
    }

    const headers = {};
    if (authToken) headers["Authorization"] = "Bearer " + authToken;
    if (body !== undefined && body !== null) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
    });

    const payload = await res.json().catch(() => ({
      ok: false,
      error: { code: "BAD_RESPONSE", message: "Non-JSON response from Java backend." },
    }));

    if (!res.ok || !payload.ok) {
      const err = new Error(
        (payload.error && payload.error.message) || "Request failed (" + res.status + ")"
      );
      err.code = (payload.error && payload.error.code) || "HTTP_" + res.status;
      err.status = res.status;
      throw err;
    }
    return payload.data;
  }

  const HappenU = {
    setApiBase,
    setToken,
    getToken,

    // Health & metadata
    health: () => request("GET", "/health"),
    getMeta: () => request("GET", "/meta"),

    // Auth & profile
    async registerStudent({ fullName, email, password, faculty, interests }) {
      const data = await request("POST", "/auth/register", {
        fullName, email, password, faculty, interests,
      });
      setToken(data.token);
      return data;
    },
    async login(email, password) {
      const data = await request("POST", "/auth/login", { email, password });
      setToken(data.token);
      return data;
    },
    async logout() {
      try {
        await request("POST", "/auth/logout");
      } finally {
        setToken("");
      }
    },
    getMe: () => request("GET", "/users/me"),
    updateProfile: (fields) => request("PATCH", "/users/me", fields),
    getMyEvents: () => request("GET", "/users/me/events"),
    getMyRegistrations: (activeOnly = true) =>
      request("GET", "/users/me/registrations", null, { activeOnly }),
    getMyFavourites: () => request("GET", "/users/me/favourites"),
    getMyWaitlist: () => request("GET", "/users/me/waitlist"),
    getMyNotifications: () => request("GET", "/users/me/notifications"),
    markNotificationRead: (id) => request("POST", "/users/me/notifications/" + id + "/read"),
    getHostReputation: (userId) => request("GET", "/users/" + userId + "/reputation"),

    // Events (Open Community + Certified Official)
    getEvents: (filters) => request("GET", "/events", null, filters),
    getEvent: (eventId) => request("GET", "/events/" + eventId),
    createEvent: (eventData) => request("POST", "/events", eventData),
    updateEvent: (eventId, partial) => request("PATCH", "/events/" + eventId, partial),
    deleteEvent: (eventId) => request("DELETE", "/events/" + eventId),
    getCalendarDownloadUrl: (eventId) => apiBase + "/events/" + eventId + "/calendar.ics",

    // Registration, Check-In Pass Codes, FIFO Waitlist & Favourites
    registerForEvent: (eventId, note = "") =>
      request("POST", "/events/" + eventId + "/register", { note }),
    cancelRegistration: (eventId) => request("DELETE", "/events/" + eventId + "/register"),
    getEventRoster: (eventId) => request("GET", "/events/" + eventId + "/registrations"),
    checkInAttendee: (eventId, checkInCode) =>
      request("POST", "/events/" + eventId + "/check-in", { checkInCode }),
    joinWaitlist: (eventId, note = "") =>
      request("POST", "/events/" + eventId + "/waitlist", { note }),
    leaveWaitlist: (eventId) => request("DELETE", "/events/" + eventId + "/waitlist"),
    getWaitlistStatus: (eventId) => request("GET", "/events/" + eventId + "/waitlist"),
    addFavourite: (eventId) => request("POST", "/events/" + eventId + "/favourite"),
    removeFavourite: (eventId) => request("DELETE", "/events/" + eventId + "/favourite"),

    // Community Safety Flagging
    flagEvent: (eventId, reason) =>
      request("POST", "/events/" + eventId + "/flag", { reason }),

    // All 7 AI Features (routed through Java AIHelper.ask)
    summariseEvent: (eventId, strict = false) =>
      request("POST", "/events/" + eventId + "/ai-summary", {}, strict ? { strict: true } : null),
    scanEventSafety: (eventId, strict = false) =>
      request("POST", "/events/" + eventId + "/ai-safety", {}, strict ? { strict: true } : null),
    getRecommendations: (interests = "", strict = false) =>
      request("POST", "/ai/recommendations", { interests }, strict ? { strict: true } : null),
    classifyEventDraft: (title, description, strict = false) =>
      request("POST", "/ai/classify-event", { title, description }, strict ? { strict: true } : null),
    parseAnnouncement: (rawText, strict = false) =>
      request("POST", "/ai/parse-announcement", { rawText }, strict ? { strict: true } : null),
    generateImpactReport: (strict = false) =>
      request("POST", "/ai/impact-report", {}, strict ? { strict: true } : null),

    // Optional Verified Organiser Certification & Admin
    applyForVerification: (applicationData) =>
      request("POST", "/organiser-applications", applicationData),
    getMyApplications: () => request("GET", "/organiser-applications/me"),
    adminGetApplications: (status = "") =>
      request("GET", "/admin/organiser-applications", null, status ? { status } : null),
    adminAiAssessApplication: (appId, strict = false) =>
      request("POST", "/admin/organiser-applications/" + appId + "/ai-assess", {}, strict ? { strict: true } : null),
    adminReviewApplication: (appId, approve, adminNotes = "") =>
      request("POST", "/admin/organiser-applications/" + appId + "/review", { approve, adminNotes }),
    adminGetUsers: () => request("GET", "/admin/users"),
    adminRevokeVerification: (userId) =>
      request("POST", "/admin/users/" + userId + "/revoke-verification"),
    adminSetUserActive: (userId, active) =>
      request("PATCH", "/admin/users/" + userId + "/status", { active }),
    adminResolveFlags: (eventId, restorePublished, adminNote = "") =>
      request("POST", "/admin/events/" + eventId + "/resolve-flags", { restorePublished, adminNote }),
    adminGetStats: () => request("GET", "/admin/stats"),
    adminGetAiLogs: () => request("GET", "/admin/ai-logs"),
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = HappenU;
  }
  globalScope.HappenU = HappenU;
})(typeof window !== "undefined" ? window : globalThis);
