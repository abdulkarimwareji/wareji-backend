import { Router } from 'express';

export const riskRouter = Router();

riskRouter.post('/score', (req, res) => {
  const { amountUsd } = req.body || {};
  const amount = Number(amountUsd || 0);

  if (Number.isNaN(amount)) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid amount', retryable: false } });
  }

  if (amount >= 1000) {
    return res.json({ score: 0.92, riskLevel: 'high', action: 'manual_review', reasons: ['high_amount'] });
  }
  if (amount >= 500) {
    return res.json({ score: 0.62, riskLevel: 'medium', action: 'step_up_otp', reasons: ['velocity_check'] });
  }

  return res.json({ score: 0.12, riskLevel: 'low', action: 'allow', reasons: ['normal_pattern'] });
});
