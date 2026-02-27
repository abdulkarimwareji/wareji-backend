export class EvcProvider {
  constructor() {
    this.baseUrl = process.env.EVC_BASE_URL || '';
    this.apiKey = process.env.EVC_API_KEY || '';
  }

  async transfer({ amountUsd, recipient, transactionId }) {
    if (!this.baseUrl || !this.apiKey) {
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 500)); // 0.5s - 2.5s delay
      
      const rand = Math.random();
      if (rand < 0.1) { // 10% chance of failure
        throw new Error('EVC provider timeout or network error');
      }

      return {
        provider: 'evc_plus',
        providerReference: `EVC-MOCK-${Date.now()}`,
        status: 'processing',
        raw: { mode: 'mock', reason: 'missing_env' },
      };
    }

    const response = await fetch(`${this.baseUrl}/transfers`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
        'idempotency-key': transactionId,
      },
      body: JSON.stringify({ amountUsd, recipient, transactionId }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`EVC provider error: ${response.status} ${body}`);
    }

    const data = await response.json();
    return {
      provider: 'evc_plus',
      providerReference: String(data.providerReference || data.reference || `EVC-${Date.now()}`),
      status: String(data.status || 'processing').toLowerCase(),
      raw: data,
    };
  }
}
