import { Router } from 'express';
import { store } from '../services/store.js';
import { getProviderByRail, getProviderName } from '../services/providers/index.js';

export const transfersRouter = Router();

const FEES = {
  wallet: { percent: 0.0105, fixed: 0.00 }, // 1.05%
  bank: { percent: 0.00, fixed: 3.00 },     // $3.00 Flat
  card: { percent: 0.035, fixed: 0.30 }     // 3.5% + $0.30 (Card Processing)
};

function calculateReceiptFees(amount, source) {
  const sourceType = (source || 'wallet').toLowerCase();
  const feeConfig = FEES[sourceType] || FEES.wallet;
  const totalFee = (amount * feeConfig.percent) + feeConfig.fixed;
  
  let netAmount = amount;
  if (sourceType === 'wallet') {
    netAmount = amount - totalFee;
  }
  
  return {
    feeUsd: totalFee.toFixed(2),
    netAmountUsd: Math.max(0, netAmount).toFixed(2)
  };
}

function handleRail(railId) {
  return async (req, res) => {
    const { recipient, destinationRailId, amountUsd, routeLabel, source } = req.body || {};
    const sourceType = (source || 'wallet').toLowerCase();
    
    // Validate request
    if (!recipient || !destinationRailId || !amountUsd) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request', retryable: false } });
    }

    const providerName = getProviderName(railId);

    const record = store.createTransfer({
      recipient,
      destinationRailId,
      amountUsd,
      routeLabel,
      source: sourceType,
      provider: providerName,
    });

    const provider = getProviderByRail(railId);
    if (provider) {
      try {
        const result = await provider.transfer({
          amountUsd,
          recipient,
          transactionId: record.transactionId,
        });
        const updated = store.updateTransferProviderResult(record.transactionId, {
          status: result.status,
          providerReference: result.providerReference,
          raw: result.raw
        });
        if (updated) {
          return res.status(202).json({
            transactionId: updated.transactionId,
            status: updated.status,
            provider: updated.provider,
            providerReference: updated.providerReference,
            timeline: updated.timeline,
            createdAt: updated.createdAt,
          });
        }
      } catch (err) {
        console.error('[provider.transfer]', railId, err?.message || err);
        // Mark as failed in DB
        store.updateTransferProviderResult(record.transactionId, { status: 'failed', providerReference: null });
        return res.status(502).json({ 
          error: { code: 'PROVIDER_ERROR', message: 'Transfer failed at provider', retryable: true },
          transactionId: record.transactionId
        });
      }
    }

    return res.status(202).json({
      transactionId: record.transactionId,
      status: record.status,
      provider: providerName,
      providerReference: record.providerReference,
      timeline: record.timeline,
      createdAt: record.createdAt,
    });
  };
}

transfersRouter.post('/evc', handleRail('evc'));
transfersRouter.post('/edahab', handleRail('edahab'));
transfersRouter.post('/zaad', handleRail('zaad'));
transfersRouter.post('/sahal', handleRail('sahal'));
transfersRouter.post('/bank', handleRail('bank')); // Unified bank rail
transfersRouter.post('/', handleRail('generic'));

transfersRouter.get('/:transactionId', (req, res) => {
  const row = store.getTransfer(req.params.transactionId);
  if (!row) {
    return res.status(404).json({ error: { code: 'TRANSACTION_NOT_FOUND', message: 'Not found', retryable: false } });
  }
  return res.json({
    transactionId: row.transactionId,
    status: row.status,
    timeline: row.timeline,
    provider: row.provider,
    providerReference: row.providerReference,
    updatedAt: new Date().toISOString(),
  });
});

transfersRouter.get('/:transactionId/receipt', (req, res) => {
  const row = store.getTransfer(req.params.transactionId);
  if (!row) {
    return res.status(404).json({ error: { code: 'TRANSACTION_NOT_FOUND', message: 'Not found', retryable: false } });
  }

  const amount = Number(row.amountUsd || 0);
  const { feeUsd, netAmountUsd } = calculateReceiptFees(amount, row.source);

  return res.json({
    transactionId: row.transactionId,
    status: row.status,
    routeLabel: row.routeLabel,
    amountUsd: row.amountUsd,
    feeUsd,
    netAmountUsd,
    provider: row.provider,
    providerReference: row.providerReference,
    createdAt: row.createdAt,
    source: row.source
  });
});
