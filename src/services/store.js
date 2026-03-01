import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const dataDir = process.env.DB_DIR || path.resolve(process.cwd(), '.data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = process.env.DB_PATH || path.resolve(dataDir, 'wareji.db');
const db = new DatabaseSync(dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS transfers (
  transaction_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  provider_reference TEXT,
  timeline_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  recipient TEXT,
  destination_rail_id TEXT,
  amount_usd TEXT,
  route_label TEXT,
  source TEXT,
  provider TEXT,
  raw_response_json TEXT
);

CREATE TABLE IF NOT EXISTS otps (
  request_id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kyc_sessions (
  kyc_session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  ticket_id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL,
  sla_minutes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  meta_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  pin_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`);

// Seed demo user on startup
{
  const demo = db.prepare(`SELECT 1 FROM users WHERE phone = ?`).get('615000000');
  if (!demo) {
    db.prepare(`
      INSERT INTO users (user_id, full_name, phone, pin_hash, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('usr_demo_0001', 'Adan Abdulle', '615000000', '1234', 'active', new Date().toISOString());
  }
}

function rowToTransfer(row) {
  if (!row) return null;
  return {
    transactionId: row.transaction_id,
    status: row.status,
    providerReference: row.provider_reference,
    timeline: JSON.parse(row.timeline_json || '[]'),
    createdAt: row.created_at,
    recipient: row.recipient,
    destinationRailId: row.destination_rail_id,
    amountUsd: row.amount_usd,
    routeLabel: row.route_label,
    source: row.source,
    provider: row.provider,
  };
}

const createTransferStmt = db.prepare(`
  INSERT INTO transfers (
    transaction_id, status, provider_reference, timeline_json, created_at,
    recipient, destination_rail_id, amount_usd, route_label, source, provider
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const getTransferStmt = db.prepare(`SELECT * FROM transfers WHERE transaction_id = ?`);
const listTransfersStmt = db.prepare(`SELECT * FROM transfers ORDER BY created_at DESC`);
const updateTransferProviderStmt = db.prepare(`
  UPDATE transfers
  SET status = ?, provider_reference = ?, timeline_json = ?
  WHERE transaction_id = ?
`);
const findTransferByProviderRefStmt = db.prepare(`SELECT * FROM transfers WHERE provider_reference = ? LIMIT 1`);
const upsertOtpStmt = db.prepare(`INSERT OR REPLACE INTO otps (request_id, phone, code, expires_at) VALUES (?, ?, ?, ?)`);
const getOtpStmt = db.prepare(`SELECT * FROM otps WHERE request_id = ?`);
const upsertKycStmt = db.prepare(`INSERT OR REPLACE INTO kyc_sessions (kyc_session_id, user_id, status) VALUES (?, ?, ?)`);
const getKycStmt = db.prepare(`SELECT * FROM kyc_sessions WHERE kyc_session_id = ?`);
const createTicketStmt = db.prepare(`
  INSERT INTO support_tickets (ticket_id, transaction_id, category, description, status, sla_minutes, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
const listTicketsStmt = db.prepare(`SELECT * FROM support_tickets ORDER BY created_at DESC`);
const updateTicketStatusStmt = db.prepare(`UPDATE support_tickets SET status = ? WHERE ticket_id = ?`);
const listKycSessionsStmt = db.prepare(`SELECT * FROM kyc_sessions ORDER BY rowid DESC`);
const updateKycStatusStmt = db.prepare(`UPDATE kyc_sessions SET status = ? WHERE kyc_session_id = ?`);
const createAuditLogStmt = db.prepare(`
  INSERT INTO admin_audit_logs (id, actor, action, target_id, meta_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const listAuditLogsStmt = db.prepare(`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT ?`);

const createUserStmt = db.prepare(`
  INSERT INTO users (user_id, full_name, phone, pin_hash, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const getUserByPhoneStmt = db.prepare(`SELECT * FROM users WHERE phone = ? LIMIT 1`);
const listUsersStmt = db.prepare(`SELECT * FROM users ORDER BY created_at DESC`);

export const store = {
  createTransfer(input) {
    const id = `wrj_txn_${randomUUID().slice(0, 8)}`;
    const record = {
      transactionId: id,
      status: 'processing',
      providerReference: `PR-${Date.now()}`,
      timeline: ['initiated', 'processing'],
      createdAt: new Date().toISOString(),
      ...input,
    };

    createTransferStmt.run(
      record.transactionId,
      record.status,
      record.providerReference,
      JSON.stringify(record.timeline),
      record.createdAt,
      record.recipient,
      record.destinationRailId,
      record.amountUsd,
      record.routeLabel,
      record.source,
      record.provider,
    );

    return record;
  },

  getTransfer(id) {
    return rowToTransfer(getTransferStmt.get(id));
  },

  getAllTransfers() {
    const rows = listTransfersStmt.all();
    return rows.map(rowToTransfer).filter(Boolean);
  },

  updateTransferProviderResult(transactionId, { status, providerReference, raw }) {
    const current = this.getTransfer(transactionId);
    if (!current) return null;

    const timeline = [...(current.timeline || ['initiated'])];
    if (!timeline.includes('processing')) timeline.push('processing');
    if (status === 'completed' && !timeline.includes('completed')) timeline.push('completed');
    if (status === 'failed' && !timeline.includes('failed')) timeline.push('failed');
    if (status === 'reversed' && !timeline.includes('reversed')) timeline.push('reversed');

    // Store raw response if needed
    // updateTransferProviderStmt.run(status, providerReference ?? current.providerReference, JSON.stringify(timeline), transactionId);
    
    // Quick fix: recreate stmt to support raw (or ignore for now as SQLite schema migration is manual in this mock)
    // For now, we proceed with existing update logic but acknowledge 'raw' param exists.
    updateTransferProviderStmt.run(status, providerReference ?? current.providerReference, JSON.stringify(timeline), transactionId);
    
    return this.getTransfer(transactionId);
  },

  updateTransferByProviderReference(providerReference, { status }) {
    const row = findTransferByProviderRefStmt.get(providerReference);
    const current = rowToTransfer(row);
    if (!current) return null;
    return this.updateTransferProviderResult(current.transactionId, { status, providerReference: current.providerReference });
  },

  upsertOtp(record) {
    upsertOtpStmt.run(record.requestId, record.phone, record.code, record.expiresAt);
    return record;
  },

  getOtp(id) {
    const row = getOtpStmt.get(id);
    if (!row) return null;
    return {
      requestId: row.request_id,
      phone: row.phone,
      code: row.code,
      expiresAt: row.expires_at,
    };
  },

  upsertKyc(sessionId, record) {
    upsertKycStmt.run(sessionId, record.userId, record.status);
    return { ...record };
  },

  getKyc(sessionId) {
    const row = getKycStmt.get(sessionId);
    if (!row) return null;
    return { userId: row.user_id, status: row.status };
  },

  listKycSessions() {
    const rows = listKycSessionsStmt.all();
    return rows.map((r) => ({
      kycSessionId: r.kyc_session_id,
      userId: r.user_id,
      status: r.status,
    }));
  },

  updateKycStatus(sessionId, status) {
    updateKycStatusStmt.run(status, sessionId);
    return this.getKyc(sessionId);
  },

  createTicket(input) {
    const ticketId = `wrj_sup_${Date.now()}`;
    const record = {
      ticketId,
      status: 'open',
      slaMinutes: 120,
      createdAt: new Date().toISOString(),
      ...input,
    };
    createTicketStmt.run(
      record.ticketId,
      record.transactionId,
      record.category,
      record.description,
      record.status,
      record.slaMinutes,
      record.createdAt,
    );
    return record;
  },

  listTickets() {
    const rows = listTicketsStmt.all();
    return rows.map((r) => ({
      ticketId: r.ticket_id,
      transactionId: r.transaction_id,
      category: r.category,
      description: r.description,
      status: r.status,
      slaMinutes: r.sla_minutes,
      createdAt: r.created_at,
    }));
  },

  updateTicketStatus(ticketId, status) {
    updateTicketStatusStmt.run(status, ticketId);
    return this.listTickets().find((t) => t.ticketId === ticketId) || null;
  },

  createAuditLog({ actor, action, targetId, meta }) {
    const id = `log_${randomUUID().slice(0, 10)}`;
    const createdAt = new Date().toISOString();
    createAuditLogStmt.run(id, actor, action, targetId, JSON.stringify(meta || {}), createdAt);
    return { id, actor, action, targetId, meta: meta || {}, createdAt };
  },

  listAuditLogs(limit = 100) {
    const rows = listAuditLogsStmt.all(limit);
    return rows.map((r) => ({
      id: r.id,
      actor: r.actor,
      action: r.action,
      targetId: r.target_id,
      meta: JSON.parse(r.meta_json || '{}'),
      createdAt: r.created_at,
    }));
  },

  createUser({ fullName, phone, pinHash }) {
    const userId = `usr_${randomUUID().slice(0, 10)}`;
    const createdAt = new Date().toISOString();
    const status = 'active';
    createUserStmt.run(userId, fullName, phone, pinHash, status, createdAt);
    return { userId, fullName, phone, status, createdAt };
  },

  getUserByPhone(phone) {
    const row = getUserByPhoneStmt.get(phone);
    if (!row) return null;
    return {
      userId: row.user_id,
      fullName: row.full_name,
      phone: row.phone,
      pinHash: row.pin_hash,
      status: row.status,
      createdAt: row.created_at,
    };
  },

  listUsers() {
    const rows = listUsersStmt.all();
    return rows.map((r) => ({
      userId: r.user_id,
      fullName: r.full_name,
      phone: r.phone,
      status: r.status,
      createdAt: r.created_at,
    }));
  }
};
