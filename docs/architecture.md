# System Architecture: Voice Hub

## 1. High-Level Topology
```text
[WhatsApp Grievance (MongoDB)] ──┐
[JSG SMILE Portal (Postgres)]  ──┼──► POST /api/v1/calls (axios + x-api-key)
[Future Portals (Any DB)]      ──┘            │
                                              ▼
                                ┌───────────────────────────┐
                                │   Voice Hub Backend       │
                                │   (Node.js + Express + TS)│◄──► NeonDB (PostgreSQL)
                                │   Hosted on GCP Cloud Run │◄──► Storage Adapter
                                └─────────────┬─────────────┘     (Cloudinary / GCP Bucket)
                                              │
                         ┌────────────────────┴────────────────────┐
                         ▼                                         ▼
              Plivo Voice API                           Async Callback Service
         (Outbound Call + XML IVR)                   (axios POST to callback_url)
                         │                                         │
                         ▼                                         ▼
            Citizen / Seller Phone                    Source Portal triggers
            (Listens & Presses 1)                     WhatsApp / Email Action
```

## 2. Database Schema (`backend/prisma/schema.prisma`)
- **Portal:** `id` (UUID), `name` (String, unique), `apiKey` (String, unique), `defaultCallbackUrl` (String?), `isActive` (Boolean, default true), `createdAt`.
- **CallLog:** `id` (UUID), `portalId` (FK), `referenceId` (String — accepts MongoDB ObjectId or Postgres ID), `idempotencyKey` (String?, unique), `phone` (String), `message` (Text), `language` (String, default `"en-IN"`), `callbackUrl` (String), `plivoRequestUuid` (String?), `plivoCallUuid` (String?), `digitPressed` (String?), `durationSec` (Int, default 0), `estimatedCostInr` (Float, default 0), `status` (Enum: `QUEUED`, `ANSWERED`, `COMPLETED`, `NO_ANSWER`, `FAILED`), `hangupCause` (String?), `recordingUrl` (String?), `createdAt`, `updatedAt`.
- **WebhookDelivery:** `id` (UUID), `callLogId` (FK), `targetUrl` (String), `payload` (Json), `httpStatus` (Int?), `responseBody` (Text?), `success` (Boolean), `attempts` (Int, default 1), `createdAt`.

## 3. Plivo Call Lifecycle & XML Contract
1. **Initiate:** `client.calls.create(from, to, answerUrl, { answerMethod: 'POST', hangupUrl, hangupMethod: 'POST', ringTimeout: 30, timeLimit: 120 })`.
2. **Answer (`POST /webhooks/plivo/answer?callId=<uuid>`):**
   - Look up `CallLog` in NeonDB -> update `status = ANSWERED`, `plivoCallUuid = req.body.CallUUID`.
   - Return `Content-Type: text/xml`:
     ```xml
     <Response>
       <GetInput action="{BASE_URL}/webhooks/plivo/dtmf?callId={uuid}" digitEndTimeout="6" executionTimeout="15" inputType="dtmf" method="POST" numDigits="1" redirect="true">
         <Speak language="en-IN">{sanitized_message}</Speak>
       </GetInput>
       <Speak language="en-IN">No input received. Goodbye.</Speak>
     </Response>
     ```
3. **DTMF (`POST /webhooks/plivo/dtmf?callId=<uuid>`):**
   - Read `req.body.Digits`. Update `CallLog.digitPressed`.
   - Immediately return XML: `<Response><Speak language="en-IN">Thank you. Your response has been recorded.</Speak></Response>`.
   - Trigger `callbackService.dispatch(callLog)` asynchronously (`setImmediate` / non-awaited promise with `try/catch`) using `axios.post(callbackUrl, payload, { timeout: 5000 })`.
4. **Hangup (`POST /webhooks/plivo/hangup?callId=<uuid>`):**
   - Read `Duration` / `BillDuration`, `CallStatus`, `HangupCause`.
   - Update `status`, `durationSec`, and `estimatedCostInr = Math.ceil(durationSec / 60) * 0.38`.
