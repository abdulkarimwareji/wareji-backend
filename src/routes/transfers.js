import { Router } from 'express';
import { store } from '../services/store.js';
import { randomUUID } from 'node:crypto';
import { getProviderByRail, getProviderName } from '../services/providers/index.js';

export const transfersRouter = Router();

// Mock SmartVista/Central Bank Switch logic
async function processBankSwitch(amount, recipient, bankName) {
  // Simulate the ISO 8583 message fields
  const rrn = Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');
  const stan = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  
  await new Promise(r => setTimeout(r, 1200)); // Network latency simulator

  // 95% success rate for real banks
  if (Math.random() > 0.05) {
    return {
      status: 'completed',
      rrn,
      stan,
      authCode: 'WA' + randomUUID().slice(0,4).toUpperCase(),
    };
  } else {
    return {
      status: 'failed',
      errorCode: '51', // Insufficient funds or bank rejection code
      message: 'Declined by Central Bank Switch'
    };
  }
}

transfersRouter.post('/submit', async (req, res) => {
  const { amountUsd, recipient, source, destinationRailId, routeLabel } = req.body || {};

  if (!amountUsd || !recipient) {
    return res.status(400).json({ error: 'Missing transfer details' });
  }

  // Create initial record
  const transfer = store.createTransfer({
    amountUsd,
    recipient,
    source,
    destinationRailId,
    routeLabel,
    provider: source === 'bank' ? 'SmartVista' : 'Internal',
  });

  // If it's a bank transfer, simulate real switch processing
  if (source === 'bank') {
    const result = await processBankSwitch(amountUsd, recipient, routeLabel);
    
    store.updateTransferProviderResult(transfer.transactionId, {
      status: result.status,
      providerReference: result.rrn || null,
      raw: result,
    });
    
    return res.json({
      ...transfer,
      status: result.status,
      providerReference: result.rrn,
      error: result.message,
    });
  }

  // Standard wallet/internal transfer
  return res.json(transfer);
});

// POST /v1/transfers/merchant - Handle merchant payments (QR)
transfersRouter.post('/merchant', async (req, res) => {
  const { merchantId, amountUsd } = req.body || {};
  if (!merchantId || !amountUsd) return res.status(400).json({ error: 'Missing details' });

  const transfer = store.createTransfer({
    amountUsd,
    recipient: `Merchant: ${merchantId}`,
    source: 'wallet',
    destinationRailId: 'merchant',
    routeLabel: 'Merchant Payment',
    provider: 'Internal',
  });

  // Merchants get instant settlement
  store.updateTransferProviderResult(transfer.transactionId, {
    status: 'completed',
    providerReference: `MCH-${Date.now()}`,
    raw: { type: 'merchant_payment' }
  });

  return res.json({ success: true, transactionId: transfer.transactionId });
});

// Per-rail transfer endpoints — Flutter sends POST /v1/transfers/:rail
for (const rail of ['evc', 'edahab', 'zaad', 'sahal', 'bank']) {
  transfersRouter.post(`/${rail}`, async (req, res) => {
    const { amountUsd, recipient, source } = req.body || {};
    if (!amountUsd || !recipient) {
      return res.status(400).json({ error: 'Missing transfer details' });
    }

    const provider = getProviderByRail(rail);
    const transfer = store.createTransfer({
      amountUsd,
      recipient,
      source: source || 'wallet',
      destinationRailId: rail,
      routeLabel: getProviderName(rail),
      provider: getProviderName(rail),
    });

    try {
      const result = await provider.transfer({
        amountUsd,
        recipient,
        transactionId: transfer.transactionId,
      });

      store.updateTransferProviderResult(transfer.transactionId, {
        status: result.status,
        providerReference: result.providerReference,
        raw: result.raw || result,
      });

      return res.json({
        ...transfer,
        status: result.status,
        providerReference: result.providerReference,
      });
    } catch (err) {
      store.updateTransferProviderResult(transfer.transactionId, {
        status: 'failed',
        providerReference: null,
        raw: { error: err.message },
      });
      return res.json({ ...transfer, status: 'failed', error: err.message });
    }
  });
}

transfersRouter.get('/:id/receipt', (req, res) => {
  const transfer = store.getTransfer(req.params.id);
  if (!transfer) return res.status(404).json({ error: 'Transfer not found' });

  // Calculate fees for receipt based on source
  const amount = Number(transfer.amountUsd);
  let fee = 0;
  if (transfer.source === 'bank') fee = 3.00;
  else if (transfer.source === 'card') fee = (amount * 0.035) + 0.30;
  else fee = (amount * 0.0105);

  return res.json({
    transactionId: transfer.transactionId,
    status: transfer.status,
    amountUsd: amount.toFixed(2),
    feeUsd: fee.toFixed(2),
    netAmountUsd: (amount - fee).toFixed(2),
    providerReference: transfer.providerReference,
    routeLabel: transfer.routeLabel,
    createdAt: transfer.createdAt,
  });
});
