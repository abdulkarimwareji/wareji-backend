import { Router } from 'express';

const FEES = {
  wallet: { percent: 0.0105, fixed: 0.00 }, // 1.05%
  bank: { percent: 0.00, fixed: 3.00 },     // $3.00 Flat
  card: { percent: 0.035, fixed: 0.30 }     // 3.5% + $0.30 (Card Processing)
};

export const quotesRouter = Router();

quotesRouter.post('/', (req, res) => {
  const { amountUsd, destinationRailId, source } = req.body;

  if (!amountUsd || isNaN(amountUsd) || amountUsd <= 0) {
    return res.status(400).json({ error: { code: 'INVALID_AMOUNT', message: 'Valid amount is required' } });
  }

  const amount = parseFloat(amountUsd);
  const rail = destinationRailId ? destinationRailId.toLowerCase() : 'default';
  const sourceType = (source || 'wallet').toLowerCase();

  let feeConfig;
  let timeEstimate = 'Instant';

  if (sourceType === 'bank') {
    feeConfig = FEES.bank;
    timeEstimate = '1-2 Days';
  } else if (sourceType === 'card') {
    feeConfig = FEES.card;
    timeEstimate = 'Instant';
  } else {
    feeConfig = FEES.wallet;
  }

  const variableFee = amount * feeConfig.percent;
  const totalFee = variableFee + feeConfig.fixed;
  
  let finalAmountReceived = amount;
  let totalCharge = amount + totalFee; // Default for Bank/Card

  // Wallet Logic: User inputs total amount to deduct from balance.
  // Fee is taken out of that amount.
  if (sourceType === 'wallet') {
    finalAmountReceived = amount - totalFee;
    totalCharge = amount;
  }
  
  res.json({
    inputAmountUsd: amount.toFixed(2),
    destinationRailId: rail,
    sourceType: sourceType,
    exchangeRate: 1.0,
    fee: {
      percentage: (feeConfig.percent * 100).toFixed(2) + '%',
      totalUsd: totalFee.toFixed(2),
      breakdown: {
        variable: variableFee.toFixed(2),
        fixed: feeConfig.fixed.toFixed(2)
      }
    },
    finalAmountReceived: Math.max(0, finalAmountReceived).toFixed(2),
    totalCharge: totalCharge.toFixed(2),
    estimatedTime: timeEstimate
  });
});
