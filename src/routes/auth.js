import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { store } from '../services/store.js';

export const authRouter = Router();

authRouter.post('/signup', (req, res) => {
  const { fullName, phone, pin } = req.body || {};
  if (!fullName || !phone || !pin) {
    return res.status(400).json({ error: 'Full name, phone, and pin are required' });
  }

  const existing = store.getUserByPhone(phone);
  if (existing) {
    return res.status(400).json({ error: 'Phone number already registered' });
  }

  // In production, we would hash the PIN
  const user = store.createUser({ fullName, phone, pinHash: pin });

  return res.json({
    success: true,
    user: {
      userId: user.userId,
      fullName: user.fullName,
      phone: user.phone,
    },
    token: `jwt_mock_${randomUUID().slice(0, 10)}`
  });
});

authRouter.post('/login', (req, res) => {
  const { phone, pin } = req.body || {};
  const user = store.getUserByPhone(phone);

  if (!user || user.pinHash !== pin) {
    return res.status(401).json({ error: 'Invalid phone or PIN' });
  }

  return res.json({
    success: true,
    user: {
      userId: user.userId,
      fullName: user.fullName,
      phone: user.phone,
    },
    token: `jwt_mock_${randomUUID().slice(0, 10)}`
  });
});
