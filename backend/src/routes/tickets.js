/**
 * tickets.js
 * Spice Jira ticket management routes.
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { createTicket, getTicket, listTickets, getTicketTimeline, addComment, updateStatus } from '../services/jiraService.js';

const router = Router();

function getUserFromToken(req) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return { username: 'anonymous', role: 'user' };
    try {
        const decoded = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025');
        return { username: decoded.username, role: decoded.role };
    } catch {
        return { username: 'anonymous', role: 'user' };
    }
}

// GET /api/tickets — List tickets
router.get('/', (req, res) => {
    const { username, role } = getUserFromToken(req);
    const tickets = listTickets(username, role);
    res.json({ tickets });
});

// POST /api/tickets — Create a ticket
router.post('/', (req, res) => {
    const { username } = getUserFromToken(req);
    const { summary, description, type, priority } = req.body;

    if (!summary) {
        return res.status(400).json({ error: 'Summary is required.' });
    }

    const ticket = createTicket({ summary, description, type, priority, createdBy: username });
    res.status(201).json({ ticket });
});

// GET /api/tickets/:id — Get ticket details
router.get('/:id', (req, res) => {
    const ticket = getTicket(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    res.json({ ticket });
});

// GET /api/tickets/:id/timeline — Get full lifecycle timeline
router.get('/:id/timeline', (req, res) => {
    const timeline = getTicketTimeline(req.params.id);
    if (!timeline) return res.status(404).json({ error: 'Ticket not found.' });
    res.json(timeline);
});

// POST /api/tickets/:id/comments — Add comment
router.post('/:id/comments', (req, res) => {
    const { username } = getUserFromToken(req);
    const { text } = req.body;

    if (!text) return res.status(400).json({ error: 'Comment text is required.' });

    const comment = addComment(req.params.id, username, text);
    if (!comment) return res.status(404).json({ error: 'Ticket not found.' });
    res.status(201).json({ comment });
});

// PATCH /api/tickets/:id/status — Update status (admin/demo)
router.patch('/:id/status', (req, res) => {
    const { username } = getUserFromToken(req);
    const { status, note } = req.body;

    if (!status) return res.status(400).json({ error: 'Status is required.' });

    const ticket = updateStatus(req.params.id, status, username, note);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found or invalid status.' });
    res.json({ ticket });
});

export default router;
