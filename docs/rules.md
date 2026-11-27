# Engineering Rules & Guardrails (Strict Enforcement)

## 1. Plivo & Telephony Rules
- **NEVER** await downstream portal `axios` callbacks before returning XML to Plivo in `/webhooks/plivo/dtmf`. Always return XML immediately so Plivo never times out or drops the call.
- **ALWAYS** set `Content-Type: text/xml` on all Plivo XML responses.
- **ALWAYS** validate Plivo webhooks using `plivo.validateV3Signature()` in production (`NODE_ENV === 'production'`), reading `x-plivo-signature-v3` and `x-plivo-signature-v3-nonce`. Allow bypass only when `SKIP_PLIVO_SIGNATURE=true` in local `ngrok` dev.
- **ALWAYS** sanitize dynamic `<Speak>` text (strip `<`, `>`, `&` or rely strictly on `plivo.Response().addSpeak()` XML escaping) to prevent malformed XML.
- **NEVER** store active call state in memory (`Map`, global arrays). Cloud Run is stateless; always read/write from NeonDB.

## 2. Database & NeonDB Rules
- **ALWAYS** configure Prisma with two URLs: `DATABASE_URL` (NeonDB `-pooler` URL for runtime) and `DIRECT_URL` (unpooled NeonDB URL for `prisma migrate`).
- **ALWAYS** type `referenceId` as `String` (`VARCHAR`) so it seamlessly stores MongoDB 24-char ObjectIds and PostgreSQL integer/UUID keys.
- **ALWAYS** support optional `idempotency_key` on `POST /api/v1/calls` to prevent duplicate calls if a portal retries a request.

## 3. HTTP & Integration Rules
- **ALWAYS** use `axios` for all outbound HTTP requests (portal callbacks and frontend API client) with explicit `timeout: 5000`.
- **NEVER** expose `PLIVO_AUTH_TOKEN`, `DATABASE_URL`, or `ADMIN_API_KEY` to the Next.js client bundle (`NEXT_PUBLIC_` must only hold `NEXT_PUBLIC_API_BASE_URL`).

## 4. Storage Abstraction Rules
- **NEVER** import `cloudinary` or `@google-cloud/storage` directly inside Express routes.
- **ALWAYS** call `storageService.uploadAudio(buffer, fileName)` via the factory in `src/services/storage/index.ts`, controlled by `STORAGE_PROVIDER=cloudinary|gcp`.

## 5. Code Quality Rules
- Strict TypeScript (`strict: true`, no `any`).
- Validate every incoming request body and query param with `zod`.
- Keep all files modular, under 250 lines where possible, with zero placeholder comments (`// TODO: implement`).
