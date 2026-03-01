import { Router } from 'express';

export const banksRouter = Router();

banksRouter.post('/link', (req, res) => {
  const { bankName, accountNumber } = req.body || {};
  if (!bankName || !accountNumber) {
    return res.status(400).json({ error: 'Bank name and account number are required' });
  }

  return res.json({
    success: true,
    linkedAccountId: `ba_${Date.now()}`,
    bankName,
    accountNumber: `****${accountNumber.slice(-4)}`,
    status: 'linked',
  });
});
