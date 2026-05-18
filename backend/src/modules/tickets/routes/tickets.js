/**
 * tickets.js  —  combined router
 *
 * Legacy SPICE mock routes  (kept for backward compat)
 * +
 * New AI chatbot ticket routes
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';

// Legacy mock service (kept)
import {
    createTicket, getTicket, listTickets,
    getTicketTimeline, addComment, updateStatus,
} from '../services/jiraService.js';

// New services
import { processMessage, submitTicket, updateCollectedField } from '../services/ticketChatService.js';
import {
    getProjects, getIssueTypes, getFields, getDraft, getTicketStats, listTicketLog,
    getRules, createRule, updateRule, deleteRule, toggleRule,
} from '../services/ticketDbService.js';
import { syncJiraStructure } from '../services/jiraApiService.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025';

function getUser(req) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return { username: 'anonymous', role: 'user' };
    try {
        const d = jwt.verify(auth.split(' ')[1], JWT_SECRET);
        return { username: d.username, role: d.role };
    } catch {
        return { username: 'anonymous', role: 'user' };
    }
}

/* ══════════════════════════════════════════════════════════════
   JIRA CONFIG — projects / types / fields / sync
   ══════════════════════════════════════════════════════════════ */

// GET /api/tickets/jira/projects
router.get('/jira/projects', async (_req, res) => {
    try {
        const projects = await getProjects();
        res.json({ projects });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/tickets/jira/types/:projectKey
router.get('/jira/types/:projectKey', async (req, res) => {
    try {
        const types = await getIssueTypes(req.params.projectKey);
        res.json({ types });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/tickets/jira/fields/:projectKey/:typeId
router.get('/jira/fields/:projectKey/:typeId', async (req, res) => {
    try {
        const fields = await getFields(req.params.projectKey, req.params.typeId);
        res.json({ fields });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ══════════════════════════════════════════════════════════════
   RULES ENGINE ROUTES
   ══════════════════════════════════════════════════════════════ */

// GET /api/tickets/rules
router.get('/rules', async (_req, res) => {
    try { res.json({ rules: await getRules() }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/tickets/rules
router.post('/rules', async (req, res) => {
    try { res.status(201).json({ rule: await createRule(req.body) }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/tickets/rules/:id
router.put('/rules/:id', async (req, res) => {
    try { res.json({ rule: await updateRule(req.params.id, req.body) }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/tickets/rules/:id/toggle
router.patch('/rules/:id/toggle', async (req, res) => {
    try { res.json({ rule: await toggleRule(req.params.id, req.body.is_active) }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/tickets/rules/:id
router.delete('/rules/:id', async (req, res) => {
    try { await deleteRule(req.params.id); res.json({ ok: true }); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/tickets/jira/sync  — pull live structure from Jira API
router.post('/jira/sync', async (_req, res) => {
    try {
        const result = await syncJiraStructure();
        if (!result.ok) return res.status(400).json({ error: result.error });
        res.json({ message: `Synced ${result.projectsSynced} projects from Jira`, ...result });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ══════════════════════════════════════════════════════════════
   DASHBOARD STATS
   ══════════════════════════════════════════════════════════════ */

// GET /api/tickets/stats
router.get('/stats', async (_req, res) => {
    try {
        const stats = await getTicketStats();
        res.json({ stats });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ══════════════════════════════════════════════════════════════
   TICKET HISTORY (from DB log)
   ══════════════════════════════════════════════════════════════ */

// GET /api/tickets/history
router.get('/history', async (req, res) => {
    try {
        const limit   = parseInt(req.query.limit) || 50;
        const tickets = await listTicketLog(limit);
        res.json({ tickets });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ══════════════════════════════════════════════════════════════
   AI CHAT — ticket creation flow
   ══════════════════════════════════════════════════════════════ */

// POST /api/tickets/chat/start  — fresh session
router.post('/chat/start', async (req, res) => {
    try {
        const { username } = getUser(req);
        const sessionId    = `${username}-${Date.now()}`;
        const { message }  = req.body;
        const response     = await processMessage(sessionId, message || 'raise ticket', username);
        res.json({ sessionId, ...response });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/tickets/chat/:sessionId/message
router.post('/chat/:sessionId/message', async (req, res) => {
    try {
        const { username }  = getUser(req);
        const { message }   = req.body;
        if (!message?.trim()) return res.status(400).json({ error: 'message is required' });
        const response = await processMessage(req.params.sessionId, message, username);
        res.json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/tickets/chat/:sessionId  — get draft state
router.get('/chat/:sessionId', async (req, res) => {
    try {
        const draft = await getDraft(req.params.sessionId);
        if (!draft) return res.status(404).json({ error: 'Session not found' });
        res.json({ draft });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/tickets/chat/:sessionId/field  — edit a collected field from review screen
router.put('/chat/:sessionId/field', async (req, res) => {
    try {
        const { fieldKey, value, display } = req.body;
        if (!fieldKey) return res.status(400).json({ error: 'fieldKey required' });
        const fields = await updateCollectedField(req.params.sessionId, fieldKey, value, display);
        res.json({ fields });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/tickets/chat/:sessionId/submit  — create ticket in Jira
router.post('/chat/:sessionId/submit', async (req, res) => {
    try {
        const { username }  = getUser(req);
        const result        = await submitTicket(req.params.sessionId, username);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ══════════════════════════════════════════════════════════════
   LEGACY SPICE MOCK ROUTES  (kept unchanged)
   ══════════════════════════════════════════════════════════════ */

router.get('/', (req, res) => {
    const { username, role } = getUser(req);
    res.json({ tickets: listTickets(username, role) });
});

router.post('/', (req, res) => {
    const { username }                     = getUser(req);
    const { summary, description, type, priority } = req.body;
    if (!summary) return res.status(400).json({ error: 'Summary is required.' });
    res.status(201).json({ ticket: createTicket({ summary, description, type, priority, createdBy: username }) });
});

router.get('/:id', (req, res) => {
    // Don't match sub-routes like /stats, /history, /jira/*, /chat/*
    if (['stats','history','jira','chat'].includes(req.params.id)) return res.status(404).end();
    const ticket = getTicket(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    res.json({ ticket });
});

router.get('/:id/timeline', (req, res) => {
    const timeline = getTicketTimeline(req.params.id);
    if (!timeline) return res.status(404).json({ error: 'Ticket not found.' });
    res.json(timeline);
});

router.post('/:id/comments', (req, res) => {
    const { username } = getUser(req);
    const { text }     = req.body;
    if (!text) return res.status(400).json({ error: 'Comment text is required.' });
    const comment = addComment(req.params.id, username, text);
    if (!comment) return res.status(404).json({ error: 'Ticket not found.' });
    res.status(201).json({ comment });
});

router.patch('/:id/status', (req, res) => {
    const { username }    = getUser(req);
    const { status, note } = req.body;
    if (!status) return res.status(400).json({ error: 'Status is required.' });
    const ticket = updateStatus(req.params.id, status, username, note);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found or invalid status.' });
    res.json({ ticket });
});

export default router;
