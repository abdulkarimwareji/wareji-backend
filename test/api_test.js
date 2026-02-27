import assert from 'node:assert';
import { store } from '../src/services/store.js';
import { quotesRouter } from '../src/routes/quotes.js';

// Simple Integration Test Suite
async function runTests() {
  console.log('🧪 Starting Backend Logic Tests...\n');

  // TEST 1: Quote Engine - Wallet to Mobile (1.05%)
  console.log('🔹 Test 1: Wallet -> Mobile Quote ($100)');
  const walletReq = { body: { amountUsd: 100, destinationRailId: 'evc', source: 'wallet' } };
  const walletRes = {
    json: (data) => {
      assert.strictEqual(data.fee.percentage, '1.05%', 'Wallet fee should be 1.05%');
      assert.strictEqual(data.totalCharge, '100.00', 'Wallet charge should match input');
      assert.strictEqual(data.finalAmountReceived, '98.95', 'Wallet recipient gets net amount');
      console.log('   ✅ PASS');
    }
  };
  quotesRouter.stack.find(r => r.route.path === '/').route.stack[0].handle(walletReq, walletRes);


  // TEST 2: Quote Engine - Bank to Bank ($3.00 Flat)
  console.log('🔹 Test 2: Bank -> Bank Quote ($500)');
  const bankReq = { body: { amountUsd: 500, destinationRailId: 'bank', source: 'bank' } };
  const bankRes = {
    json: (data) => {
      assert.strictEqual(data.fee.totalUsd, '3.00', 'Bank fee should be $3.00 flat');
      assert.strictEqual(data.totalCharge, '503.00', 'Bank charge should be Amount + Fee');
      assert.strictEqual(data.finalAmountReceived, '500.00', 'Bank recipient gets full amount');
      console.log('   ✅ PASS');
    }
  };
  quotesRouter.stack.find(r => r.route.path === '/').route.stack[0].handle(bankReq, bankRes);


  // TEST 3: Database Store - Create Transfer
  console.log('🔹 Test 3: Create & Retrieve Transfer');
  const transfer = store.createTransfer({
    recipient: '252615000000',
    destinationRailId: 'bank',
    amountUsd: '500.00',
    routeLabel: 'Bank Transfer',
    source: 'bank',
    provider: 'central_bank_switch'
  });
  
  assert.ok(transfer.transactionId.startsWith('wrj_txn_'), 'ID format check');
  assert.strictEqual(transfer.status, 'processing', 'Initial status check');
  
  const retrieved = store.getTransfer(transfer.transactionId);
  assert.strictEqual(retrieved.amountUsd, '500.00', 'DB Retrieval check');
  console.log('   ✅ PASS');

  console.log('\n✨ All backend logic tests passed!');
}

runTests().catch(err => {
  console.error('❌ FAIL:', err);
  process.exit(1);
});
