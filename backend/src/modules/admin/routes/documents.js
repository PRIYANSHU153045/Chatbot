import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { requireAuth, requireAdmin } from '../../../common/middleware/auth.js';
import pool from '../../../common/database/db.js';
import { ingestDocuments } from '../../../../scripts/ingest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOCS_DIR = path.resolve(__dirname, '../../../../documents');

const router = Router();

// ── Multer setup ──────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
    destination: async (_req, _file, cb) => {
        await fs.mkdir(DOCS_DIR, { recursive: true });
        cb(null, DOCS_DIR);
    },
    filename: (_req, file, cb) => {
        // Sanitize and keep original name
        const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, safe);
    },
});

const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'text/x-markdown',
];

const upload = multer({
    storage,
    fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const allowed = ['.pdf', '.docx', '.txt', '.md'];
        if (allowed.includes(ext) || allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`Unsupported file type: ${ext}. Allowed: PDF, DOCX, TXT, MD`));
        }
    },
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

// ── GET /api/documents — list all uploaded docs with chunk stats ──────────────
router.get('/', requireAuth, async (_req, res, next) => {
    try {
        // Get files from disk
        const files = await fs.readdir(DOCS_DIR).catch(() => []);

        // Get chunk counts from DB
        const dbResult = await pool.query(
            `SELECT filename, COUNT(*) AS chunks, MAX(created_at) AS ingested_at
       FROM documents GROUP BY filename`
        );
        const dbMap = {};
        dbResult.rows.forEach((r) => { dbMap[r.filename] = r; });

        const docs = files
            .filter((f) => ['.pdf', '.docx', '.txt', '.md'].includes(path.extname(f).toLowerCase()))
            .map((f) => ({
                filename: f,
                chunks: dbMap[f]?.chunks ?? 0,
                ingested: !!dbMap[f],
                ingestedAt: dbMap[f]?.ingested_at ?? null,
            }));

        res.json({ documents: docs });
    } catch (err) {
        next(err);
    }
});

// ── POST /api/documents/upload — admin uploads a file ────────────────────────
router.post('/upload', requireAuth, requireAdmin, upload.single('file'), async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file provided.' });
        console.log(`[Documents] Uploaded: ${req.file.filename}`);
        res.json({ success: true, filename: req.file.filename, message: 'File uploaded. Run ingestion to index it.' });
    } catch (err) {
        next(err);
    }
});

// ── POST /api/documents/ingest — admin triggers ingestion ────────────────────
router.post('/ingest', requireAuth, requireAdmin, async (_req, res, next) => {
    try {
        const result = await ingestDocuments();
        res.json({ success: true, ...result });
    } catch (err) {
        next(err);
    }
});

// ── DELETE /api/documents/:filename — admin deletes a doc ────────────────────
router.delete('/:filename', requireAuth, requireAdmin, async (req, res, next) => {
    try {
        const filename = req.params.filename;
        const filePath = path.join(DOCS_DIR, filename);

        // Remove from disk
        await fs.unlink(filePath).catch(() => { });
        // Remove from DB
        await pool.query('DELETE FROM documents WHERE filename = $1', [filename]);

        console.log(`[Documents] Deleted: ${filename}`);
        res.json({ success: true, message: `${filename} deleted.` });
    } catch (err) {
        next(err);
    }
});

export default router;
