import express from 'express';
import cors from 'cors';
import morgan from 'morgan';

import { transfersRouter } from './routes/transfers.js';
import { accountRouter } from './routes/account.js';
import { quotesRouter } from './routes/quotes.js';
import { otpRouter } from './routes/otp.js';
import { authRouter } from './routes/auth.js';
import { notificationsRouter } from './routes/notifications.js';
import { kycRouter } from './routes/kyc.js';
import { riskRouter } from './routes/risk.js';
import { supportRouter } from './routes/support.js';
import { adminRouter } from './routes/admin.js';
import { internalCallbacksRouter } from './routes/internalCallbacks.js';

export const app = express();
app.use(cors({
  origin: [
    'http://localhost:3000',
    'https://admin.wareji.com',
  ],
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

const API = process.env.API_PREFIX || '/v1';

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use(`${API}/transfers`, transfersRouter);
app.use(`${API}/account`, accountRouter);
app.use(`${API}/quotes`, quotesRouter);
app.use(`${API}/auth/otp`, otpRouter);
app.use(`${API}/auth`, authRouter);
app.use(`${API}/notifications`, notificationsRouter);
app.use(`${API}/kyc`, kycRouter);
app.use(`${API}/risk`, riskRouter);
app.use(`${API}/support`, supportRouter);
app.use(`${API}/admin`, adminRouter);
app.use(`${API}/internal`, internalCallbacksRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error', retryable: true }
  });
});
