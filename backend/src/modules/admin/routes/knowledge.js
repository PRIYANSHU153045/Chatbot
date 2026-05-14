import { Router } from 'express';
import multer from 'multer';
import * as knowledgeController from '../controllers/knowledgeController.js';

const router = Router();
const upload = multer({ dest: 'uploads/', limits: { fileSize: 50 * 1024 * 1024 } });

// GET /api/knowledge/files - List all documents
router.get('/files', knowledgeController.getAllFiles);

// POST /api/knowledge/upload - Mock ingestion upload
router.post('/upload', upload.single('file'), knowledgeController.uploadFile);

// DELETE /api/knowledge/:filename - Delete file and its vectors
router.delete('/:filename', knowledgeController.deleteFile);

export default router;
