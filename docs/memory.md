# Project Memory & Context: Voice Hub

## Core Decisions (Locked)
- **Project Name:** `voice-hub` (standalone monorepo, separate from Grievance and JSG SMILE).
- **Telephony Provider:** **Plivo** (Option A: Dynamic `<Speak>` + `<GetInput>` DTMF) — India region, Landline series number (~₹200/mo + ₹0.38/min, ₹0 basic TTS).
- **Database:** **PostgreSQL on NeonDB** (pooled + direct URLs via Prisma).
- **HTTP Client:** **Axios** everywhere (portal triggers, async callbacks, frontend dashboard).
- **Storage Strategy:** **Cloudinary** during development, **GCP Cloud Storage Bucket** in production, switched via `STORAGE_PROVIDER` env var.
- **Hosting:** **Google Cloud Run** (`asia-south1`, scale-to-zero, free tier).

## Connected Client Portals
1. **WhatsApp Grievance Portal:** Uses **MongoDB** (sends 24-char ObjectId as `reference_id`).
2. **JSG SMILE Procurement Portal:** Uses **PostgreSQL** (sends integer/UUID as `reference_id`).
3. **Future Portals:** Must plug in via `POST /api/v1/calls` with zero Voice Hub code changes—only a new row in the `Portal` table.

## Future Upgrade Path (Out of Scope for v1, Keep Interfaces Clean)
- **Sarvam Bulbul TTS:** Can be plugged in later by generating `.mp3` via Sarvam API, uploading via `storageService`, and switching Plivo XML from `<Speak>` to `<Play>` (~₹60/mo extra for 200 calls).
- **Talking AI Agent:** Only if a future portal needs 2-way open-ended speech (Sarvam Samvaad / Bolna).
