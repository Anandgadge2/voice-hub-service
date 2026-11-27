# Implementation Phases & Verification Checklist

## Phase 1: Backend Core & NeonDB Setup
- [x] Initialize `/backend` (Node 22, TypeScript, Express, Prisma, Plivo SDK, Axios, Zod, Helmet, CORS).
- [x] Write `prisma/schema.prisma` (`Portal`, `CallLog`, `WebhookDelivery`) with NeonDB `DATABASE_URL` + `DIRECT_URL`.
- [ ] Run `npx prisma migrate dev --name init` against live NeonDB and run `prisma/seed.ts` to seed `grievance` and `jsgsmile` portals with API keys.
- [x] Implement `src/services/storage/` with `CloudinaryAdapter` (dev) and `GcpStorageAdapter` (prod).
- **Gate:** `GET /health` returns `{ status: "ok", db: "connected" }`.

## Phase 2: Plivo Calling Engine & Webhooks
- [x] Implement `portalAuth.ts`, `adminAuth.ts`, and `plivoVerify.ts` middleware.
- [x] Implement `POST /api/v1/calls` with Zod validation, idempotency check, NeonDB insert, and `plivo.calls.create()`.
- [x] Implement `POST /webhooks/plivo/answer`, `/dtmf`, and `/hangup`.
- [x] Implement `callback.service.ts` with non-blocking `axios` dispatch and `WebhookDelivery` logging.
- **Gate:** Test live call via `ngrok` -> phone rings -> speaks dynamic message -> pressing `1` logs `digitPressed = "1"` in NeonDB and hits a mock webhook endpoint.

## Phase 3: Admin API & Monitoring Endpoints
- [x] Implement `GET /api/admin/stats` (calls, answer rate, DTMF rate, total minutes, INR cost, portal breakdown).
- [x] Implement `GET /api/admin/calls` (pagination, search by phone/referenceId, filters by portal/status/digit).
- [x] Implement `POST /api/admin/calls/:id/retry-webhook`.
- [x] Implement `GET/POST/PATCH /api/admin/portals` and `POST /api/admin/test-call`.
- **Gate:** All admin endpoints verified with Postman/cURL.

## Phase 4: Next.js Monitoring Dashboard (`/frontend`)
- [x] Scaffold Next.js App Router + Tailwind CSS + Lucide Icons + Axios client.
- [x] Build Sidebar Layout + 4 pages: Overview (`/`), Call Logs & Drawer (`/calls`), Portals (`/portals`), Live Test Caller (`/test`).
- **Gate:** Trigger a live call from `/test`, watch it appear in `/calls`, open the drawer, and inspect the webhook delivery payload.

## Phase 5: Cloud Run Deployment & Portal Integration
- [x] Finalize multi-stage `backend/Dockerfile` (`node:22-alpine`, `prisma generate`, compiled `dist/`).
- [ ] Deploy to GCP Cloud Run (`asia-south1`) with `--allow-unauthenticated` (auth handled at app layer).
- [ ] Drop the `axios` trigger snippet and `/api/voice-callback` route into **WhatsApp Grievance** and **JSG SMILE** portals.
- **Gate:** End-to-end call triggered from JSG SMILE staging -> pressing `1` sends email link.
