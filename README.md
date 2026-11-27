# Voice Hub

Centralized, multi-tenant **Outbound Voice Calling Microservice & Monitoring Dashboard** built with Node.js 22, TypeScript, Express, Prisma (NeonDB), Plivo Voice API, and Next.js App Router.

## Repository Structure

```text
voice-hub-service/
├── docs/          # prd.md, architecture.md, rules.md, phases.md, design.md, memory.md
├── backend/       # Express + TypeScript + Prisma + Plivo + Storage Adapters + Dockerfile
└── frontend/      # Next.js App Router + Tailwind CSS + Axios Monitoring Dashboard
```

## Quick Start

### 1. Backend (`/backend`)

```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL (pooled), DIRECT_URL (unpooled), PLIVO_*, ADMIN_API_KEY
npm install
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

### 2. Frontend (`/frontend`)

```bash
cd frontend
cp .env.example .env.local
# Ensure ADMIN_API_KEY matches backend/.env (kept server-side only)
npm install
npm run dev
```

Open `http://localhost:3000` to view the dashboard (`Overview`, `Call Logs`, `Portals & Keys`, `Test Caller`).

## Verification

- Backend: `cd backend && npm run typecheck && npm run build && npm test`
- Frontend: `cd frontend && npm run typecheck && npm run build`
