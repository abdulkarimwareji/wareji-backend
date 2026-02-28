import { Router } from 'express';

export const accountRouter = Router();

accountRouter.post('/balance', (req, res) => {
  // In a real app, we'd fetch this from the DB for the current user
  return res.json({
    available: 4820.45,
    currency: 'USD',
    accountNumber: 'WAR-83920193',
    status: 'Active',
  });
});
