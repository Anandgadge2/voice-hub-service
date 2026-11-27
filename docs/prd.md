# Product Requirements Document (PRD): Voice Hub

## 1. Product Vision
**Voice Hub** is a centralized, multi-tenant **Outbound AI/Dynamic Voice Calling Microservice & Monitoring Dashboard**. It enables independent civic and enterprise portals—starting with the **WhatsApp Grievance Portal (MongoDB)** and **JSG SMILE Procurement Portal (PostgreSQL)**, plus future portals—to trigger automated Indian phone calls with dynamic Text-to-Speech (TTS) and capture keypad (`DTMF`) responses via a single HTTP API.

## 2. Core Objectives
- **Cost Efficiency:** Operate at **~₹0.38/min + ₹200/month** (Plivo Option A: Dynamic `<Speak>` + `<GetInput>`) with **₹0/month** hosting on Google Cloud Run Free Tier and NeonDB Free Tier at ~200 calls/month.
- **Database-Agnostic Multi-Tenancy:** Communicate with client portals strictly over REST/JSON (`axios`). Portals using MongoDB, PostgreSQL, MySQL, or Firebase integrate identically without shared database coupling.
- **Zero-Timeout Reliability:** Plivo webhooks must respond in under 1 second. Downstream portal callbacks must run asynchronously with logging and manual retry support.
- **Future-Proof Storage & TTS:** Abstract file storage (`Cloudinary` in dev -> `GCP Cloud Storage` in prod) and TTS (`Plivo <Speak>` now -> optional `Sarvam Bulbul TTS` later) behind clean service interfaces.

## 3. Target Use Cases
1. **WhatsApp Grievance Portal:**
   - *Trigger:* Citizen (e.g., Prabhu Das) submits a new grievance.
   - *Call:* Voice Hub calls the assigned Officer and speaks: *"New grievance received from Prabhu Das regarding Water Supply. Press 1 to acknowledge and receive details on WhatsApp."*
   - *Action:* Officer presses `1` -> Voice Hub sends webhook to Grievance Portal -> Portal dispatches WhatsApp Cloud API message.
2. **JSG SMILE Procurement Portal:**
   - *Trigger:* New procurement is floated (e.g., Vedanta Company, 100 light bulbs).
   - *Call:* Voice Hub calls registered sellers and speaks: *"New procurement is published by Vedanta company for 100 light bulbs. To get more details and the link via email, press 1."*
   - *Action:* Seller presses `1` -> Voice Hub sends webhook to JSG SMILE -> Portal sends procurement link via Email/WhatsApp.

## 4. Functional Requirements
### Backend API
- **FR-01:** Multi-portal authentication via unique `x-api-key` headers stored in PostgreSQL (`Portal` table).
- **FR-02:** `POST /api/v1/calls` accepts `phone` (E.164), `message`, `language` (`en-IN`, `hi-IN`), `reference_id`, `callback_url`, and optional `idempotency_key`.
- **FR-03:** Plivo webhook handlers for `/answer`, `/dtmf`, and `/hangup` with Plivo V3 Signature verification.
- **FR-04:** Automatic cost estimation (`Math.ceil(durationSec / 60) * 0.38`) and call lifecycle tracking (`QUEUED` -> `ANSWERED` -> `COMPLETED` / `NO_ANSWER` / `FAILED`).
- **FR-05:** Non-blocking `axios` callback dispatcher to client portals with 5-second timeout, response logging, and manual retry endpoint.

### Monitoring Dashboard UI
- **FR-06:** Real-time KPI Overview (Total Calls, Answer Rate %, Keypad Action Rate %, Est. Monthly Cost in ₹).
- **FR-07:** Filterable Call Logs table with Slide-over Drawer showing spoken script, Plivo UUID, duration, and Webhook Delivery status + **Retry Callback** button.
- **FR-08:** Portal & API Key Management (Create portal, toggle active/inactive, copy/rotate `x-api-key`).
- **FR-09:** Live Test Caller with 1-click presets for Grievance and JSG SMILE scenarios.

## 5. Non-Functional Requirements
- **NFR-01 (Statelessness):** Zero in-memory state (`Map`/globals) for active calls; all state persisted in NeonDB so Cloud Run autoscaling/cold starts never drop call context.
- **NFR-02 (Security):** All Plivo webhooks verified via `x-plivo-signature-v3`; admin routes protected via `x-admin-key`; strict Zod input validation.
- **NFR-03 (Latency):** `/webhooks/plivo/answer` and `/webhooks/plivo/dtmf` must return XML in `< 800ms`.
