import { Router } from 'express';
import multer from 'multer';
import { handleChat } from '../controllers/chatController.js';

const router = Router();
const upload = multer({ dest: 'uploads/' });

/**
 * POST /api/chat
 * Body (FormData): { message?: string, files?: File[] }
 * Returns: { answer: string, sources: Array, buttons: Array, suggestions: Array }
 */
router.post('/', upload.array('files'), handleChat);

export default router;
