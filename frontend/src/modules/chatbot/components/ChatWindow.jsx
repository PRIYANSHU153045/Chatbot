import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/ChatWindow.css';

const API = import.meta.env.VITE_API_URL || '';

const WELCOME_MESSAGE = {
    role: 'bot',
    content: `**ICICI Lombard Infra Assistant**\n\nHello! 👋 Welcome to the AI-powered Infrastructure Platform. I can help you with:\n\n- 🔧 Technical issues & troubleshooting\n- 🎟 Ticket creation & tracking\n- ☁ AWS infrastructure requests\n- 📚 SOP & runbook queries\n\nHow can I help you today?`,
    timestamp: new Date().toISOString(),
    isGreeting: true
};

const SUGGESTIONS = [
    { icon: '🌐', label: 'VPN connectivity issues' },
    { icon: '🔐', label: 'Reset my password' },
    { icon: '📧', label: 'Outlook configuration' },
    { icon: '☁', label: 'Create new database' },
    { icon: '🔥', label: 'Report an incident' }
];

const TICKETING_OPTIONS = [
    { label: 'Database Request', message: 'I need a new postgres database' },
    { label: 'Server Request', message: 'Create a new server' },
    { label: 'Access Request', message: 'I need access to Jfrog' },
    { label: 'DNS Change', message: 'DNS change in route 53' },
    { label: 'General Ticket', message: 'How do I raise a ticket' }
];

function TypingIndicator() {
    return (
        <div className="msg-row bot">
            <div className="msg-avatar bot-avatar">🛡</div>
            <div className="msg-content">
                <div className="msg-bubble bot-bubble py-4 flex gap-1 items-center">
                    <span className="dot animate-bounce h-2 w-2 rounded-full bg-il-orange opacity-40" />
                    <span className="dot animate-bounce h-2 w-2 rounded-full bg-il-orange opacity-60 [animation-delay:0.2s]" />
                    <span className="dot animate-bounce h-2 w-2 rounded-full bg-il-orange [animation-delay:0.4s]" />
                </div>
            </div>
        </div>
    );
}

export default function ChatWindow() {
    const { token } = useAuth();
    const [messages, setMessages] = useState([WELCOME_MESSAGE]);
    const [input, setInput] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [chatMode, setChatMode] = useState('CHAT');

    const bottomRef = useRef(null);
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const imageInputRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    useEffect(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.style.height = 'auto';
        ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
    }, [input]);

    const handleFileSelect = (e) => {
        const files = Array.from(e.target.files);
        setAttachments(prev => [...prev, ...files]);
        e.target.value = '';
    };

    const removeAttachment = (index) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const sendMessage = useCallback(async (text) => {
        const msg = (text || input).trim();
        if ((!msg && attachments.length === 0) || isLoading) return;

        setInput('');
        const currentAttachments = [...attachments];
        setAttachments([]);
        setError(null);

        const userMsg = {
            role: 'user',
            content: msg,
            attachments: currentAttachments.map(f => ({ 
                name: f.name, 
                type: f.type, 
                url: URL.createObjectURL(f) 
            })),
            timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, userMsg]);
        setIsLoading(true);

        try {
            const formData = new FormData();
            formData.append('message', msg);
            currentAttachments.forEach(file => formData.append('files', file));

            const res = await fetch(`${API}/api/chat`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

            setMessages(prev => [...prev, {
                role: 'bot',
                content: data.answer,
                sources: data.sources,
                buttons: data.buttons || [],
                suggestions: data.suggestions || [],
                timestamp: new Date().toISOString(),
            }]);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    }, [input, attachments, isLoading, token]);

    const handleActionClick = (btn) => {
        const { action, text, nestedAnswer, nestedTicketUrl } = btn;

        if (action === 'START_CHAT') {
            setChatMode('CHAT');
            setMessages(prev => [...prev, {
                role: 'bot',
                content: 'Great. Please type your IT question below, and I will guide you using our official SOP guidelines.',
                timestamp: new Date().toISOString()
            }]);
        } else if (action === 'START_TICKETING') {
            setChatMode('TICKETING');
            setMessages(prev => [...prev, {
                role: 'bot',
                content: 'What type of access or resource do you need? Select an option below:',
                timestamp: new Date().toISOString(),
                buttons: TICKETING_OPTIONS.map(opt => ({
                    text: opt.label, action: 'SEND_PROMPT', payload: opt.message, style: 'secondary'
                }))
            }]);
        } else if (action === 'BRANCH_RESPONSE') {
            setMessages(prev => [...prev,
                { role: 'user', content: text, timestamp: new Date().toISOString() },
                {
                    role: 'bot', content: nestedAnswer, timestamp: new Date().toISOString(),
                    buttons: nestedTicketUrl ? [{ text: 'Open Request Ticket', url: nestedTicketUrl, style: 'primary' }] : []
                }
            ]);
        } else if (action === 'CONTACT_SUPPORT') {
            setMessages(prev => [...prev, {
                role: 'bot',
                content: 'You can contact the IT Support Team at **helpdesk@icicilombard.com** or call us at **extension 1800** (Mon-Fri, 9 AM - 6 PM).',
                timestamp: new Date().toISOString()
            }]);
        } else if (action === 'VIEW_SOP') {
            window.location.href = '/knowledge';
        } else if (action === 'VIEW_RUNBOOKS') {
            window.location.href = '/runbooks';
        } else if (action === 'SEND_PROMPT') {
            setMessages(prev => [...prev, { role: 'user', content: text, timestamp: new Date().toISOString() }]);
            sendMessage(btn.payload);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="chat-container">
            <div className="chat-messages">
                {messages.map((msg, i) => (
                    <MessageRow key={i} message={msg} onActionClick={handleActionClick} />
                ))}

                {isLoading && <TypingIndicator />}
                {error && (
                    <div className="chat-error flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-sm mt-4 animate-shake">
                        <span className="text-lg">⚠</span> {error}
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {/* Suggestion chips */}
            {chatMode === 'CHAT' && messages.length <= 1 && (
                <div className="suggestion-row">
                    {SUGGESTIONS.map(s => (
                        <button 
                            key={s.label} 
                            className="chip group" 
                            onClick={() => sendMessage(s.label)}
                        >
                            <span className="group-hover:scale-125 transition-transform">{s.icon}</span>
                            <span>{s.label}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Input */}
            <div className="chat-input-wrap">
                {attachments.length > 0 && (
                    <div className="chat-attachments-preview">
                        {attachments.map((file, i) => (
                            <div key={i} className="attachment-chip">
                                <span className="attachment-icon">{file.type.startsWith('image/') ? '🖼️' : '📄'}</span>
                                <span className="attachment-name" title={file.name}>{file.name}</span>
                                <button className="remove-btn" onClick={() => removeAttachment(i)}>×</button>
                            </div>
                        ))}
                    </div>
                )}

                <div className="chat-input-box">
                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} multiple accept=".pdf,.docx,.txt,.md" style={{ display: 'none' }} />
                    <input type="file" ref={imageInputRef} onChange={handleFileSelect} multiple accept="image/png, image/jpeg, image/jpg" style={{ display: 'none' }} />

                    <div className="chat-input-actions">
                        <button className="icon-button" onClick={() => imageInputRef.current?.click()} title="Attach Screenshot">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                        </button>
                        <button className="icon-button" onClick={() => fileInputRef.current?.click()} title="Upload Document">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
                        </button>
                    </div>

                    <textarea
                        ref={textareaRef}
                        className="chat-textarea"
                        rows={1}
                        placeholder="Type your question or attach an image..."
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isLoading}
                    />

                    <button
                        className="send-button"
                        onClick={() => sendMessage()}
                        disabled={(!input.trim() && attachments.length === 0) || isLoading}
                        title="Send (Enter)"
                    >
                        <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                        </svg>
                    </button>
                </div>
                <p className="input-tip">Enter to send · Shift+Enter for new line</p>
            </div>
        </div>
    );
}

/* ── Message Row ──────────────────────────────────── */
function formatTime(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function renderMarkdown(text) {
    if (!text) return '';
    let html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');

    const lines = html.split('\n');
    let result = [];
    let currentList = null;

    lines.forEach((line) => {
        const olMatch = line.match(/^(\d+)\.\s(.+)$/);
        const ulMatch = line.match(/^[-*]\s(.+)$/);

        if (olMatch) {
            if (currentList !== 'ol') { if (currentList) result.push(`</${currentList}>`); result.push('<ol>'); currentList = 'ol'; }
            result.push(`<li>${olMatch[2]}</li>`);
        } else if (ulMatch) {
            if (currentList !== 'ul') { if (currentList) result.push(`</${currentList}>`); result.push('<ul>'); currentList = 'ul'; }
            result.push(`<li>${ulMatch[1]}</li>`);
        } else {
            if (currentList) { result.push(`</${currentList}>`); currentList = null; }
            if (line.trim()) result.push(`<p>${line}</p>`);
        }
    });
    if (currentList) result.push(`</${currentList}>`);
    return result.join('');
}

function MessageRow({ message, onActionClick }) {
    const isUser = message.role === 'user';
    return (
        <div className={`msg-row ${isUser ? 'user' : 'bot'}`}>
            {!isUser && (
                <div className="msg-avatar bot-avatar animate-in fade-in zoom-in duration-500">
                    🛡
                </div>
            )}
            <div className="msg-content">
                {!isUser && <span className="msg-label">Lombard Infra Assistant</span>}
                <div className={`msg-bubble ${isUser ? 'user-bubble' : 'bot-bubble'} ${message.isGreeting ? 'greeting-bubble' : ''}`}>
                    {isUser ? (
                        <>
                            {message.attachments?.length > 0 && (
                                <div className="sent-attachments">
                                    {message.attachments.map((file, i) => (
                                        <div key={i} className="sent-attachment-item">
                                            {file.type?.startsWith('image/') ? (
                                                <img src={file.url} alt={file.name} className="sent-image-preview" />
                                            ) : (
                                                <div className="sent-doc-preview"><span className="doc-icon">📄</span><span className="doc-name">{file.name}</span></div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                            <p>{message.content}</p>
                        </>
                    ) : (
                        <>
                            <div className="markdown-content" dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }} />

                            {message.buttons && message.buttons.length > 0 && (
                                <div className="action-buttons-container flex flex-wrap gap-3 mt-4 pt-4 border-t border-white/5">
                                    {message.buttons.map((btn, idx) => (
                                        btn.url ? (
                                            <a key={idx} href={btn.url} target="_blank" rel="noopener noreferrer" 
                                               className={`btn-3d px-5 py-2.5 rounded-xl text-sm font-semibold transition-all hover:-translate-y-1 active:translate-y-0 flex items-center gap-2 ${btn.style === 'primary' ? 'bg-il-orange text-white' : 'bg-white/5 text-white/80'}`}>
                                                {btn.text}
                                                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                                            </a>
                                        ) : (
                                            <button key={idx} onClick={() => onActionClick && onActionClick(btn)} 
                                                    className={`btn-3d px-5 py-2.5 rounded-xl text-sm font-semibold transition-all hover:-translate-y-1 active:translate-y-0 ${btn.style === 'primary' ? 'bg-il-orange text-white shadow-lg shadow-il-orange/20' : 'bg-white/5 text-white/80 border border-white/10 hover:bg-white/10'}`}>
                                                {btn.text}
                                            </button>
                                        )
                                    ))}
                                </div>
                            )}

                            {/* Auto-suggestions */}
                            {message.suggestions && message.suggestions.length > 0 && (
                                <div className="auto-suggestions mt-5">
                                    <span className="suggestions-label text-[10px] font-bold text-white/30 uppercase tracking-widest mb-2 block">Suggested actions</span>
                                    <div className="suggestions-list flex flex-wrap gap-2">
                                        {message.suggestions.map((sug, idx) => (
                                            <button key={idx} onClick={() => onActionClick && onActionClick(sug)} 
                                                    className="px-4 py-2 bg-white/5 hover:bg-il-orange/20 border border-white/5 hover:border-il-orange/40 rounded-full text-xs font-semibold text-white/70 hover:text-il-orange transition-all hover:-translate-y-0.5">
                                                {sug.text}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
                <span className="msg-time mt-1 block opacity-40 text-[10px] font-medium tracking-tight">
                    {formatTime(message.timestamp)}
                </span>
            </div>
            {isUser && (
                <div className="msg-avatar user-avatar animate-in fade-in zoom-in duration-500">
                    👤
                </div>
            )}
        </div>
    );
}
