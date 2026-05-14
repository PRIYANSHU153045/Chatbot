import * as rcaService from '../services/rcaService.js';

export const getDashboardMetrics = async (req, res) => {
    try {
        const metrics = await rcaService.getDashboardMetrics();
        res.json(metrics);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getAllRca = async (req, res) => {
    try {
        const { status, category, severity } = req.query;
        const data = await rcaService.getAllRca({ status, category, severity });
        res.json({ rcas: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getRcaById = async (req, res) => {
    try {
        const rca = await rcaService.getRcaById(req.params.id);
        if (!rca) return res.status(404).json({ error: 'RCA not found' });
        res.json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const createRca = async (req, res) => {
    try {
        const rca = await rcaService.createRca(req.body);
        res.status(201).json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateRca = async (req, res) => {
    try {
        const rca = await rcaService.updateRca(req.params.id, req.body);
        if (!rca) return res.status(404).json({ error: 'RCA not found' });
        res.json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const submitRca = async (req, res) => {
    try {
        const rca = await rcaService.submitRca(req.params.id);
        if (!rca) return res.status(404).json({ error: 'RCA not found' });
        res.json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const approveRca = async (req, res) => {
    try {
        const { approvedBy } = req.body;
        const rca = await rcaService.approveRca(req.params.id, approvedBy || 'System');
        if (!rca) return res.status(404).json({ error: 'RCA not found' });
        await rcaService.addComment(req.params.id, approvedBy || 'System', 'RCA has been approved.', 'approval');
        res.json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const rejectRca = async (req, res) => {
    try {
        const { rejectedBy, reason } = req.body;
        const rca = await rcaService.rejectRca(req.params.id, rejectedBy || 'System');
        if (!rca) return res.status(404).json({ error: 'RCA not found' });
        await rcaService.addComment(req.params.id, rejectedBy || 'System', reason || 'RCA has been rejected.', 'rejection');
        res.json(rca);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const deleteRca = async (req, res) => {
    try {
        const ok = await rcaService.deleteRca(req.params.id);
        if (!ok) return res.status(404).json({ error: 'RCA not found' });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getComments = async (req, res) => {
    try {
        const comments = await rcaService.getComments(req.params.id);
        res.json({ comments });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const addComment = async (req, res) => {
    try {
        const { author, comment, type } = req.body;
        if (!comment?.trim()) return res.status(400).json({ error: 'Comment cannot be empty' });
        const newComment = await rcaService.addComment(req.params.id, author || 'Anonymous', comment, type || 'comment');
        res.status(201).json(newComment);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
