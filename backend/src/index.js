import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

import chatRouter from './modules/chatbot/routes/chat.js';
import ingestRouter from './modules/admin/routes/ingest.js';
import authRouter from './modules/auth/routes/auth.js';
import documentsRouter from './modules/admin/routes/documents.js';
import adminRouter from './modules/admin/routes/admin.js';
import ticketsRouter from './modules/tickets/routes/tickets.js';
import automationRouter from './modules/automation/routes/automation.js';
import rosterRouter from './modules/roster/routes/roster.js';
import knowledgeRouter from './modules/admin/routes/knowledge.js';
import rcaRouter from './modules/rca/routes/rca.js';
import pool from './common/database/db.js';
import { initRosterTable } from './modules/roster/services/rosterService.js';
import { initRcaTable } from './modules/rca/services/rcaService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
);

// ── DEBUG: check how many docs are in the DB ──────────────────────────────────
app.get('/api/debug/db', async (_req, res) => {
  const total = await pool.query('SELECT COUNT(*) as cnt FROM documents');
  const byFile = await pool.query(
    'SELECT filename, COUNT(*) as chunks FROM documents GROUP BY filename ORDER BY filename'
  );
  res.json({ totalRows: total.rows[0].cnt, byFile: byFile.rows });
});

app.use('/api/auth', authRouter);
app.use('/api/chat', chatRouter);
app.use('/api/ingest', ingestRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/automation', automationRouter);
app.use('/api/roster', rosterRouter);
app.use('/api/rca', rcaRouter);
app.use('/api/knowledge', knowledgeRouter);

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: err.message });
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function start() {
  await initRosterTable();
  await initRcaTable();
  app.listen(PORT, () => {
    console.log(`\n🚀 ICICI Lombard Infra Assistant API → http://localhost:${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/api/health`);
    console.log(`   Routes: /api/chat, /api/tickets, /api/automation, /api/roster\n`);
  });
}
start();
