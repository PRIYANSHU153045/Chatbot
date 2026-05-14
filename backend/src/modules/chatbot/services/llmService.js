import Groq from 'groq-sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { VertexAI } from '@google-cloud/vertexai';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { getProxyForUrl } from 'proxy-from-env';
import dotenv from 'dotenv';
dotenv.config();

const LLM_PROVIDER = process.env.LLM_PROVIDER || 'groq'; // 'groq' or 'gemini'

// Groq Config
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

// Gemini Config
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const GCP_PROJECT_ID = process.env.GCP_PROJECT_ID;
const GCP_LOCATION = process.env.GCP_LOCATION || 'us-central1';

/**
 * Returns an HttpsProxyAgent if a proxy is required for the given URL.
 */
function getAgentForUrl(url) {
    const proxyUrl = getProxyForUrl(url);
    if (proxyUrl) {
        console.log(`[LLM] Routing through proxy: ${proxyUrl} for ${url}`);
        return new HttpsProxyAgent(proxyUrl);
    }
    return null;
}

/**
 * Send a prompt to the configured LLM provider.
 */
export async function askOllama(prompt) {
    try {
        if (LLM_PROVIDER === 'gemini') {
            if (process.env.GOOGLE_APPLICATION_CREDENTIALS && GCP_PROJECT_ID) {
                return await askVertexAI(prompt);
            } else {
                return await askGeminiAI(prompt);
            }
        }
        return await askGroq(prompt);
    } catch (err) {
        console.error(`[LLM Error] ${err.message}`);
        throw err;
    }
}

async function askGroq(prompt) {
    if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY missing.');
    
    // Groq SDK doesn't natively expose agent in a standard way, but we can try to pass it if needed.
    // For now, assume direct or standard env vars for Groq.
    const groq = new Groq({ apiKey: GROQ_API_KEY });
    const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: GROQ_MODEL,
        temperature: 0.3,
        max_tokens: 1024,
    });
    return completion.choices[0]?.message?.content?.trim() || '';
}

async function askGeminiAI(prompt) {
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY missing.');
    
    const url = 'https://generativelanguage.googleapis.com';
    const agent = getAgentForUrl(url);

    const fetchOptions = agent ? {
        apiClient: {
            fetch: async (url, options) => {
                return fetch(url, { ...options, agent });
            }
        }
    } : {};

    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY, fetchOptions);
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
}

async function askVertexAI(prompt) {
    const vertexAI = new VertexAI({ 
        project: GCP_PROJECT_ID, 
        location: GCP_LOCATION 
    });

    const model = vertexAI.getGenerativeModel({ model: GEMINI_MODEL });
    
    // Note: Vertex AI SDK internally uses google-auth-library. 
    // It respects HTTP_PROXY, HTTPS_PROXY, and NO_PROXY environment variables by default.
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.candidates[0].content.parts[0].text;
}
