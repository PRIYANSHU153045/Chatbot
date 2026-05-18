import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { listUsers, getUser, createUser, updateUser, deleteUser, toggleUser, resetPassword, getUserStats } from '../services/userService.js';

const router     = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025';

function requireAuth(req, res, next) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    try {
        req.user = jwt.verify(auth.split(' ')[1], JWT_SECRET);
        next();
    } catch { res.status(401).json({ error: 'Invalid token' }); }
}

function requireAdmin(req, res, next) {
    if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
}

// GET /api/users/stats
router.get('/stats', requireAuth, async (_req, res) => {
    try { res.json(await getUserStats()); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/users
router.get('/', requireAuth, async (req, res) => {
    try {
        const { role, search, active } = req.query;
        const users = await listUsers({
            role,
            search,
            active: active !== undefined ? active === 'true' : undefined,
        });
        res.json({ users });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/users/:id
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const user = await getUser(parseInt(req.params.id));
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ user });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/users  — admin only
router.post('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const user = await createUser({ ...req.body, created_by: req.user.username });
        res.status(201).json({ user });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// PUT /api/users/:id  — admin only
router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const user = await updateUser(parseInt(req.params.id), req.body);
        res.json({ user });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// PATCH /api/users/:id/toggle  — admin only
router.patch('/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
    try {
        const user = await toggleUser(parseInt(req.params.id), req.body.is_active);
        res.json({ user });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// PATCH /api/users/:id/password  — admin only
router.patch('/:id/password', requireAuth, requireAdmin, async (req, res) => {
    try {
        await resetPassword(parseInt(req.params.id), req.body.password);
        res.json({ ok: true });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// DELETE /api/users/:id  — admin only
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        await deleteUser(parseInt(req.params.id));
        res.json({ ok: true });
    } catch (err) { res.status(400).json({ error: err.message }); }
});

export default router;
