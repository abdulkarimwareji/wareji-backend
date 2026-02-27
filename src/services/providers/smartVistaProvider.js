// Mock Provider for BPC SmartVista (Central Bank Switch)
// Simulates ISO 8583 style responses wrapped in JSON

export class SmartVistaProvider {
  constructor() {
    this.name = 'smartvista_switch';
  }

  generateSTAN() {
    // System Trace Audit Number (6 digits)
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  generateRRN(stan) {
    // Retrieval Reference Number (12 digits) usually YDDDHH + STAN
    const date = new Date();
    const y = date.getFullYear().toString().slice(-1); // Last digit of year
    const ddd = String(Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24)).padStart(3, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    return `${y}${ddd}${hh}${stan}`;
  }

  generateAuthCode() {
    // Approval Code (6 chars)
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async transfer({ amountUsd, recipient, transactionId }) {
    // Simulate network latency (ISO switch usually fast, 500ms-2s)
    await new Promise(resolve => setTimeout(resolve, Math.random() * 1500 + 500));

    const stan = this.generateSTAN();
    const rrn = this.generateRRN(stan);
    const authCode = this.generateAuthCode();

    // 95% Success Rate
    const isSuccess = Math.random() > 0.05;

    if (!isSuccess) {
      throw new Error(`SmartVista Decline: 51 (Insufficient Funds) - RRN: ${rrn}`);
    }

    return {
      provider: 'central_bank_switch',
      providerReference: rrn, // The most important ID for banks
      status: 'completed',
      raw: {
        system: 'BPC SmartVista',
        mti: '0210', // Response message type
        procCode: '010000', // Withdrawal/Transfer
        responseCode: '00', // Approved
        stan: stan,
        rrn: rrn,
        authCode: authCode,
        terminalId: 'WAR00001', // Wareji Virtual Terminal
        currency: '840', // USD
        amount: amountUsd,
      },
    };
  }
}
