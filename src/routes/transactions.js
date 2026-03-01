import { Router } from 'express';
import { store } from '../services/store.js';

export const transactionsRouter = Router();

transactionsRouter.post('/recent', (_req, res) => {
  const transfers = store.getAllTransfers();
  return res.json({ transactions: transfers });
});
