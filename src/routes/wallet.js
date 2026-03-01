import { Router } from 'express';

export const walletRouter = Router();

walletRouter.post('/deposit', (req, res) => {
  const { amount, source } = req.body || {};
  if (!amount) return res.status(400).json({ error: 'Amount is required' });

  return res.json({
    success: true,
    depositId: `dep_${Date.now()}`,
    amount,
    source: source || 'bank',
    status: 'completed',
  });
});
