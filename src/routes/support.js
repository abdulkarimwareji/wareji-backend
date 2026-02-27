import { Router } from 'express';
import { store } from '../services/store.js';

export const supportRouter = Router();

supportRouter.post('/issues', (req, res) => {
  const { transactionId, category, description } = req.body || {};
  if (!transactionId || !category || !description) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Missing fields', retryable: false } });
  }

  const ticket = store.createTicket({ transactionId, category, description });
  return res.status(201).json(ticket);
});
