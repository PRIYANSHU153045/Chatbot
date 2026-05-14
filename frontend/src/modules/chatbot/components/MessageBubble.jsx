/**
 * MessageBubble.jsx
 * Renders a single chat message for either the user or the bot.
 * Bot messages support basic markdown rendering.
 */

function renderMarkdown(text) {
    // Very lightweight markdown → HTML for bot responses
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')    // bold
        .replace(/\*(.*?)\*/g, '<em>$1</em>')                 // italic
        .replace(/`([^`]+)`/g, '<code>$1</code>')             // inline code
        .replace(/^(\d+)\.\s(.+)$/gm, '<li>$2</li>')         // ordered list items
        .replace(/^-\s(.+)$/gm, '<li>$1</li>')               // unordered list items
        .replace(/(<li>.*<\/li>)/gs, '<ol>$1</ol>')          // wrap list items
        .split('\n\n')
        .map((para) => {
            const trimmed = para.trim();
            if (!trimmed) return '';
            if (trimmed.startsWith('<ol>') || trimmed.startsWith('<li>')) return trimmed;
            return `<p>${trimmed.replace(/\n/g, '<br/>')}</p>`;
        })
        .join('');
}

function getFileLabel(filename) {
    return filename
        .replace(/\.[^/.]+$/, '')       // remove extension
        .replace(/_/g, ' ')             // underscores → spaces
        .replace(/\b\w/g, (c) => c.toUpperCase()); // Title Case
}

export default function MessageBubble({ message }) {
    const isUser = message.role === 'user';

    return (
        <div className={`message-row ${isUser ? 'user' : 'bot'}`}>
            <div className={`avatar ${isUser ? 'user' : 'bot'}`}>
                {isUser ? '👤' : '🤖'}
            </div>

            <div className={`bubble ${isUser ? 'user' : 'bot'}`}>
                {isUser ? (
                    <span>{message.content}</span>
                ) : (
                    <>
                        <div
                            dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                        />
                        {message.sources && message.sources.length > 0 && (
                            <div className="sources">
                                <div className="sources-title">📎 Sources</div>
                                {[...new Set(message.sources.map((s) => s.filename))].map((fn) => (
                                    <span key={fn} className="source-tag">
                                        📄 {getFileLabel(fn)}
                                    </span>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
