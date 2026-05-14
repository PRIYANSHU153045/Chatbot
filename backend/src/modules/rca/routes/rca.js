import express from 'express';
import * as rcaController from '../controllers/rcaController.js';

const router = express.Router();

// ── Dashboard Metrics ─────────────────────────────────────────────
router.get('/dashboard', rcaController.getDashboardMetrics);

// ── List / Filter ─────────────────────────────────────────────────
router.get('/', rcaController.getAllRca);

// ── Get single ────────────────────────────────────────────────────
router.get('/:id', rcaController.getRcaById);

// ── Create ────────────────────────────────────────────────────────
router.post('/', rcaController.createRca);

// ── Update ────────────────────────────────────────────────────────
router.put('/:id', rcaController.updateRca);

// ── Submit for Approval ───────────────────────────────────────────
router.post('/:id/submit', rcaController.submitRca);

// ── Approve ───────────────────────────────────────────────────────
router.post('/:id/approve', rcaController.approveRca);

// ── Reject ────────────────────────────────────────────────────────
router.post('/:id/reject', rcaController.rejectRca);

// ── Delete ────────────────────────────────────────────────────────
router.delete('/:id', rcaController.deleteRca);

// ── Comments ──────────────────────────────────────────────────────
router.get('/:id/comments', rcaController.getComments);
router.post('/:id/comments', rcaController.addComment);

export default router;
