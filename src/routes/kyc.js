import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { store } from '../services/store.js';

export const kycRouter = Router();

kycRouter.post('/start', (req, res) => {
  const { userId, firstName, lastName, idType, idNumber } = req.body || {};
  if (!userId || !firstName || !lastName || !idType || !idNumber) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Missing required fields', retryable: false } });
  }
  const kycSessionId = `kyc_${randomUUID().slice(0, 8)}`;
  store.upsertKyc(kycSessionId, { userId, status: 'pending_documents' });
  return res.json({ kycSessionId, status: 'pending_documents', required: ['id_front', 'id_back', 'selfie'], expiresAt: new Date(Date.now()+86400000).toISOString() });
});

kycRouter.post('/documents', (req, res) => {
  const { kycSessionId, idFrontUrl } = req.body || {};
  if (!kycSessionId || !idFrontUrl) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Missing fields', retryable: false } });
  const row = store.getKyc(kycSessionId);
  if (!row) return res.status(404).json({ error: { code: 'KYC_SESSION_NOT_FOUND', message: 'Session not found', retryable: false } });
  row.status = 'pending_selfie';
  store.upsertKyc(kycSessionId, row);
  return res.json({ kycSessionId, status: row.status });
});

kycRouter.post('/selfie', (req, res) => {
  const { kycSessionId, selfieUrl } = req.body || {};
  if (!kycSessionId || !selfieUrl) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Missing fields', retryable: false } });
  const row = store.getKyc(kycSessionId);
  if (!row) return res.status(404).json({ error: { code: 'KYC_SESSION_NOT_FOUND', message: 'Session not found', retryable: false } });
  row.status = 'verified';
  store.upsertKyc(kycSessionId, row);
  return res.json({ kycSessionId, status: row.status });
});

kycRouter.get('/status/:kycSessionId', (req, res) => {
  const row = store.getKyc(req.params.kycSessionId);
  if (!row) return res.status(404).json({ error: { code: 'KYC_SESSION_NOT_FOUND', message: 'Session not found', retryable: false } });
  return res.json({
    kycSessionId: req.params.kycSessionId,
    userId: row.userId,
    status: row.status,
    riskLevel: 'low',
    verifiedAt: row.status === 'verified' ? new Date().toISOString() : null,
    rejectionReasons: [],
  });
});

kycRouter.get('/status/me', (_req, res) => {
  return res.json({ status: 'verified' });
});
