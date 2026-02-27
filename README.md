# Wareji Backend Starter

Minimal Node/Express starter implementing the API contracts created for:

- Transfers: EVC, eDahab, Zaad, Sahal
- OTP send/verify
- WhatsApp transfer alerts
- KYC (with selfie path)
- Risk scoring
- Support issue creation
- Receipt fetch

## Run

```bash
cd wareji_backend
cp .env.example .env
npm install
npm run dev
```

Server starts on `http://localhost:8080` by default.

## Health

`GET /health`

## Notes

- This starter now uses local SQLite persistence (`.data/wareji.db`) for rapid integration testing.
- Provider adapters are env-driven with mock fallback when keys/base URLs are missing.
- Internal provider callback endpoints are signature-verified using HMAC SHA-256 (`INTERNAL_CALLBACK_SECRET`) and `x-provider-signature` header.
# wareji-backend
