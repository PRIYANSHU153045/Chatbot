/**
 * aiService.js
 * Supports both Google Gemini and Ollama (Gemma / any local model).
 * Switch via env var: AI_PROVIDER=gemini | ollama
 *
 * Required env vars:
 *   AI_PROVIDER=gemini          # or 'ollama'
 *   GEMINI_API_KEY=...          # if using Gemini
 *   GEMINI_MODEL=gemini-1.5-flash   # optional, default shown
 *   OLLAMA_BASE_URL=http://localhost:11434  # if using Ollama
 *   OLLAMA_MODEL=gemma3:8b      # or gemma2:8b, llama3, etc.
 */

import axios from 'axios';

const PROVIDER   = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MDL = process.env.GEMINI_MODEL   || 'gemini-1.5-flash';
const OLLAMA_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MDL = process.env.OLLAMA_MODEL    || 'gemma3:8b';

/* ── Shared JSON cleaner ────────────────────────────────────── */
function parseJSON(raw) {
    try {
        const cleaned = raw
            .replace(/```json\s*/gi, '')
            .replace(/```\s*/gi, '')
            .trim();
        return JSON.parse(cleaned);
    } catch {
        // try to extract first JSON object in text
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
            try { return JSON.parse(match[0]); } catch { /* fall */ }
        }
        return null;
    }
}

/* ── Gemini call ────────────────────────────────────────────── */
async function callGemini(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MDL}:generateContent?key=${GEMINI_KEY}`;
    const body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 300 },
    };
    const res  = await axios.post(url, body, { timeout: 15000 });
    return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
}

/* ── Ollama call ────────────────────────────────────────────── */
async function callOllama(prompt) {
    const res = await axios.post(`${OLLAMA_URL}/api/generate`, {
        model:   OLLAMA_MDL,
        prompt,
        stream:  false,
        format:  'json',
        options: { temperature: 0.1, num_predict: 300 },
    }, { timeout: 60000 });
    return res.data?.response || '{}';
}

/* ── Generic AI call ────────────────────────────────────────── */
async function callAI(prompt) {
    try {
        if (PROVIDER === 'ollama') return await callOllama(prompt);
        return await callGemini(prompt);
    } catch (err) {
        console.error(`[AI:${PROVIDER}] Error:`, err.message);
        return '{}';
    }
}

/* ══════════════════════════════════════════════════════════════
   PUBLIC API
   ══════════════════════════════════════════════════════════════ */

/**
 * Detect if user wants to raise a ticket and extract intent details.
 * Returns: { wants_ticket, urgency, category_hint, extracted_summary }
 */
export async function detectTicketIntent(message) {
    const prompt = `You are an ICICI Lombard IT helpdesk assistant.
Determine if the user wants to raise an IT / infrastructure support ticket.

User message: "${message}"

Respond ONLY with valid JSON (no markdown):
{
  "wants_ticket": true,
  "urgency": "critical",
  "category_hint": "infra",
  "extracted_summary": "one-line summary of the issue"
}

urgency values: low | medium | high | critical
category_hint values: infra | network | database | security | access | cloud | other | null`;

    const raw    = await callAI(prompt);
    const parsed = parseJSON(raw);
    return parsed || { wants_ticket: false, urgency: 'medium', category_hint: null, extracted_summary: null };
}

/**
 * Extract the value for a specific Jira field from the user's message.
 * Returns: { value, display_value, confidence, needs_clarification }
 */
export async function extractFieldValue(fieldName, fieldType, options, userMessage) {
    const optStr = options.length > 0
        ? `Allowed values (use EXACT name): ${options.map(o => o.name).join(', ')}`
        : 'This is a free-text field — extract the users answer directly.';

    const prompt = `You are a Jira ticket assistant.
Extract the value for the Jira field "${fieldName}" from the user's message.
Field type: ${fieldType}
${optStr}

User message: "${userMessage}"

Respond ONLY with valid JSON (no markdown):
{
  "value": "extracted value exactly matching an allowed value, or the free text, or null if unclear",
  "display_value": "human-readable version",
  "confidence": 0.9,
  "needs_clarification": null
}

If the message is unclear or doesn't answer the field, set value to null and set needs_clarification to a short question.`;

    const raw    = await callAI(prompt);
    const parsed = parseJSON(raw);
    return parsed || { value: null, display_value: null, confidence: 0, needs_clarification: 'Could not understand. Please try again.' };
}

/**
 * Match free-text project/type selection against a list of names.
 * Returns: { matched_name, confidence }
 */
export async function matchFromList(userMessage, options) {
    const prompt = `Match the user's message to one of these options:
Options: ${options.join(', ')}
User said: "${userMessage}"

Respond ONLY with valid JSON:
{
  "matched_name": "exact option name or null",
  "confidence": 0.9
}`;

    const raw    = await callAI(prompt);
    const parsed = parseJSON(raw);
    return parsed || { matched_name: null, confidence: 0 };
}

export default { detectTicketIntent, extractFieldValue, matchFromList };
