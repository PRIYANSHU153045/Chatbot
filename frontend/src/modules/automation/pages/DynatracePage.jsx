import { useState, useEffect, useRef } from 'react';
import '../styles/Dynatrace.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const QUICK_PROMPTS = [
    { label: 'Active Problems',   msg: 'Show me all active problems and incidents'          },
    { label: 'Host Status',       msg: 'List all monitored hosts and their status'          },
    { label: 'Services',          msg: 'Show all monitored services and microservices'      },
    { label: 'CPU Usage',         msg: 'What is the current CPU usage across all hosts?'   },
    { label: 'Memory',            msg: 'Show memory usage metrics across infrastructure'   },
    { label: 'SLO Status',        msg: 'Show SLO compliance and error budgets'             },
    { label: 'Deployments',       msg: 'What deployments happened in the last 6 hours?'   },
    { label: 'Response Times',    msg: 'Show service response time and latency metrics'    },
];

const WELCOME_CARDS = [
    { icon: '⚠️',  title: 'Active Problems',    desc: 'Open incidents & alerts',        msg: 'Show me all active problems',           color: '#ef4444' },
    { icon: '🖥️', title: 'Infrastructure',      desc: 'Hosts, servers & nodes',         msg: 'List all monitored hosts and status',   color: '#3b82f6' },
    { icon: '⚙️',  title: 'Services',           desc: 'Microservice health',             msg: 'Show all monitored services',           color: '#22c55e' },
    { icon: '📊',  title: 'Metrics',            desc: 'CPU, memory & resource data',    msg: 'Show CPU and memory usage',             color: '#f59e0b' },
    { icon: '🎯',  title: 'SLO Compliance',     desc: 'Availability & error budgets',   msg: 'Show SLO compliance and error budgets', color: '#a855f7' },
    { icon: '🚀',  title: 'Deployments',        desc: 'Recent changes & events',        msg: 'What deployments happened recently?',   color: '#06b6d4' },
];

const MODELS = [
    { id: 'gemini', label: 'Gemini', icon: '✦', sub: 'Google AI'   },
    { id: 'ollama', label: 'Ollama', icon: '◈', sub: 'Local model' },
];

const TOOL_LABELS = {
    problems_open: 'Problems', problems_all: 'All Problems',
    entities_host: 'Hosts',    entities_service: 'Services', entities_process: 'Processes',
    metrics_cpu:   'CPU',      metrics_memory: 'Memory',     metrics_response: 'Latency',
    events: 'Events',          slo: 'SLOs',                  dql: 'DQL',
};

function Message({ msg }) {
    const isUser = msg.role === 'user';
    const tool   = !isUser && TOOL_LABELS[msg.tool];
    const model  = MODELS.find(m => m.id === msg.provider);

    return (
        <div className={`dt-msg ${isUser ? 'dt-msg--user' : 'dt-msg--ai'}`}>
            <div className="dt-msg-row">
                <div className={`dt-msg-dot ${isUser ? 'dt-msg-dot--user' : 'dt-msg-dot--ai'}`} />
                <div className="dt-msg-body">
                    <div className="dt-bubble">{msg.text}</div>
                    {!isUser && (
                        <div className="dt-msg-meta">
                            <span>{new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {tool   && <span className="dt-meta-chip">{tool}</span>}
                            {model  && <span className="dt-meta-chip dt-meta-chip--model">{model.icon} {model.label}</span>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function DynatracePage() {
    const [messages,  setMessages]  = useState([]);
    const [input,     setInput]     = useState('');
    const [loading,   setLoading]   = useState(false);
    const [sessionId, setSessionId] = useState(null);
    const [status,    setStatus]    = useState(null);
    const [provider,  setProvider]  = useState('gemini');
    const [menuOpen,  setMenuOpen]  = useState(false);
    const bottomRef  = useRef(null);
    const menuRef    = useRef(null);

    useEffect(() => {
        fetch(`${API}/api/dynatrace/status`)
            .then(r => r.json())
            .then(s => { setStatus(s); if (s.defaultProvider) setProvider(s.defaultProvider); })
            .catch(() => setStatus({ configured: false }));
    }, []);

    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

    useEffect(() => {
        const h = e => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const send = async (text) => {
        const msg = (text || input).trim();
        if (!msg || loading) return;
        setInput(''); setMenuOpen(false);
        setMessages(p => [...p, { role: 'user', text: msg, ts: Date.now() }]);
        setLoading(true);
        try {
            const res  = await fetch(`${API}/api/dynatrace/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
                body: JSON.stringify({ message: msg, sessionId, provider }),
            });
            const data = await res.json();
            if (!sessionId) setSessionId(data.sessionId);
            setMessages(p => [...p, { role: 'assistant', text: data.reply || 'No response.', tool: data.tool, provider: data.provider, ts: Date.now() }]);
        } catch (err) {
            setMessages(p => [...p, { role: 'assistant', text: `Error: ${err.message}`, ts: Date.now() }]);
        } finally { setLoading(false); }
    };

    const onKey = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
    const active = MODELS.find(m => m.id === provider) || MODELS[0];

    return (
        <div className="dt-page">

            {/* ── Header ── */}
            <header className="dt-header">
                <div className="dt-header-left">
                    <div className="dt-logo-mark">
                        <span className="dt-logo-inner" />
                    </div>
                    <div>
                        <div className="dt-title">Dynatrace AI</div>
                        <div className="dt-subtitle">Observability · MCP</div>
                    </div>
                </div>
                <div className="dt-header-right">
                    {status && (
                        <div className={`dt-conn ${status.configured ? 'dt-conn--live' : 'dt-conn--demo'}`}>
                            <span className="dt-conn-dot" />
                            {status.configured ? 'Live' : 'Demo'}
                        </div>
                    )}
                </div>
            </header>

            {/* ── Quick prompts ── */}
            <div className="dt-chips-row dt-full-bleed">
                {QUICK_PROMPTS.map(q => (
                    <button key={q.label} className="dt-qchip" onClick={() => send(q.msg)} disabled={loading}>
                        {q.label}
                    </button>
                ))}
            </div>

            {/* ── Chat ── */}
            <div className="dt-body">
                {messages.length === 0 ? (
                    <div className="dt-empty">
                        <div className="dt-empty-icon">
                            <svg viewBox="0 0 40 40" fill="none" width="40" height="40">
                                <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="1.5" opacity="0.3"/>
                                <circle cx="20" cy="20" r="8"  stroke="currentColor" strokeWidth="1.5" opacity="0.6"/>
                                <circle cx="20" cy="20" r="3"  fill="currentColor"/>
                                <line x1="20" y1="2"  x2="20" y2="9"  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
                                <line x1="20" y1="31" x2="20" y2="38" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
                                <line x1="2"  y1="20" x2="9"  y2="20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
                                <line x1="31" y1="20" x2="38" y2="20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
                            </svg>
                        </div>
                        <h2 className="dt-empty-title">Dynatrace Observability Chat</h2>
                        <p className="dt-empty-desc">Ask anything about your infrastructure in plain English.</p>
                        <div className="dt-cards">
                            {WELCOME_CARDS.map(c => (
                                <button key={c.title} className="dt-card" onClick={() => send(c.msg)} style={{ '--c': c.color }}>
                                    <span className="dt-card-icon">{c.icon}</span>
                                    <div className="dt-card-text">
                                        <span className="dt-card-title">{c.title}</span>
                                        <span className="dt-card-desc">{c.desc}</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="dt-messages">
                        {messages.map((m, i) => <Message key={i} msg={m} />)}
                        {loading && (
                            <div className="dt-msg dt-msg--ai">
                                <div className="dt-msg-row">
                                    <div className="dt-msg-dot dt-msg-dot--ai" />
                                    <div className="dt-typing">
                                        <span /><span /><span />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
                <div ref={bottomRef} />
            </div>

            {/* ── Input ── */}
            <div className="dt-input-area">
                <div className="dt-composer">
                    {/* Model picker */}
                    <div className="dt-mpick" ref={menuRef}>
                        <button className="dt-mpick-btn" onClick={() => setMenuOpen(o => !o)}>
                            <span className="dt-mpick-icon">{active.icon}</span>
                            <span className="dt-mpick-label">{active.label}</span>
                            <svg className={`dt-mpick-caret ${menuOpen ? 'open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="11" height="11">
                                <polyline points="6 9 12 15 18 9"/>
                            </svg>
                        </button>

                        {menuOpen && (
                            <div className="dt-menu">
                                <div className="dt-menu-label">Model</div>
                                {MODELS.map(m => (
                                    <button
                                        key={m.id}
                                        className={`dt-menu-item ${provider === m.id ? 'active' : ''}`}
                                        onClick={() => { setProvider(m.id); setMenuOpen(false); }}
                                    >
                                        <span className="dt-menu-icon">{m.icon}</span>
                                        <div>
                                            <div className="dt-menu-name">{m.label}</div>
                                            <div className="dt-menu-sub">{m.sub}</div>
                                        </div>
                                        {provider === m.id && (
                                            <svg className="dt-menu-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                                <polyline points="20 6 9 17 4 12"/>
                                            </svg>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="dt-divider" />

                    <textarea
                        rows={1}
                        className="dt-input"
                        placeholder="Ask about problems, hosts, metrics or SLOs…"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={onKey}
                        disabled={loading}
                    />

                    <button className="dt-send-btn" onClick={() => send()} disabled={loading || !input.trim()}>
                        {loading
                            ? <div className="dt-spinner" />
                            : <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15">
                                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                              </svg>
                        }
                    </button>
                </div>
                <p className="dt-hint">Enter to send &nbsp;·&nbsp; Shift+Enter for newline</p>
            </div>
        </div>
    );
}
