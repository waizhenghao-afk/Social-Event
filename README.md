# HappenU — Frontend (Stage 0 Foundation)

Apple-inspired university event-discovery platform for **Universiti Malaya (UM)**, built with **React, TypeScript, Vite, and Tailwind CSS**, architected for a **Java-only REST backend**.

## Quick Start

```bash
npm install
npm run dev
```

## Build Check

```bash
npm run build
```

## Connecting to the Java Backend

1. Ensure your Java HTTP server is running on `http://localhost:8080` (or update `VITE_API_BASE_URL` in `.env`).
2. Set `VITE_USE_MOCK_API=false` in `.env`.
3. Restart `npm run dev`.
