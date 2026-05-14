import { Router } from 'express';
import { ingestDocuments } from '../../../../scripts/ingest.js';

const router = Router();

/**
 * POST /api/ingest
 * Triggers document ingestion from the documents/ folder.
 */
router.post('/', async (_req, res, next) => {
    try {
        console.log('[Ingest] Starting document ingestion via API...');
        const result = await ingestDocuments();
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

export default router;
