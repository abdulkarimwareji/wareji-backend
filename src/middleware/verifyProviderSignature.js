import crypto from 'node:crypto';

function timingSafeEqualHex(a, b) {
  const ab = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function verifyProviderSignature(secret) {
  return (req, res, next) => {
    try {
      const signature = req.headers['x-provider-signature'] || req.headers['x-evc-signature'] || req.headers['x-edahab-signature'];
      if (!signature) {
        return res.status(400).json({ error: { code: 'INVALID_SIGNATURE', message: 'Missing signature header', retryable: false } });
      }

      const payload = JSON.stringify(req.body || {});
      const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      if (!timingSafeEqualHex(signature, expected)) {
        return res.status(400).json({ error: { code: 'INVALID_SIGNATURE', message: 'Signature mismatch', retryable: false } });
      }

      return next();
    } catch (err) {
      return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Signature verification failed', retryable: true } });
    }
  };
}
