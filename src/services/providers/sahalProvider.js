export class SahalProvider {
  constructor() {
    this.baseUrl = process.env.SAHAL_BASE_URL || '';
    this.apiKey = process.env.SAHAL_API_KEY || '';
  }

  async transfer({ amountUsd, recipient, transactionId }) {
    if (!this.baseUrl || !this.apiKey) {
      return {
        provider: 'sahal',
        providerReference: `SHL-MOCK-${Date.now()}`,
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

    if (!response.ok) throw new Error(`Sahal provider error: ${response.status}`);
    const data = await response.json();
    return {
      provider: 'sahal',
      providerReference: String(data.providerReference || data.reference || `SHL-${Date.now()}`),
      status: String(data.status || 'processing').toLowerCase(),
      raw: data,
    };
  }
}
