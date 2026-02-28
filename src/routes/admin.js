import { Router } from 'express';
import { store } from '../services/store.js';

export const adminRouter = Router();

// Basic admin API key protection for backend admin endpoints
adminRouter.use((req, res, next) => {
  const requiredKey = process.env.ADMIN_API_KEY;
  if (!requiredKey) return next(); // allow in local/dev if not set

  const provided = req.headers['x-admin-api-key'];
  if (!provided || provided !== requiredKey) {
    return res.status(401).json({ error: 'Unauthorized admin API access' });
  }
  return next();
});

// GET /v1/admin/stats - Dashboard KPIs
adminRouter.get('/stats', (req, res) => {
  // In a real DB, these would be aggregate queries
  // For SQLite MVP, we'll scan the store or return mock aggregates based on live rows
  const txns = store.getAllTransfers();
  
  const totalVolume = txns.reduce((sum, t) => sum + Number(t.amountUsd || 0), 0);
  const totalRevenue = txns.reduce((sum, t) => {
    // Approx fee calc if not stored explicitly
    const amount = Number(t.amountUsd || 0);
    const fee = t.source === 'bank' ? 3.00 : (amount * 0.0105);
    return sum + fee;
  }, 0);

  res.json({
    totalRevenue,
    totalVolume,
    activeUsers: 8420, // Mock for now
    dailyTxns: txns.filter(t => new Date(t.createdAt) > new Date(Date.now() - 86400000)).length,
    revenueTrend: [
      { name: 'Mon', value: 1200 },
      { name: 'Tue', value: 2100 },
      { name: 'Wed', value: 1800 },
      { name: 'Thu', value: 2400 },
      { name: 'Fri', value: 3200 },
      { name: 'Sat', value: 1500 },
      { name: 'Sun', value: 1100 },
    ]
  });
});

// GET /v1/admin/transactions - List
adminRouter.get('/transactions', (_req, res) => {
  const txns = store.getAllTransfers().reverse(); // Newest first
  res.json({
    transactions: txns.map(t => {
      const amount = Number(t.amountUsd || 0);
      const fee = t.source === 'bank' ? 3.00 : (t.source === 'card' ? (amount * 0.035) + 0.30 : (amount * 0.0105));
      return {
        ...t,
        feeUsd: fee.toFixed(2)
      };
    })
  });
});

// GET /v1/admin/support - list support tickets
adminRouter.get('/support', (_req, res) => {
  const tickets = store.listTickets().map(t => {
    // Calculate minutes remaining based on 120m SLA
    const created = new Date(t.createdAt).getTime();
    const now = Date.now();
    const elapsed = Math.floor((now - created) / 60000);
    const remaining = Math.max(0, 120 - elapsed);
    
    return {
      ...t,
      minutesRemaining: remaining,
      isOverdue: remaining <= 0 && t.status !== 'resolved'
    };
  });
  res.json({ tickets });
});

// POST /v1/admin/support/:ticketId/status
adminRouter.post('/support/:ticketId/status', (req, res) => {
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error: 'status required' });
  const updated = store.updateTicketStatus(req.params.ticketId, status);
  if (!updated) return res.status(404).json({ error: 'ticket not found' });
  store.createAuditLog({
    actor: req.headers['x-admin-user'] || 'admin',
    action: 'support_status_update',
    targetId: req.params.ticketId,
    meta: { status },
  });
  res.json({ ticket: updated });
});

// GET /v1/admin/kyc - list KYC sessions
adminRouter.get('/kyc', (_req, res) => {
  const queue = store.listKycSessions();
  res.json({ queue });
});

// GET /v1/admin/users - list registered users
adminRouter.get('/users', (_req, res) => {
  const users = store.listUsers();
  res.json({ users });
});

// POST /v1/admin/kyc/:kycSessionId/status
adminRouter.post('/kyc/:kycSessionId/status', (req, res) => {
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error: 'status required' });
  const updated = store.updateKycStatus(req.params.kycSessionId, status);
  if (!updated) return res.status(404).json({ error: 'kyc session not found' });
  store.createAuditLog({
    actor: req.headers['x-admin-user'] || 'admin',
    action: 'kyc_status_update',
    targetId: req.params.kycSessionId,
    meta: { status },
  });
  res.json({ kyc: { kycSessionId: req.params.kycSessionId, ...updated } });
});

// GET /v1/admin/audit
adminRouter.get('/audit', (req, res) => {
  const limit = Number(req.query.limit || 100);
  const logs = store.listAuditLogs(limit);
  res.json({ logs });
});
