import jwt from 'jsonwebtoken';
import Tesseract from 'tesseract.js';
import fs from 'fs';
import { generateEmbedding } from '../../admin/services/embeddingService.js';
import { similaritySearch } from '../../admin/services/vectorSearchService.js';
import { buildPrompt } from '../services/promptService.js';
import { askOllama } from '../services/llmService.js';
import memoryCache from '../../../common/services/memoryService.js';
import { detectIntent, getSuggestedActions } from '../services/intentService.js';

export const handleChat = async (req, res, next) => {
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

            if (matchedRule.required_fields && matchedRule.required_fields.length > 0) {
                answerText += '\n\nRequired details:\n' + matchedRule.required_fields.map(f => `- ${f}`).join('\n');
            }

            let buttons = [];
            if (matchedRule.ticket_url && matchedRule.type === 'ticket_link') {
                buttons.push({
                    text: `Open ${matchedRule.intent.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Ticket`,
                    url: matchedRule.ticket_url,
                    style: 'primary'
                });
            }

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

            const suggestions = getSuggestedActions(fullMessageToProcess, matchedRule);

            return res.json({
                answer: answerText,
                sources: [],
                buttons: buttons,
                suggestions: suggestions
            });
        }

        // STEP 2: RAG Pipeline
        let queryEmbedding = null;
        if (fullMessageToProcess) {
            queryEmbedding = await generateEmbedding(fullMessageToProcess);
        }

        // STEP 3: Vector similarity search
        let chunks = [];
        if (queryEmbedding && queryEmbedding.length > 0) {
            chunks = await similaritySearch(queryEmbedding, 10);
        }

        if (chunks.length === 0 && !fullMessageToProcess) {
            return res.json({
                answer: "I don't have information on that topic in the current documentation. Please contact the IT Support Team at helpdesk@icicilombard.com or call the IT Helpdesk at extension 1800.",
                sources: [],
                suggestions: []
            });
        }

        // STEP 4: Session ID
        let sessionId = 'anonymous';
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const token = authHeader.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025');
                sessionId = decoded.username || 'anonymous';
            } catch (e) {}
        }

        const historyBlock = memoryCache.getFormattedHistory(sessionId);
        const prompt = buildPrompt(fullMessageToProcess, chunks, historyBlock);
        const answer = await askOllama(prompt);

        memoryCache.saveContext(sessionId, message.trim(), answer);

        const sources = chunks.map((c) => ({
            filename: c.filename,
            chunkIndex: c.chunk_index,
            distance: parseFloat(c.distance).toFixed(4),
            preview: c.chunk_text.slice(0, 120) + '...',
        }));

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
};
