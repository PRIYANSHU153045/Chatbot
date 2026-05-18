import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { processMessage, getStatus } from '../services/dynatraceChatService.js';
import { getProblems, getEntities, getSLOs, getEvents, getMetrics, isConfigured } from '../services/dynatraceService.js';

const router     = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025';

function getUser(req) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return 'anonymous';
    try {
        return jwt.verify(auth.split(' ')[1], JWT_SECRET).username;
    } catch {
        return 'anonymous';
    }
}

/* ── Status ─────────────────────────────────────────────── */
// GET /api/dynatrace/status
router.get('/status', async (_req, res) => {
    try { res.json(await getStatus()); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

/* ── AI Chat ─────────────────────────────────────────────── */
// POST /api/dynatrace/chat
router.post('/chat', async (req, res) => {
    try {
        const username  = getUser(req);
        const { message, sessionId, provider } = req.body;
        if (!message?.trim()) return res.status(400).json({ error: 'message is required' });
        const sid    = sessionId || `${username}-${Date.now()}`;
        const result = await processMessage(sid, message, username, provider);
        res.json({ sessionId: sid, ...result });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

/* ── Direct data endpoints ───────────────────────────────── */
// GET /api/dynatrace/problems
router.get('/problems', async (req, res) => {
    try {
        const problems = await getProblems({
            status: req.query.status || 'OPEN',
            limit:  parseInt(req.query.limit) || 10,
        });
        res.json({ problems, configured: isConfigured() });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/dynatrace/entities
router.get('/entities', async (req, res) => {
    try {
        const entities = await getEntities({
            type:  req.query.type,
            limit: parseInt(req.query.limit) || 20,
        });
        res.json({ entities, configured: isConfigured() });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/dynatrace/metrics
router.get('/metrics', async (req, res) => {
    try {
        const selector = req.query.selector || 'builtin:host.cpu.usage';
        const metrics  = await getMetrics(selector, req.query.from || 'now-2h');
        res.json({ metrics, configured: isConfigured() });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/dynatrace/slo
router.get('/slo', async (_req, res) => {
    try {
        res.json({ slo: await getSLOs(), configured: isConfigured() });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/dynatrace/events
router.get('/events', async (_req, res) => {
    try {
        res.json({ events: await getEvents({ limit: 20 }), configured: isConfigured() });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
