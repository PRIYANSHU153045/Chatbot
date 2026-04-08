import { Router } from 'express';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import Tesseract from 'tesseract.js';
import { generateEmbedding } from '../services/embeddingService.js';
import { similaritySearch } from '../services/vectorSearchService.js';
import { buildPrompt } from '../services/promptService.js';
import { askOllama } from '../services/llmService.js';
import memoryCache from '../services/memoryService.js';
import { detectIntent, getSuggestedActions } from '../services/intentService.js';
import fs from 'fs';

const router = Router();
const upload = multer({ dest: 'uploads/' });

/**
 * POST /api/chat
 * Body (FormData): { message?: string, files?: File[] }
 * Returns: { answer: string, sources: Array, buttons: Array, suggestions: Array }
 */
router.post('/', upload.array('files'), async (req, res, next) => {
    try {
        const message = req.body.message || '';
        const files = req.files || [];

        // 1. Process Images with Tesseract OCR
        let imageText = '';
        if (files && files.length > 0) {
            for (const file of files) {
                try {
                    console.log(`[Chat] Running OCR on uploaded file: ${file.originalname}`);
                    if (file.originalname.match(/\.(jpg|jpeg|png|gif|bmp|webp)$/i)) {
                        const { data: { text } } = await Tesseract.recognize(
                            file.path,
                            'eng'
                        );
                        if (text.trim()) {
                            imageText += `\n[Text extracted from image ${file.originalname}]:\n${text}\n`;
                        }
                    } else {
                        console.log(`[Chat] Skipping OCR for non-image file: ${file.originalname}`);
                    }
                    fs.promises.unlink(file.path).catch(console.error);
                } catch (err) {
                    console.error(`[Chat] Failed to extract text from ${file.originalname}:`, err.message);
                }
            }
        }

        const fullMessageToProcess = `${message}\n${imageText}`.trim();

        if (!fullMessageToProcess && files.length === 0) {
            return res.status(400).json({ error: 'message or valid files are required.' });
        }

        console.log(`\n[Chat] User message: "${message.substring(0, 50)}..." | Files: ${files.length} | OCR Text Length: ${imageText.length}`);

        // --- STEP 1: CHECK RULE ENGINE (Intent Detection with LLM fallback) ---
        const matchedRule = await detectIntent(fullMessageToProcess);
        if (matchedRule) {
            console.log(`[Chat] Rule Match Detected: ${matchedRule.intent}`);
            let answerText = matchedRule.response;

            // Include required fields in response if present
            if (matchedRule.required_fields && matchedRule.required_fields.length > 0) {
                answerText += '\n\nRequired details:\n' + matchedRule.required_fields.map(f => `- ${f}`).join('\n');
            }

            let buttons = [];

            // Add Default Ticket URL if present
            if (matchedRule.ticket_url && matchedRule.type === 'ticket_link') {
                buttons.push({
                    text: `Open ${matchedRule.intent.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Ticket`,
                    url: matchedRule.ticket_url,
                    style: 'primary'
                });
            }

            // Add Branching Options if present
            if (matchedRule.options && matchedRule.options.length > 0) {
                matchedRule.options.forEach(opt => {
                    buttons.push({
                        text: opt.text,
                        action: 'BRANCH_RESPONSE',
                        nestedAnswer: opt.answer,
                        nestedTicketUrl: opt.ticket_url,
                        style: 'secondary'
                    });
                });
            }

            // Auto-suggestions for rule matches
            const suggestions = getSuggestedActions(fullMessageToProcess, matchedRule);

            return res.json({
                answer: answerText,
                sources: [],
                buttons: buttons,
                suggestions: suggestions
            });
        }
        // ------------------------------------------------

        // STEP 2: RAG Pipeline — Embed the combined query
        let queryEmbedding = null;
        if (fullMessageToProcess) {
            queryEmbedding = await generateEmbedding(fullMessageToProcess);
            console.log(`[Chat] Embedding generated: ${queryEmbedding ? queryEmbedding.length + ' dims' : 'NULL/FALSY'}`);
        }

        // STEP 3: Vector similarity search
        let chunks = [];
        if (queryEmbedding && queryEmbedding.length > 0) {
            const rawChunks = await similaritySearch(queryEmbedding, 10);
            chunks = rawChunks;
            console.log(`[Chat] Using top ${chunks.length} chunks from vector search.`);
        } else {
            console.log('[Chat] queryEmbedding is empty/falsy — skipping vector search!');
        }

        // Fallback constraint
        if (chunks.length === 0 && !fullMessageToProcess) {
            console.log('[Chat] FALLBACK TRIGGERED — chunks empty and no prompt text.');
            return res.json({
                answer: "I don't have information on that topic in the current documentation. Please contact the IT Support Team at helpdesk@icicilombard.com or call the IT Helpdesk at extension 1800.",
                sources: [],
                suggestions: [
                    { text: '🎟 Raise a Ticket', action: 'START_TICKETING', style: 'secondary' },
                    { text: '📞 Contact Support', action: 'CONTACT_SUPPORT', style: 'ghost' }
                ]
            });
        }

        // STEP 4: Extract JWT token for session
        let sessionId = 'anonymous';
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const token = authHeader.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025');
                sessionId = decoded.username || 'anonymous';
            } catch (e) {
                console.warn('[Chat] Invalid token for session ID, using anonymous');
            }
        }

        const historyBlock = memoryCache.getFormattedHistory(sessionId);

        // STEP 5: Build the RAG prompt
        const prompt = buildPrompt(fullMessageToProcess, chunks, historyBlock);

        // STEP 6: Ask the LLM
        const answer = await askOllama(prompt);

        console.log(`[Chat] Answer: ${answer.slice(0, 100)}...`);

        memoryCache.saveContext(sessionId, message.trim(), answer);

        // STEP 7: Return answer + sources + auto-suggestions
        const sources = chunks.map((c) => ({
            filename: c.filename,
            chunkIndex: c.chunk_index,
            distance: parseFloat(c.distance).toFixed(4),
            preview: c.chunk_text.slice(0, 120) + '...',
        }));

        // Auto-suggestions based on query context
        const suggestions = getSuggestedActions(fullMessageToProcess, null);

        res.json({
            answer: answer,
            sources,
            buttons: [],
            suggestions: suggestions
        });
    } catch (err) {
        next(err);
    }
});

export default router;
