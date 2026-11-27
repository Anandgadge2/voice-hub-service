# UI/UX Design System: Voice Hub Monitoring Dashboard

## 1. Visual Identity
- **Aesthetic:** Clean, high-density **Operations & Telemetry Dashboard** (inspired by Vercel / Linear / Stripe).
- **Theme:** Light mode default with crisp slate borders (`border-slate-200`), subtle off-white canvas (`bg-slate-50`), and pure white cards (`bg-white`).
- **Typography:** `Inter` for UI text, `JetBrains Mono` (or `font-mono`) for phone numbers, Plivo UUIDs, API keys, and JSON payloads.

## 2. Color Semantics
- **Primary Brand:** Indigo (`indigo-600` buttons, active nav indicators).
- **Status Badges:**
  - `COMPLETED` / Webhook `200 OK`: Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
  - `ANSWERED` / `QUEUED`: Blue (`bg-blue-50 text-blue-700 border-blue-200`)
  - `NO_ANSWER`: Amber (`bg-amber-50 text-amber-700 border-amber-200`)
  - `FAILED` / Webhook Error: Rose (`bg-rose-50 text-rose-700 border-rose-200`)
- **Digit Pill:** Distinct Indigo pill (`Pressed 1`) next to answered calls.

## 3. Page-by-Page Layout
1. **Persistent Left Sidebar (240px desktop, collapsible mobile drawer):**
   - Brand header: **Voice Hub** + small live status dot (`Plivo Connected`).
   - Nav links: `Overview`, `Call Logs`, `Portals & Keys`, `Test Caller`.
2. **Overview (`/`):**
   - Top row: 4 equal KPI cards (**Total Calls**, **Answer Rate %**, **Keypad Action %**, **Est. Cost ₹**).
   - Middle row: **Portal Usage Breakdown** (Grievance vs. JSG SMILE call counts & cost).
   - Bottom row: **Recent 10 Calls** compact table with quick click-to-inspect.
3. **Call Logs (`/calls`):**
   - Top filter bar: Search input (`phone` or `reference_id`), Portal dropdown, Status dropdown, Refresh button.
   - Data table: Time, Portal, Reference ID, Phone, Status, Digit, Duration, Cost (₹), Webhook Status.
   - **Slide-over Detail Drawer (right side, 480px):** Displays full spoken `<Speak>` script, Plivo Request/Call UUIDs, timeline, and the `WebhookDelivery` JSON payload + HTTP status + **"Retry Callback"** button.
4. **Portals & API Keys (`/portals`):**
   - Table of registered portals with masked `x-api-key`, 1-click Copy button, Active toggle, and "Add Portal" modal.
5. **Live Test Caller (`/test`):**
   - 2-column layout: Left = form (Portal selector, Phone input, Language selector, Dynamic Message textarea, Callback URL). Right = **1-Click Presets** (*"Grievance: Prabhu Das"* and *"JSG SMILE: Vedanta 100 Bulbs"*) + live JSON request preview.
