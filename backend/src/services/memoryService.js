/**
 * memoryService.js
 * An optimized in-memory session manager method for storing user chat history context.
 * This completely removes the need for the frontend to manage and send arrays.
 */

// A simple in-memory cache for conversational sessions.
// For a multi-server production environment, replace this with Redis.
class SessionMemoryCache {
    constructor() {
        this.sessions = new Map();
        this.MAX_HISTORY = 6; // Keep the last 6 turns to avoid blowing up the LLM token context
    }

    /**
     * Retrieves the history for a specific session as a formatted string block.
     * @param {string} sessionId 
     * @returns {string} Formatted history block or empty string
     */
    getFormattedHistory(sessionId) {
        if (!this.sessions.has(sessionId)) {
            return '';
        }

        const historyArray = this.sessions.get(sessionId);
        if (historyArray.length === 0) return '';

        let block = `\n--- PREVIOUS CONVERSATION HISTORY ---\n\n`;
        block += historyArray.map(m => `${m.role}: ${m.content}`).join('\n\n');
        block += `\n\n--- END OF HISTORY ---\n`;
        return block;
    }

    /**
     * Saves a new interaction turn to the user's session memory.
     * @param {string} sessionId 
     * @param {string} userMessage 
     * @param {string} botAnswer 
     */
    saveContext(sessionId, userMessage, botAnswer) {
        if (!this.sessions.has(sessionId)) {
            this.sessions.set(sessionId, []);
        }

        const history = this.sessions.get(sessionId);

        history.push({ role: 'Employee', content: userMessage });
        history.push({ role: 'Helpdesk', content: botAnswer });

        // Enforce max history window (last 6 turns = 12 messages)
        while (history.length > this.MAX_HISTORY * 2) {
            history.shift();
        }
    }

    clearSession(sessionId) {
        this.sessions.delete(sessionId);
    }
}

// Single singleton instance used by the API routes
const memoryCache = new SessionMemoryCache();
export default memoryCache;
