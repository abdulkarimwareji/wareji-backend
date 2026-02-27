import { Router } from 'express';

export const notificationsRouter = Router();

notificationsRouter.post('/whatsapp/transfer-alert', (req, res) => {
  const { recipient, transactionId, status } = req.body || {};
  if (!recipient || !transactionId || !status) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request', retryable: false } });
  }
  return res.status(202).json({ queued: true, providerMessageId: `wa_${Date.now()}` });
});
