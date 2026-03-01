import { Router } from 'express';

export const requestsRouter = Router();

requestsRouter.post('/', (req, res) => {
  const { amount, fromPhone, note } = req.body || {};
  if (!amount || !fromPhone) {
    return res.status(400).json({ error: 'Amount and fromPhone are required' });
  }

  return res.json({
    success: true,
    requestId: `req_${Date.now()}`,
    amount,
    fromPhone,
    note: note || '',
    status: 'pending',
  });
});
