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
import teamsRouter from './modules/roster/routes/teams.js';
import knowledgeRouter from './modules/admin/routes/knowledge.js';
import rcaRouter from './modules/rca/routes/rca.js';
import dynatraceRouter from './modules/automation/routes/dynatrace.js';
import usersRouter from './modules/admin/routes/users.js';
import pool from './common/database/db.js';
import { initRosterTable, initTeamsTable } from './modules/roster/database/schema.js';
import { initRcaTable } from './modules/rca/database/schema.js';
import { initTicketTables } from './modules/tickets/database/schema.js';
import { initKnowledgeTables } from './modules/admin/database/schema.js';
import { initUserTables } from './modules/admin/database/userSchema.js';
import { logger } from './common/services/logger.js';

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
app.use('/api/teams', teamsRouter);
app.use('/api/rca', rcaRouter);
app.use('/api/knowledge', knowledgeRouter);
app.use('/api/dynatrace', dynatraceRouter);
app.use('/api/users',     usersRouter);

// ── Request logger ────────────────────────────────────────────────────────────
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  logger.error(err.message, { stack: err.stack });
  res.status(500).json({ error: err.message });
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function start() {
  await initKnowledgeTables();
  await initRosterTable();
  await initTeamsTable();
  await initRcaTable();
  await initTicketTables();
  await initUserTables();
  app.listen(PORT, () => {
    logger.info(`API started`, { port: PORT, env: process.env.NODE_ENV || 'development' });
    process.stdout.write(`\n🚀 ICICI Lombard Infra Assistant API → http://localhost:${PORT}\n`);
  });
}
start();
