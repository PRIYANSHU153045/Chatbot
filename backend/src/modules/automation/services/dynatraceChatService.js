/**
 * dynatraceChatService.js
 * AI-powered chat over Dynatrace observability data.
 *
 * Flow:
 *   User message → AI selects tool → Dynatrace API called → AI summarises → reply
 *
 * AI provider switches via AI_PROVIDER env var (gemini | ollama).
 */

import axios from 'axios';
import * as dt from './dynatraceService.js';

const DEFAULT_PROVIDER = (process.env.AI_PROVIDER   || 'gemini').toLowerCase();
const GEMINI_KEY       = process.env.GEMINI_API_KEY  || '';
const GEMINI_MDL       = process.env.GEMINI_MODEL    || 'gemini-1.5-flash';
const OLLAMA_URL       = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MDL       = process.env.OLLAMA_MODEL    || 'gemma3:8b';

const sessions = new Map();

/* ── AI calls (provider passed per-call) ─────────────────────── */
async function callGemini(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MDL}:generateContent?key=${GEMINI_KEY}`;
    const res = await axios.post(url, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1500 },
    }, { timeout: 30000 });
    return res.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function callOllama(prompt) {
    const res = await axios.post(`${OLLAMA_URL}/api/generate`, {
        model: OLLAMA_MDL,
        prompt,
        stream: false,
        options: { temperature: 0.2, num_predict: 1500 },
    }, { timeout: 60000 });
    return res.data?.response || '';
}

async function callAI(prompt, provider = DEFAULT_PROVIDER) {
    try {
        if (provider === 'ollama') return await callOllama(prompt);
        return await callGemini(prompt);
    } catch (err) {
        console.error(`[DT-AI:${provider}]`, err.message);
        return '';
    }
}

function parseJSON(raw) {
    try {
        return JSON.parse(raw.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim());
    } catch {
        const m = raw.match(/\{[\s\S]*?\}/);
        if (m) { try { return JSON.parse(m[0]); } catch {} }
        return null;
    }
}

/* ── Tool selection ──────────────────────────────────────────── */
const TOOL_DESCRIPTIONS = `
Available tools:
- problems_open    : List active / open problems and incidents
- problems_all     : List all problems including resolved ones
- entities_host    : List monitored hosts and servers
- entities_service : List monitored services and microservices
- entities_process : List monitored processes
- metrics_cpu      : CPU usage metrics across hosts
- metrics_memory   : Memory usage metrics across hosts
- metrics_response : Service response time / latency metrics
- events           : Recent deployment, config change, and annotation events
- slo              : SLO / SLA compliance status and error budgets
- dql              : Execute a Dynatrace Query Language (DQL) statement (for complex queries)
- general          : Answer general Dynatrace / observability questions without calling an API
`.trim();

async function selectTool(message, history = [], provider) {
    const histCtx = history.slice(-4).map(h => `${h.role}: ${h.text}`).join('\n');

    const prompt = `You are a Dynatrace observability AI assistant. Pick the right tool for the user's question.

${TOOL_DESCRIPTIONS}

${histCtx ? `Recent conversation:\n${histCtx}\n` : ''}
User message: "${message}"

Respond ONLY with valid JSON:
{
  "tool": "problems_open",
  "dql_query": null,
  "reasoning": "one-line explanation"
}

Set dql_query only when tool is "dql". Otherwise keep it null.`;

    const raw    = await callAI(prompt, provider);
    const parsed = parseJSON(raw);
    return parsed?.tool ? parsed : { tool: 'general', dql_query: null };
}

/* ── Tool execution ──────────────────────────────────────────── */
async function runTool(tool, dqlQuery) {
    switch (tool) {
        case 'problems_open':    return { type: 'problems',  data: await dt.getProblems({ status: 'OPEN',  limit: 10 }) };
        case 'problems_all':     return { type: 'problems',  data: await dt.getProblems({ status: 'OPEN',  limit: 20 }) };
        case 'entities_host':    return { type: 'entities',  data: await dt.getEntities({ type: 'HOST' }) };
        case 'entities_service': return { type: 'entities',  data: await dt.getEntities({ type: 'SERVICE' }) };
        case 'entities_process': return { type: 'entities',  data: await dt.getEntities({ type: 'PROCESS_GROUP_INSTANCE' }) };
        case 'metrics_cpu':      return { type: 'metrics',   data: await dt.getMetrics('builtin:host.cpu.usage') };
        case 'metrics_memory':   return { type: 'metrics',   data: await dt.getMetrics('builtin:host.mem.usage') };
        case 'metrics_response': return { type: 'metrics',   data: await dt.getMetrics('builtin:service.response.time') };
        case 'events':           return { type: 'events',    data: await dt.getEvents({ limit: 15 }) };
        case 'slo':              return { type: 'slo',       data: await dt.getSLOs() };
        case 'dql':              return { type: 'dql',       data: await dt.executeDQL(dqlQuery || 'fetch logs | limit 10') };
        default:                 return { type: 'general',   data: null };
    }
}

/* ── AI summary ──────────────────────────────────────────────── */
async function summarise(userMessage, toolResult, configured, provider) {
    const demoNote = configured ? '' : '\n[NOTE: Dynatrace is NOT configured — this is DEMO/MOCK data for illustration.]\n';

    if (toolResult.type === 'general' || !toolResult.data) {
        const prompt = `You are an expert Dynatrace and observability assistant for ICICI Lombard infra team.
Answer this question concisely and helpfully:
${userMessage}`;
        return await callAI(prompt, provider);
    }

    const dataStr = JSON.stringify(toolResult.data, null, 2).slice(0, 4000);

    const formatGuide = {
        problems: 'List each problem: title, severity (PERFORMANCE/ERROR/SLOWDOWN/AVAILABILITY), status, affected entity name, and how long ago it started.',
        entities: 'Summarise total count, list top entity names and any notable properties.',
        metrics:  'Give average and peak values. Flag anything above 80% (CPU/memory) or above 1000ms (response time) as concerning.',
        events:   'List recent events with their type and when they occurred.',
        slo:      'For each SLO: name, compliance %, target %, status (SUCCESS/WARNING/FAILURE). Highlight any in FAILURE or WARNING.',
        dql:      'Summarise the query results clearly.',
        general:  'Answer helpfully.',
    };

    const prompt = `You are a Dynatrace observability expert for ICICI Lombard.
${demoNote}
User asked: "${userMessage}"

Tool used: ${toolResult.type}
Data returned:
${dataStr}

Format guide: ${formatGuide[toolResult.type] || formatGuide.general}

Write a clear, concise response (max 200 words). Use plain text — no JSON.
If data is empty say no ${toolResult.type} found.
${!configured ? 'End your response with: "(showing demo data — connect Dynatrace to see live data)"' : ''}`;

    return await callAI(prompt, provider);
}

/* ══════════════════════════════════════════════════════════════
   PUBLIC API
   ══════════════════════════════════════════════════════════════ */
export async function processMessage(sessionId, userMessage, username, providerOverride) {
    if (!sessions.has(sessionId)) {
        sessions.set(sessionId, { history: [], username, createdAt: Date.now() });
    }
    const session  = sessions.get(sessionId);
    const provider = (providerOverride || DEFAULT_PROVIDER).toLowerCase();

    session.history.push({ role: 'user', text: userMessage, ts: Date.now() });

    const configured = dt.isConfigured();

    const { tool, dql_query } = await selectTool(userMessage, session.history.slice(-6), provider);
    const toolResult           = await runTool(tool, dql_query);
    const reply                = await summarise(userMessage, toolResult, configured, provider);

    session.history.push({ role: 'assistant', text: reply, tool, ts: Date.now() });

    const model = provider === 'ollama' ? OLLAMA_MDL : GEMINI_MDL;
    return {
        reply: reply || 'Sorry, I could not generate a response. Please try again.',
        tool,
        toolType:   toolResult.type,
        rawData:    toolResult.data,
        configured,
        provider,
        model,
    };
}

export async function getStatus() {
    return {
        configured:      dt.isConfigured(),
        defaultProvider: DEFAULT_PROVIDER,
        geminiModel:     GEMINI_MDL,
        ollamaModel:     OLLAMA_MDL,
        dtUrl:           process.env.DYNATRACE_ENV_URL || null,
    };
}
