export class EdahabProvider {
  constructor() {
    this.baseUrl = process.env.EDAHAB_BASE_URL || '';
    this.apiKey = process.env.EDAHAB_API_KEY || '';
  }

  async transfer({ amountUsd, recipient, transactionId }) {
    if (!this.baseUrl || !this.apiKey) {
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 500)); // 0.5s - 2.5s delay
      
      const rand = Math.random();
      if (rand < 0.1) { // 10% chance of failure
        throw new Error('eDahab provider timeout or network error');
      }

      return {
        provider: 'edahab',
        providerReference: `EDA-MOCK-${Date.now()}`,
        status: 'processing',
        raw: { mode: 'mock', reason: 'missing_env' },
      };
    }

    const response = await fetch(`${this.baseUrl}/transfers`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'idempotency-key': transactionId,
      },
      body: JSON.stringify({ amountUsd, recipient, transactionId }),
    });

    if (!response.ok) throw new Error(`eDahab provider error: ${response.status}`);
    const data = await response.json();
    return {
      provider: 'edahab',
      providerReference: String(data.providerReference || data.reference || `EDA-${Date.now()}`),
      status: String(data.status || 'processing').toLowerCase(),
      raw: data,
    };
  }
}
