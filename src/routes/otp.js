import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { store } from '../services/store.js';

export const otpRouter = Router();

otpRouter.post('/send', (req, res) => {
  const { phone, purpose } = req.body || {};
  if (!phone || !purpose) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'phone and purpose are required', retryable: false } });
  }

  const requestId = `otp_req_${randomUUID().slice(0, 8)}`;
  store.upsertOtp({ requestId, phone, code: '123456', expiresAt: Date.now() + 5 * 60_000 });

  return res.json({ requestId, expiresInSeconds: 300, retryAfterSeconds: 30 });
});

otpRouter.post('/verify', (req, res) => {
  const { requestId, phone, code } = req.body || {};
  const row = requestId ? store.getOtp(requestId) : null;
  if (!row || row.phone !== phone) {
    return res.status(400).json({ error: { code: 'OTP_INVALID', message: 'Invalid request', retryable: false } });
  }
  if (Date.now() > row.expiresAt) {
    return res.status(400).json({ error: { code: 'OTP_EXPIRED', message: 'OTP expired', retryable: false } });
  }
  const verified = String(code || '').trim() === String(row.code);
  return res.json({ verified, verificationToken: verified ? `otp_vrf_${randomUUID().slice(0, 8)}` : null });
});
