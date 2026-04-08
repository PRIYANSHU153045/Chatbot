/**
 * intentService.js
 * Encapsulates all intent detection logic:
 * 1. Keyword-based matching (fast, deterministic)
 * 2. LLM-based classification fallback (smart, flexible)
 * 3. Auto-suggestion generation
 */

import fs from 'fs';
import path from 'path';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

/**
 * Load rules from disk (hot-reloadable).
 */
export function loadRules() {
    try {
        const rulesPath = path.join(process.cwd(), 'rules.json');
        const rulesRaw = fs.readFileSync(rulesPath, 'utf-8');
        return JSON.parse(rulesRaw);
    } catch (e) {
        console.error('[Intent] Failed to read rules.json:', e.message);
        return [];
    }
}

/**
 * Keyword-based intent detection with enabled filter and priority sort.
 * @param {string} text - user message
 * @param {Array} rules - rules array (optional, loads from disk if not provided)
 * @returns {object|null} matched rule or null
 */
export function detectByKeywords(text, rules = null) {
    if (!text) return null;
    const lowerText = text.toLowerCase();
    const allRules = rules || loadRules();

    // Filter enabled rules and sort by priority (higher first)
    const activeRules = allRules
        .filter(r => r.enabled !== false)
        .sort((a, b) => (b.priority || 0) - (a.priority || 0));

    for (const rule of activeRules) {
        if (rule.keywords && rule.keywords.some(kw => lowerText.includes(kw.toLowerCase()))) {
            return rule;
        }
    }
    return null;
}

/**
 * LLM-based intent classification using Groq.
 * Only called when keyword matching fails.
 * @param {string} text - user message
 * @param {Array} rules - rules array
 * @returns {Promise<object|null>} matched rule or null
 */
export async function detectByLLM(text, rules = null) {
    if (!GROQ_API_KEY || !text) return null;

    const allRules = rules || loadRules();
    const activeRules = allRules.filter(r => r.enabled !== false);

    if (activeRules.length === 0) return null;

    const intentList = activeRules.map(r => `- ${r.intent}: ${r.keywords.slice(0, 3).join(', ')}`).join('\n');

    const prompt = `You are an intent classifier for an IT helpdesk. Classify the user's message into ONE of these intents, or respond "NONE" if no intent matches.

Available intents:
${intentList}

User message: "${text}"

Respond with ONLY the intent name (e.g., "database_request") or "NONE". No explanation.`;

    try {
        const groq = new Groq({ apiKey: GROQ_API_KEY });
        const completion = await groq.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: GROQ_MODEL,
            temperature: 0.1,
            max_tokens: 50,
        });

        const result = completion.choices[0]?.message?.content?.trim().toLowerCase();
        if (!result || result === 'none') return null;

        // Find the matching rule by intent name
        const matched = activeRules.find(r => r.intent.toLowerCase() === result);
        return matched || null;
    } catch (err) {
        console.error('[Intent] LLM classification error:', err.message);
        return null;
    }
}

/**
 * Full intent detection pipeline: keywords first, then LLM fallback.
 * @param {string} text - user message
 * @returns {Promise<object|null>} matched rule or null
 */
export async function detectIntent(text) {
    const rules = loadRules();

    // Step 1: Fast keyword match
    const keywordMatch = detectByKeywords(text, rules);
    if (keywordMatch) {
        console.log(`[Intent] Keyword match: ${keywordMatch.intent}`);
        return keywordMatch;
    }

    // Step 2: LLM fallback (slower but smarter)
    const llmMatch = await detectByLLM(text, rules);
    if (llmMatch) {
        console.log(`[Intent] LLM match: ${llmMatch.intent}`);
        return llmMatch;
    }

    return null;
}

/**
 * Generate contextual follow-up action suggestions after a response.
 * @param {string} userQuery - the original user question
 * @param {object|null} matchedRule - the rule that was matched (if any)
 * @returns {Array} array of suggestion button objects
 */
export function getSuggestedActions(userQuery, matchedRule) {
    const suggestions = [];
    const lowerQuery = (userQuery || '').toLowerCase();

    if (matchedRule) {
        // Rule matched — suggest related actions
        if (matchedRule.type === 'ticket_link') {
            suggestions.push({ text: '📋 View Related SOPs', action: 'VIEW_SOP', style: 'secondary' });
            suggestions.push({ text: '📞 Contact Support', action: 'CONTACT_SUPPORT', style: 'ghost' });
        } else if (matchedRule.type === 'guidance') {
            suggestions.push({ text: '🎟 Raise a Ticket', action: 'START_TICKETING', style: 'secondary' });
            suggestions.push({ text: '📋 View Runbooks', action: 'VIEW_RUNBOOKS', style: 'ghost' });
        }
    } else {
        // RAG response — suggest generic follow-ups
        suggestions.push({ text: '🎟 Raise a Ticket', action: 'START_TICKETING', style: 'secondary' });
        suggestions.push({ text: '📞 Contact Support', action: 'CONTACT_SUPPORT', style: 'ghost' });

        // Context-specific suggestions
        if (lowerQuery.includes('error') || lowerQuery.includes('fail') || lowerQuery.includes('down') || lowerQuery.includes('crash')) {
            suggestions.unshift({ text: '🚨 Report Incident', action: 'SEND_PROMPT', payload: 'I want to report a system outage', style: 'primary' });
        }
        if (lowerQuery.includes('access') || lowerQuery.includes('permission')) {
            suggestions.unshift({ text: '🔐 Request Access', action: 'SEND_PROMPT', payload: 'I need access to a system', style: 'primary' });
        }
    }

    return suggestions;
}
