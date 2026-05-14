import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';

const API = '';
const STAGES = ['Open', 'Assigned', 'In Progress', 'Pending Approval', 'Resolved', 'Closed'];

export default function TicketsPage() {
    const { token } = useAuth();
    const [tickets, setTickets] = useState([]);
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [timeline, setTimeline] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [commentText, setCommentText] = useState('');
    const [form, setForm] = useState({ summary: '', description: '', type: 'General', priority: 'Medium' });

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const fetchTickets = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/tickets`, { headers });
            const data = await res.json();
            setTickets(data.tickets || []);
        } catch (err) {
            console.error('Failed to load tickets:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchTickets(); }, []);

    const loadTimeline = async (ticketId) => {
        try {
            const res = await fetch(`${API}/api/tickets/${ticketId}/timeline`, { headers });
            const data = await res.json();
            setTimeline(data);
            setSelectedTicket(ticketId);
        } catch (err) {
            console.error('Failed to load timeline:', err);
        }
    };

    const createTicket = async (e) => {
        e.preventDefault();
        if (!form.summary.trim()) return;
        try {
            await fetch(`${API}/api/tickets`, {
                method: 'POST',
                headers,
                body: JSON.stringify(form)
            });
            setForm({ summary: '', description: '', type: 'General', priority: 'Medium' });
            setShowCreate(false);
            fetchTickets();
        } catch (err) {
            console.error('Failed to create ticket:', err);
        }
    };

    const addComment = async () => {
        if (!commentText.trim() || !selectedTicket) return;
        try {
            await fetch(`${API}/api/tickets/${selectedTicket}/comments`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ text: commentText })
            });
            setCommentText('');
            loadTimeline(selectedTicket);
        } catch (err) {
            console.error('Failed to add comment:', err);
        }
    };

    const formatDate = (iso) => {
        if (!iso) return '—';
        return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    };

    const getStatusColor = (status) => {
        const colors = {
            'Open': '#3b82f6', 'Assigned': '#8b5cf6', 'In Progress': '#f59e0b',
            'Pending Approval': '#ef4444', 'Resolved': '#10b981', 'Closed': '#6b7280'
        };
        return colors[status] || '#6b7280';
    };

    const getPriorityClass = (priority) => {
        const map = { 'High': 'priority-high', 'Medium': 'priority-medium', 'Low': 'priority-low' };
        return map[priority] || 'priority-medium';
    };

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">🎟 Ticket Management</h1>
                    <p className="page-subtitle">Create, track, and manage Spice / Jira tickets</p>
                </div>
                <button className="btn-3d btn-primary-3d" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? '✕ Close' : '➕ Create Ticket'}
                </button>
            </div>

            {/* Create Form */}
            {showCreate && (
                <div className="card-3d create-ticket-form">
                    <h3>Create New Ticket</h3>
                    <form onSubmit={createTicket}>
                        <div className="form-grid">
                            <div className="form-group">
                                <label>Summary *</label>
                                <input className="input-3d" value={form.summary} onChange={e => setForm({...form, summary: e.target.value})} placeholder="Brief description of the issue" />
                            </div>
                            <div className="form-group">
                                <label>Type</label>
                                <select className="input-3d" value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
                                    <option>General</option>
                                    <option>Database Request</option>
                                    <option>Server Request</option>
                                    <option>Access Request</option>
                                    <option>Firewall Request</option>
                                    <option>Incident</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Priority</label>
                                <select className="input-3d" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
                                    <option>Low</option>
                                    <option>Medium</option>
                                    <option>High</option>
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Description</label>
                            <textarea className="input-3d" rows="3" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Detailed description..." />
                        </div>
                        <button type="submit" className="btn-3d btn-primary-3d">🎟 Create Ticket</button>
                    </form>
                </div>
            )}

            {/* Tickets Table */}
            <div className="card-3d">
                <h3 className="card-3d-title">📋 Your Tickets</h3>
                {loading ? (
                    <div className="loading-state">Loading tickets...</div>
                ) : tickets.length === 0 ? (
                    <div className="empty-state-3d">
                        <span className="empty-icon">🎫</span>
                        <p>No tickets found. Create one to get started.</p>
                    </div>
                ) : (
                    <div className="table-wrap-3d">
                        <table className="table-3d">
                            <thead>
                                <tr>
                                    <th>Ticket ID</th>
                                    <th>Summary</th>
                                    <th>Type</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tickets.map(t => (
                                    <tr key={t.id} className={selectedTicket === t.id ? 'row-selected' : ''}>
                                        <td><span className="ticket-id-badge">{t.id}</span></td>
                                        <td className="td-summary">{t.summary}</td>
                                        <td><span className="type-badge">{t.type}</span></td>
                                        <td><span className={`priority-badge ${getPriorityClass(t.priority)}`}>{t.priority}</span></td>
                                        <td>
                                            <span className="status-dot" style={{ background: getStatusColor(t.status) }} />
                                            {t.status}
                                        </td>
                                        <td>{formatDate(t.createdAt)}</td>
                                        <td>
                                            <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => loadTimeline(t.id)}>
                                                📊 Track
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 3D Timeline Visualization */}
            {timeline && (
                <div className="card-3d timeline-card">
                    <div className="timeline-header">
                        <div>
                            <h3 className="card-3d-title">📊 Lifecycle — {timeline.ticketId}</h3>
                            <p className="timeline-summary">{timeline.summary}</p>
                        </div>
                        <div className="sla-indicator">
                            <span className={`sla-badge ${timeline.elapsed > timeline.slaHours ? 'sla-breach' : 'sla-ok'}`}>
                                {timeline.elapsed > timeline.slaHours ? '⚠ SLA Breached' : '✅ Within SLA'}
                            </span>
                            <span className="sla-time">{timeline.elapsed}h / {timeline.slaHours}h</span>
                        </div>
                    </div>

                    {/* Visual Timeline Bar */}
                    <div className="timeline-3d">
                        {STAGES.map((stage, idx) => {
                            const timelineEntry = timeline.timeline.find(t => t.status === stage);
                            const isCurrent = timeline.currentStatus === stage;
                            const isPast = STAGES.indexOf(timeline.currentStatus) >= idx;

                            return (
                                <div key={stage} className={`timeline-node ${isPast ? 'node-past' : ''} ${isCurrent ? 'node-active' : ''}`}>
                                    <div className="node-connector">
                                        <div className={`node-line ${isPast ? 'line-active' : ''}`} />
                                        <div className={`node-dot ${isCurrent ? 'dot-glow' : ''} ${isPast ? 'dot-active' : ''}`}>
                                            {isPast ? '✓' : (idx + 1)}
                                        </div>
                                        {idx < STAGES.length - 1 && <div className={`node-line ${isPast && STAGES.indexOf(timeline.currentStatus) > idx ? 'line-active' : ''}`} />}
                                    </div>
                                    <div className="node-label">{stage}</div>
                                    {timelineEntry && (
                                        <div className="node-meta">
                                            <span className="node-time">{formatDate(timelineEntry.timestamp)}</span>
                                            <span className="node-handler">👤 {timelineEntry.handler}</span>
                                            {timelineEntry.note && <span className="node-note">{timelineEntry.note}</span>}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Comments */}
                    <div className="comments-section">
                        <h4>💬 Comments</h4>
                        {timeline.timeline && (
                            <div className="comments-list">
                                {tickets.find(t => t.id === selectedTicket)?.comments?.map((c, i) => (
                                    <div key={i} className="comment-item">
                                        <span className="comment-author">👤 {c.author}</span>
                                        <span className="comment-time">{formatDate(c.timestamp)}</span>
                                        <p className="comment-text">{c.text}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="comment-input-wrap">
                            <input
                                className="input-3d"
                                value={commentText}
                                onChange={e => setCommentText(e.target.value)}
                                placeholder="Add a comment..."
                                onKeyDown={e => e.key === 'Enter' && addComment()}
                            />
                            <button className="btn-3d btn-primary-3d btn-sm" onClick={addComment}>Send</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
