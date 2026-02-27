import { Router } from 'express';
import { verifyProviderSignature } from '../middleware/verifyProviderSignature.js';
import { store } from '../services/store.js';

export const internalCallbacksRouter = Router();

const secret = process.env.INTERNAL_CALLBACK_SECRET || 'change-me';
const verify = verifyProviderSignature(secret);

function normalizeStatus(providerStatus) {
  const raw = String(providerStatus || '').toLowerCase();
  if (['success', 'successful', 'completed', 'paid', 'ok'].includes(raw)) return 'completed';
  if (['failed', 'rejected', 'declined', 'error'].includes(raw)) return 'failed';
  if (['reversed', 'refund', 'refunded'].includes(raw)) return 'reversed';
  if (['processing', 'pending', 'queued', 'in_progress'].includes(raw)) return 'processing';
  return 'processing';
}

function buildHandler(providerName) {
  return [verify, (req, res) => {
    const { providerReference, transactionId, status } = req.body || {};
    const mappedStatus = normalizeStatus(status);

    let updated = null;
    if (providerReference) {
      updated = store.updateTransferByProviderReference(providerReference, { status: mappedStatus });
    }

    if (!updated && transactionId) {
      updated = store.updateTransferProviderResult(transactionId, { status: mappedStatus });
    }

    if (!updated) {
      return res.status(404).json({
        error: { code: 'TRANSACTION_NOT_FOUND', message: `${providerName} callback did not match any transfer`, retryable: false }
      });
    }

    return res.json({ ok: true, provider: providerName, transactionId: updated.transactionId, status: updated.status });
  }];
}

internalCallbacksRouter.post('/providers/evc/callback', ...buildHandler('evc_plus'));
internalCallbacksRouter.post('/providers/edahab/callback', ...buildHandler('edahab'));
internalCallbacksRouter.post('/providers/zaad/callback', ...buildHandler('zaad'));
internalCallbacksRouter.post('/providers/sahal/callback', ...buildHandler('sahal'));
