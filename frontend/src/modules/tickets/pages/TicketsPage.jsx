import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Tickets.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/* ── colour helpers ──────────────────────────────────────── */
const STATUS_CFG = {
    Open:          { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)'  },
    'In Progress': { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)'  },
    Resolved:      { color: '#22c55e', bg: 'rgba(34,197,94,0.12)'   },
    Closed:        { color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
    Created:       { color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)'  },
};
const PRIORITY_CFG = {
    Critical: { color: '#ef4444', icon: '🔴' },
    High:     { color: '#f97316', icon: '🟠' },
    Medium:   { color: '#3b82f6', icon: '🔵' },
    Low:      { color: '#22c55e', icon: '🟢' },
};
const sc = s => STATUS_CFG[s]   || STATUS_CFG.Created;
const pc = p => PRIORITY_CFG[p] || PRIORITY_CFG.Medium;

/* ══════════════════════════════════════════════════════════════
   VIEW ALL TICKETS MODAL
   ══════════════════════════════════════════════════════════════ */
function AllTicketsModal({ tickets, loading, onClose }) {
    const [search,  setSearch]  = useState('');
    const [statusF, setStatusF] = useState('All');
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('mousedown', h);
        document.addEventListener('keydown', k);
        return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
    }, []);

    const statuses = ['All', 'Open', 'In Progress', 'Resolved', 'Closed', 'Created'];

    const filtered = tickets.filter(t => {
        const q  = search.toLowerCase();
        const ms = statusF === 'All' || (t.status || 'Created') === statusF;
        const mq = !q || [t.ticket_key, t.summary, t.issue_type, t.project_key]
            .some(v => v?.toLowerCase().includes(q));
        return ms && mq;
    });

    return (
        <div className="tk-modal-backdrop">
            <div className="tk-modal-box" ref={ref}>
                {/* Header */}
                <div className="tk-modal-hdr">
                    <div>
                        <h2 className="tk-modal-title">🎫 All Tickets</h2>
                        <p className="tk-modal-sub">{filtered.length} of {tickets.length} records</p>
                    </div>
                    <button className="tk-modal-close" onClick={onClose}>✕</button>
                </div>

                {/* Filters */}
                <div className="tk-modal-filters">
                    <div className="tk-modal-search">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                        <input
                            placeholder="Search by key, summary, type…"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            autoFocus
                        />
                        {search && <button className="tk-search-clear" onClick={() => setSearch('')}>✕</button>}
                    </div>
                    <div className="tk-status-tabs">
                        {statuses.map(s => (
                            <button
                                key={s}
                                className={`tk-status-tab ${statusF === s ? 'tk-status-tab--active' : ''}`}
                                style={statusF === s && s !== 'All' ? { color: sc(s).color, borderColor: sc(s).color, background: sc(s).bg } : {}}
                                onClick={() => setStatusF(s)}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Table */}
                <div className="tk-modal-body">
                    {loading ? (
                        <div className="tk-empty"><span className="tk-spinner" /> Loading…</div>
                    ) : filtered.length === 0 ? (
                        <div className="tk-empty">
                            <div style={{ fontSize: 36, opacity: 0.3 }}>🎫</div>
                            <p>No tickets found</p>
                        </div>
                    ) : (
                        <table className="tk-table">
                            <thead>
                                <tr>
                                    <th>Ticket Key</th>
                                    <th>Summary</th>
                                    <th>Project</th>
                                    <th>Type</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(t => {
                                    const s = sc(t.status);
                                    const p = t.priority ? pc(t.priority) : null;
                                    return (
                                        <tr key={t.id} className="tk-table-row">
                                            <td>
                                                <span className="tk-ticket-key">{t.ticket_key || 'PENDING'}</span>
                                            </td>
                                            <td>
                                                <span className="tk-table-summary">{t.summary || '—'}</span>
                                            </td>
                                            <td>
                                                <span className="tk-proj-badge">{t.project_key}</span>
                                            </td>
                                            <td>
                                                <span className="tk-type-tag">{t.issue_type}</span>
                                            </td>
                                            <td>
                                                {p ? <span style={{ color: p.color, fontSize: 12, fontWeight: 700 }}>{p.icon} {t.priority}</span> : '—'}
                                            </td>
                                            <td>
                                                <span className="tk-status-badge" style={{ color: s.color, background: s.bg }}>
                                                    {t.status || 'Created'}
                                                </span>
                                            </td>
                                            <td className="tk-date-cell">
                                                {new Date(t.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </td>
                                            <td>
                                                {t.jira_url ? (
                                                    <a className="tk-open-link" href={t.jira_url} target="_blank" rel="noopener noreferrer">
                                                        Open →
                                                    </a>
                                                ) : '—'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

/* ══════════════════════════════════════════════════════════════
   STATS PROGRESS MODAL
   ══════════════════════════════════════════════════════════════ */
function StatsModal({ tickets, stats, onClose }) {
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('mousedown', h);
        document.addEventListener('keydown', k);
        return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
    }, []);

    const total = tickets.length || 1;

    // Status breakdown
    const statusBreakdown = ['Open', 'In Progress', 'Resolved', 'Closed', 'Created'].map(s => ({
        label: s,
        count: tickets.filter(t => (t.status || 'Created') === s).length,
        ...sc(s),
    }));

    // Project breakdown
    const projectMap = {};
    tickets.forEach(t => {
        const k = t.project_key || 'OTHER';
        projectMap[k] = (projectMap[k] || 0) + 1;
    });
    const projectBreakdown = Object.entries(projectMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);

    // Priority breakdown
    const priorityBreakdown = ['Critical', 'High', 'Medium', 'Low'].map(p => ({
        label: p,
        count: tickets.filter(t => t.priority === p).length,
        ...pc(p),
    }));

    return (
        <div className="tk-modal-backdrop">
            <div className="tk-modal-box tk-modal-box--stats" ref={ref}>
                <div className="tk-modal-hdr">
                    <div>
                        <h2 className="tk-modal-title">📊 Ticket Progress & Stats</h2>
                        <p className="tk-modal-sub">Overview of all {tickets.length} tickets raised</p>
                    </div>
                    <button className="tk-modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="tk-stats-modal-body">
                    {/* Top KPIs */}
                    <div className="tk-kpi-row">
                        {[
                            { label: 'Total',         value: stats?.total    || tickets.length, color: '#3b82f6', icon: '🎫' },
                            { label: 'Open',          value: stats?.open     || 0,              color: '#f59e0b', icon: '📂' },
                            { label: 'Created Today', value: stats?.today    || 0,              color: '#22c55e', icon: '📅' },
                            { label: 'By AI Bot',     value: stats?.by_bot   || 0,              color: '#8b5cf6', icon: '🤖' },
                        ].map(k => (
                            <div key={k.label} className="tk-kpi-card" style={{ '--tk-c': k.color }}>
                                <span className="tk-kpi-icon">{k.icon}</span>
                                <span className="tk-kpi-val" style={{ color: k.color }}>{k.value}</span>
                                <span className="tk-kpi-label">{k.label}</span>
                            </div>
                        ))}
                    </div>

                    <div className="tk-stats-grid">
                        {/* Status breakdown */}
                        <div className="tk-breakdown-card">
                            <h4 className="tk-breakdown-title">Status Distribution</h4>
                            <div className="tk-breakdown-list">
                                {statusBreakdown.filter(s => s.count > 0).map(s => (
                                    <div key={s.label} className="tk-breakdown-row">
                                        <span className="tk-bd-label" style={{ color: s.color }}>{s.label}</span>
                                        <div className="tk-bd-bar-wrap">
                                            <div
                                                className="tk-bd-bar"
                                                style={{ width: `${(s.count / total) * 100}%`, background: s.color }}
                                            />
                                        </div>
                                        <span className="tk-bd-count">{s.count}</span>
                                    </div>
                                ))}
                                {statusBreakdown.every(s => s.count === 0) && (
                                    <p style={{ color: 'var(--text-3)', fontSize: 12 }}>No tickets yet</p>
                                )}
                            </div>
                        </div>

                        {/* Priority breakdown */}
                        <div className="tk-breakdown-card">
                            <h4 className="tk-breakdown-title">Priority Breakdown</h4>
                            <div className="tk-breakdown-list">
                                {priorityBreakdown.filter(p => p.count > 0).map(p => (
                                    <div key={p.label} className="tk-breakdown-row">
                                        <span className="tk-bd-label" style={{ color: p.color }}>{p.icon} {p.label}</span>
                                        <div className="tk-bd-bar-wrap">
                                            <div
                                                className="tk-bd-bar"
                                                style={{ width: `${(p.count / total) * 100}%`, background: p.color }}
                                            />
                                        </div>
                                        <span className="tk-bd-count">{p.count}</span>
                                    </div>
                                ))}
                                {priorityBreakdown.every(p => p.count === 0) && (
                                    <p style={{ color: 'var(--text-3)', fontSize: 12 }}>No tickets yet</p>
                                )}
                            </div>
                        </div>

                        {/* Project breakdown */}
                        {projectBreakdown.length > 0 && (
                            <div className="tk-breakdown-card tk-breakdown-card--full">
                                <h4 className="tk-breakdown-title">Tickets by Project</h4>
                                <div className="tk-project-grid">
                                    {projectBreakdown.map(([key, count]) => (
                                        <div key={key} className="tk-proj-stat">
                                            <span className="tk-proj-stat-key">{key}</span>
                                            <span className="tk-proj-stat-bar-wrap">
                                                <span
                                                    className="tk-proj-stat-bar"
                                                    style={{ width: `${(count / total) * 100}%` }}
                                                />
                                            </span>
                                            <span className="tk-proj-stat-count">{count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

/* ══════════════════════════════════════════════════════════════
   RULES MODAL — create / edit / delete rules
   ══════════════════════════════════════════════════════════════ */
const PRIORITY_OPTS = ['Critical','High','Medium','Low'];
const BLANK_RULE = { name:'', description:'', triggers:'', project_key:'', issue_type_id:'', issue_type_name:'', priority:'Medium', steps:'', recommendation_msg:'', is_active:true };

function RulesModal({ authHeaders, onClose }) {
    const [rules,    setRules]    = useState([]);
    const [loading,  setLoading]  = useState(true);
    const [editing,  setEditing]  = useState(null);  // null | 'new' | rule object
    const [form,     setForm]     = useState(BLANK_RULE);
    const [saving,   setSaving]   = useState(false);
    const [projects, setProjects] = useState([]);
    const [types,    setTypes]    = useState([]);
    const ref = useRef(null);

    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') { if (editing) setEditing(null); else onClose(); } };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, [editing]);

    useEffect(() => { loadRules(); loadProjects(); }, []);

    useEffect(() => {
        if (form.project_key) loadTypes(form.project_key);
    }, [form.project_key]);

    const loadRules = async () => {
        setLoading(true);
        try {
            const d = await (await fetch(`${API}/api/tickets/rules`, { headers: authHeaders })).json();
            setRules(d.rules || []);
        } catch { /* silent */ }
        finally { setLoading(false); }
    };

    const loadProjects = async () => {
        try {
            const d = await (await fetch(`${API}/api/tickets/jira/projects`, { headers: authHeaders })).json();
            setProjects(d.projects || []);
        } catch { /* silent */ }
    };

    const loadTypes = async (pk) => {
        try {
            const d = await (await fetch(`${API}/api/tickets/jira/types/${pk}`, { headers: authHeaders })).json();
            setTypes(d.types || []);
        } catch { /* silent */ }
    };

    const openNew   = () => { setForm(BLANK_RULE); setEditing('new'); };
    const openEdit  = (r) => {
        setForm({
            ...r,
            triggers: Array.isArray(r.triggers) ? r.triggers.join(', ') : '',
            steps:    Array.isArray(r.steps)    ? r.steps.join('\n')    : '',
        });
        setEditing(r);
    };

    const save = async () => {
        if (!form.name.trim()) return;
        setSaving(true);
        try {
            const payload = {
                ...form,
                triggers: form.triggers.split(',').map(s => s.trim()).filter(Boolean),
                steps:    form.steps.split('\n').map(s => s.trim()).filter(Boolean),
            };
            const isNew = editing === 'new';
            const url   = isNew ? `${API}/api/tickets/rules` : `${API}/api/tickets/rules/${editing.id}`;
            const method = isNew ? 'POST' : 'PUT';
            await fetch(url, { method, headers: authHeaders, body: JSON.stringify(payload) });
            await loadRules();
            setEditing(null);
        } catch { /* silent */ }
        finally { setSaving(false); }
    };

    const remove = async (id) => {
        if (!window.confirm('Delete this rule?')) return;
        await fetch(`${API}/api/tickets/rules/${id}`, { method: 'DELETE', headers: authHeaders });
        await loadRules();
    };

    const toggle = async (id, val) => {
        await fetch(`${API}/api/tickets/rules/${id}/toggle`, {
            method: 'PATCH', headers: authHeaders, body: JSON.stringify({ is_active: val }),
        });
        setRules(prev => prev.map(r => r.id === id ? { ...r, is_active: val } : r));
    };

    const PRIO_COLOR = { Critical:'#ef4444', High:'#f97316', Medium:'#3b82f6', Low:'#22c55e' };

    return (
        <div className="tk-modal-backdrop">
            <div className="tk-modal-box tk-modal-box--rules" ref={ref}>
                <div className="tk-modal-hdr">
                    <div>
                        <h2 className="tk-modal-title">⚙️ Rules Engine</h2>
                        <p className="tk-modal-sub">Define keyword-based rules to auto-recommend ticket details and steps</p>
                    </div>
                    <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                        {!editing && (
                            <button className="tk-btn tk-btn--primary tk-btn--sm" onClick={openNew}>+ Add Rule</button>
                        )}
                        <button className="tk-modal-close" onClick={editing ? () => setEditing(null) : onClose}>
                            {editing ? '← Back' : '✕'}
                        </button>
                    </div>
                </div>

                {/* ── EDIT FORM ──────────────────────────────────── */}
                {editing ? (
                    <div className="tk-rule-form">
                        <div className="tk-rf-grid">
                            <div className="tk-rf-field tk-rf-field--full">
                                <label>Rule Name *</label>
                                <input className="tk-chat-input" value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="e.g. Server Down" autoFocus />
                            </div>
                            <div className="tk-rf-field tk-rf-field--full">
                                <label>Description</label>
                                <input className="tk-chat-input" value={form.description} onChange={e => setForm({...form, description:e.target.value})} placeholder="When this rule triggers…" />
                            </div>
                            <div className="tk-rf-field tk-rf-field--full">
                                <label>Trigger Keywords <span className="tk-rf-hint">(comma-separated — if user mentions any of these, rule fires)</span></label>
                                <textarea className="tk-chat-input tk-textarea" rows={2} value={form.triggers} onChange={e => setForm({...form, triggers:e.target.value})} placeholder="server down, instance down, ec2 down, unreachable" />
                            </div>
                            <div className="tk-rf-field">
                                <label>Recommended Project</label>
                                <select className="tk-chat-input" value={form.project_key} onChange={e => setForm({...form, project_key:e.target.value, issue_type_id:'', issue_type_name:''})}>
                                    <option value="">Select…</option>
                                    {projects.map(p => <option key={p.jira_key} value={p.jira_key}>{p.name} ({p.jira_key})</option>)}
                                </select>
                            </div>
                            <div className="tk-rf-field">
                                <label>Recommended Issue Type</label>
                                <select className="tk-chat-input" value={form.issue_type_id} onChange={e => {
                                    const t = types.find(t => t.type_id === e.target.value);
                                    setForm({...form, issue_type_id:e.target.value, issue_type_name: t?.name || ''});
                                }}>
                                    <option value="">Select…</option>
                                    {types.map(t => <option key={t.type_id} value={t.type_id}>{t.name}</option>)}
                                </select>
                            </div>
                            <div className="tk-rf-field">
                                <label>Recommended Priority</label>
                                <select className="tk-chat-input" value={form.priority} onChange={e => setForm({...form, priority:e.target.value})}>
                                    {PRIORITY_OPTS.map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </div>
                            <div className="tk-rf-field tk-rf-field--full">
                                <label>Bot Recommendation Message</label>
                                <input className="tk-chat-input" value={form.recommendation_msg} onChange={e => setForm({...form, recommendation_msg:e.target.value})} placeholder="This looks like a critical incident. I will raise a ticket in INFRA." />
                            </div>
                            <div className="tk-rf-field tk-rf-field--full">
                                <label>Immediate Steps for User <span className="tk-rf-hint">(one per line — shown to user before creating ticket)</span></label>
                                <textarea className="tk-chat-input tk-textarea" rows={5} value={form.steps} onChange={e => setForm({...form, steps:e.target.value})} placeholder={'Check if instance is reachable: ping <IP>\nSSH into the server\nCheck CloudWatch alarms'} />
                            </div>
                        </div>
                        <div className="tk-rule-form-footer">
                            <button className="tk-btn tk-btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
                            <button className="tk-btn tk-btn--primary" onClick={save} disabled={saving || !form.name.trim()}>
                                {saving ? <><span className="tk-spinner" /> Saving…</> : '💾 Save Rule'}
                            </button>
                        </div>
                    </div>
                ) : (
                    /* ── RULES LIST ─────────────────────────────── */
                    <div className="tk-modal-body">
                        {loading ? (
                            <div className="tk-empty"><span className="tk-spinner" /> Loading rules…</div>
                        ) : rules.length === 0 ? (
                            <div className="tk-empty">
                                <div style={{ fontSize:36, opacity:0.3 }}>⚙️</div>
                                <p>No rules yet. Add your first rule to guide ticket creation.</p>
                                <button className="tk-btn tk-btn--primary" onClick={openNew}>+ Add First Rule</button>
                            </div>
                        ) : (
                            <div className="tk-rules-list">
                                {rules.map(r => (
                                    <div key={r.id} className={`tk-rule-card ${!r.is_active ? 'tk-rule-card--inactive' : ''}`}>
                                        <div className="tk-rule-card-top">
                                            <div className="tk-rule-card-left">
                                                <div className="tk-rule-name">{r.name}</div>
                                                <div className="tk-rule-desc">{r.description}</div>
                                                <div className="tk-rule-triggers">
                                                    {(r.triggers || []).slice(0,5).map(t => (
                                                        <span key={t} className="tk-trigger-chip">{t}</span>
                                                    ))}
                                                    {(r.triggers || []).length > 5 && <span className="tk-trigger-chip tk-trigger-chip--more">+{r.triggers.length-5}</span>}
                                                </div>
                                            </div>
                                            <div className="tk-rule-card-right">
                                                <div className="tk-rule-meta">
                                                    <span className="tk-proj-badge">{r.project_key}</span>
                                                    <span className="tk-type-tag">{r.issue_type_name}</span>
                                                    {r.priority && <span style={{ fontSize:11, fontWeight:700, color: PRIO_COLOR[r.priority] || '#6b7280' }}>{r.priority}</span>}
                                                </div>
                                                <div className="tk-rule-actions">
                                                    <label className="tk-toggle">
                                                        <input type="checkbox" checked={r.is_active} onChange={e => toggle(r.id, e.target.checked)} />
                                                        <span className="tk-toggle-slider" />
                                                    </label>
                                                    <button className="tk-action-btn" onClick={() => openEdit(r)}>✏️</button>
                                                    <button className="tk-action-btn tk-action-btn--del" onClick={() => remove(r.id)}>🗑</button>
                                                </div>
                                            </div>
                                        </div>
                                        {(r.steps || []).length > 0 && (
                                            <div className="tk-rule-steps">
                                                <span className="tk-rule-steps-label">Steps:</span>
                                                {(r.steps || []).slice(0,3).map((s,i) => (
                                                    <span key={i} className="tk-rule-step-preview">{i+1}. {s.length > 60 ? s.slice(0,60)+'…' : s}</span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/* ══════════════════════════════════════════════════════════════
   REVIEW PANEL
   ══════════════════════════════════════════════════════════════ */
function ReviewPanel({ draft, sessionId, authHeaders, onSubmit, onBack }) {
    const [fields,     setFields]     = useState(draft?.collected_fields || {});
    const [editKey,    setEditKey]    = useState(null);
    const [editVal,    setEditVal]    = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error,      setError]      = useState('');

    const visible = Object.entries(fields).filter(([k]) => !k.startsWith('_hint'));

    const saveEdit = async (key) => {
        try {
            const res  = await fetch(`${API}/api/tickets/chat/${sessionId}/field`, {
                method: 'PUT', headers: authHeaders,
                body:   JSON.stringify({ fieldKey: key, value: editVal, display: editVal }),
            });
            const data = await res.json();
            if (data.fields) setFields(data.fields);
        } catch { /* silent */ }
        setEditKey(null);
    };

    const handleSubmit = async () => {
        setSubmitting(true); setError('');
        try {
            const res  = await fetch(`${API}/api/tickets/chat/${sessionId}/submit`, {
                method: 'POST', headers: authHeaders,
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Submit failed');
            onSubmit(data);
        } catch (err) { setError(err.message); }
        finally { setSubmitting(false); }
    };

    return (
        <div className="tk-review">
            <div className="tk-review-hdr">
                <span className="tk-review-hdr-icon">📋</span>
                <div>
                    <h3 className="tk-review-title">Review Your Ticket</h3>
                    <p className="tk-review-sub">
                        <strong>{draft?.project_key}</strong> · {draft?.issue_type_name}
                        <em> — click any field to edit</em>
                    </p>
                </div>
            </div>

            <div className="tk-review-fields">
                {visible.map(([key, fd]) => (
                    <div key={key} className="tk-rf">
                        <span className="tk-rf-label">{fd.name}</span>
                        {editKey === key ? (
                            <div className="tk-rf-edit-row">
                                <input
                                    className="tk-rf-input"
                                    autoFocus
                                    value={editVal}
                                    onChange={e => setEditVal(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter')  saveEdit(key);
                                        if (e.key === 'Escape') setEditKey(null);
                                    }}
                                />
                                <button className="tk-rf-ok" onClick={() => saveEdit(key)}>✓</button>
                                <button className="tk-rf-x"  onClick={() => setEditKey(null)}>✕</button>
                            </div>
                        ) : (
                            <button className="tk-rf-value" onClick={() => { setEditKey(key); setEditVal(fd.display || fd.value || ''); }}>
                                {fd.display || fd.value || '—'}
                                <span className="tk-rf-edit-icon">✏</span>
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {error && <p className="tk-review-error">⚠️ {error}</p>}

            <div className="tk-review-footer">
                <button className="tk-btn tk-btn--ghost" onClick={onBack}>← Edit More</button>
                <button className="tk-btn tk-btn--primary" onClick={handleSubmit} disabled={submitting}>
                    {submitting ? <><span className="tk-spinner" /> Creating…</> : '🎫 Create Ticket'}
                </button>
            </div>
        </div>
    );
}

/* ══════════════════════════════════════════════════════════════
   CHAT PANEL
   ══════════════════════════════════════════════════════════════ */
function ChatPanel({ authHeaders, onTicketCreated }) {
    const [phase,     setPhase]     = useState('welcome');
    const [sessionId, setSessionId] = useState(null);
    const [messages,  setMessages]  = useState([]);
    const [input,     setInput]     = useState('');
    const [loading,   setLoading]   = useState(false);
    const [draft,     setDraft]     = useState(null);
    const [success,   setSuccess]   = useState(null);
    const endRef = useRef(null);

    useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

    const addMsg = (role, text, extra = {}) =>
        setMessages(p => [...p, { id: Date.now() + Math.random(), role, text, ...extra }]);

    const startSession = async (msg = 'I want to raise a ticket') => {
        if (!msg?.trim()) return;
        setPhase('chat'); setLoading(true); setMessages([]); setDraft(null);
        addMsg('user', msg.trim());
        setInput('');
        try {
            const res  = await fetch(`${API}/api/tickets/chat/start`, {
                method: 'POST', headers: authHeaders,
                body:   JSON.stringify({ message: msg.trim() }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Server error');
            setSessionId(data.sessionId);
            setDraft(data.draft);
            addMsg('bot', data.message, { options: data.options, type: data.type, rule: data.rule });
            if (data.type === 'review_ready') setTimeout(() => setPhase('review'), 500);
        } catch (err) {
            addMsg('bot', `⚠️ ${err.message || 'Connection error. Please check if the backend server is running.'}`);
        } finally { setLoading(false); }
    };

    const sendMsg = async (text) => {
        if (!text?.trim() || loading || !sessionId) return;
        setInput('');
        addMsg('user', text.trim());
        setLoading(true);
        try {
            const res  = await fetch(`${API}/api/tickets/chat/${sessionId}/message`, {
                method: 'POST', headers: authHeaders,
                body:   JSON.stringify({ message: text.trim() }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Server error');
            setDraft(data.draft);
            addMsg('bot', data.message, { options: data.options, type: data.type });
            if (data.type === 'review_ready') setTimeout(() => setPhase('review'), 500);
        } catch (err) {
            addMsg('bot', `⚠️ ${err.message || 'Error. Please try again.'}`);
        } finally { setLoading(false); }
    };

    const onSubmitted = (info) => {
        setSuccess(info); setPhase('success');
        onTicketCreated?.();
    };

    const reset = () => { setPhase('welcome'); setMessages([]); setDraft(null); setSuccess(null); setInput(''); };

    /* ── WELCOME ─────────────────────────────────────────────── */
    if (phase === 'welcome') return (
        <div className="tk-welcome">
            <div className="tk-welcome-bot">🤖</div>
            <h3 className="tk-welcome-title">AI Ticket Assistant</h3>
            <p className="tk-welcome-sub">
                Describe your IT issue and I'll guide you through raising the right Jira ticket — step by step.
            </p>
            <div className="tk-quick-grid">
                {[
                    { icon: '🖥️', text: 'Production server is down' },
                    { icon: '🗄️', text: 'Database connection failures' },
                    { icon: '🌐', text: 'VPN not working' },
                    { icon: '☁️', text: 'Need a new EC2 instance' },
                    { icon: '🔐', text: 'Need AWS console access' },
                    { icon: '🔒', text: 'SSL certificate expired' },
                ].map(q => (
                    <button key={q.text} className="tk-quick-card" onClick={() => startSession(q.text)}>
                        <span className="tk-quick-card-icon">{q.icon}</span>
                        <span className="tk-quick-card-text">{q.text}</span>
                    </button>
                ))}
            </div>
            <div className="tk-welcome-divider">or describe your issue below</div>
            <div className="tk-welcome-input-row">
                <input
                    className="tk-chat-input"
                    placeholder="e.g. My production database is down…"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && startSession(input)}
                />
                <button className="tk-btn tk-btn--primary" onClick={() => startSession(input)} disabled={!input.trim()}>
                    Start →
                </button>
            </div>
        </div>
    );

    /* ── SUCCESS ─────────────────────────────────────────────── */
    if (phase === 'success') return (
        <div className="tk-success">
            <div className="tk-success-ring">✅</div>
            <h3 className="tk-success-title">Ticket Created!</h3>
            <div className="tk-success-key">{success?.ticketKey}</div>
            <p className="tk-success-summary">{success?.summary}</p>
            <div className="tk-success-btns">
                {success?.ticketUrl && (
                    <a className="tk-btn tk-btn--primary" href={success.ticketUrl} target="_blank" rel="noopener noreferrer">
                        View in Jira →
                    </a>
                )}
                <button className="tk-btn tk-btn--ghost" onClick={reset}>Raise Another</button>
            </div>
        </div>
    );

    /* ── REVIEW ──────────────────────────────────────────────── */
    if (phase === 'review') return (
        <ReviewPanel
            draft={draft}
            sessionId={sessionId}
            authHeaders={authHeaders}
            onSubmit={onSubmitted}
            onBack={() => setPhase('chat')}
        />
    );

    /* ── CHAT ────────────────────────────────────────────────── */
    const lastBot = [...messages].reverse().find(m => m.role === 'bot');

    return (
        <div className="tk-chat">
            <div className="tk-chat-msgs">
                {messages.map(m => (
                    <div key={m.id} className={`tk-msg tk-msg--${m.role}`}>
                        {m.role === 'bot' && <span className="tk-msg-av">🤖</span>}
                        <div className="tk-msg-bubble">
                            {/* Rule recommendation card */}
                            {m.type === 'rule_match' && m.rule && (
                                <div className="tk-rule-rec-card">
                                    <div className="tk-rule-rec-badge">⚡ Rule Matched: {m.rule.name}</div>
                                    <div className="tk-rule-rec-meta">
                                        <span className="tk-proj-badge">{m.rule.project_key}</span>
                                        <span className="tk-type-tag">{m.rule.issue_type_name}</span>
                                        <span className="tk-priority-tag" style={{ color: { Critical:'#ef4444', High:'#f97316', Medium:'#3b82f6', Low:'#22c55e' }[m.rule.priority] || '#6b7280' }}>
                                            {m.rule.priority}
                                        </span>
                                    </div>
                                    {m.rule.steps?.length > 0 && (
                                        <div className="tk-rule-rec-steps">
                                            <div className="tk-rule-rec-steps-title">📋 Immediate steps to try:</div>
                                            <ol className="tk-rule-rec-steps-list">
                                                {m.rule.steps.map((s, i) => <li key={i}>{s}</li>)}
                                            </ol>
                                        </div>
                                    )}
                                </div>
                            )}
                            {/* Normal message text */}
                            {m.text.split('\n').map((line, i) => (
                                <p key={i} dangerouslySetInnerHTML={{
                                    __html: (line || '&nbsp;')
                                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                                        .replace(/_(.*?)_/g, '<em>$1</em>')
                                }} />
                            ))}
                        </div>
                        {m.role === 'user' && <span className="tk-msg-av tk-msg-av--user">👤</span>}
                    </div>
                ))}
                {loading && (
                    <div className="tk-msg tk-msg--bot">
                        <span className="tk-msg-av">🤖</span>
                        <div className="tk-msg-bubble tk-typing"><span /><span /><span /></div>
                    </div>
                )}
                <div ref={endRef} />
            </div>

            {/* Option chips */}
            {!loading && lastBot?.options?.length > 0 && (
                <div className="tk-chips-row">
                    {lastBot.options.map((o, i) => (
                        <button key={i} className="tk-chip" onClick={() => sendMsg(o.label || o.value)}>
                            <span className="tk-chip-label">{o.label}</span>
                            {o.description && <span className="tk-chip-desc">{o.description}</span>}
                        </button>
                    ))}
                </div>
            )}

            <div className="tk-chat-bar">
                <input
                    className="tk-chat-input"
                    placeholder="Type your answer or pick an option above…"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendMsg(input)}
                    disabled={loading}
                />
                <button className="tk-send-btn" onClick={() => sendMsg(input)} disabled={loading || !input.trim()}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                        <line x1="22" y1="2" x2="11" y2="13"/>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                </button>
            </div>
        </div>
    );
}

/* ══════════════════════════════════════════════════════════════
   MAIN PAGE
   ══════════════════════════════════════════════════════════════ */
export default function TicketsPage() {
    const { token }                   = useAuth();
    const [stats,      setStats]      = useState(null);
    const [history,    setHistory]    = useState([]);
    const [loadH,      setLoadH]      = useState(true);
    const [syncing,    setSyncing]    = useState(false);
    const [syncMsg,    setSyncMsg]    = useState('');
    const [showTickets,setShowTickets]= useState(false);
    const [showStats,  setShowStats]  = useState(false);
    const [showRules,  setShowRules]  = useState(false);

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const loadStats = async () => {
        try {
            const d = await (await fetch(`${API}/api/tickets/stats`,   { headers })).json();
            setStats(d.stats);
        } catch { /* silent */ }
    };
    const loadHistory = async () => {
        setLoadH(true);
        try {
            const d = await (await fetch(`${API}/api/tickets/history`, { headers })).json();
            setHistory(d.tickets || []);
        } catch { /* silent */ }
        finally { setLoadH(false); }
    };

    useEffect(() => { loadStats(); loadHistory(); }, []);

    const handleSync = async () => {
        setSyncing(true); setSyncMsg('');
        try {
            const res  = await fetch(`${API}/api/tickets/jira/sync`, { method: 'POST', headers });
            const data = await res.json();
            setSyncMsg(data.error ? `⚠️ ${data.error}` : `✅ ${data.message}`);
            if (!data.error) { loadStats(); loadHistory(); }
        } catch (err) { setSyncMsg(`⚠️ ${err.message}`); }
        finally { setSyncing(false); }
    };

    const STAT_CARDS = [
        { label: 'Total Raised',  value: stats?.total       ?? '—', icon: '🎫', color: '#3b82f6' },
        { label: 'Open',          value: stats?.open        ?? '—', icon: '📂', color: '#f59e0b' },
        { label: 'Created Today', value: stats?.today       ?? '—', icon: '📅', color: '#22c55e' },
        { label: 'By AI Bot',     value: stats?.by_bot      ?? '—', icon: '🤖', color: '#8b5cf6' },
        { label: 'Top Project',   value: stats?.top_project || '—', icon: '🏆', color: '#f05a28' },
    ];

    return (
        <div className="tk-page">

            {/* ── Header ──────────────────────────────────────── */}
            <div className="tk-header">
                <div>
                    <h1 className="tk-title">Jira <span className="tk-accent">Ticket Management</span></h1>
                    <p className="tk-subtitle">Raise infra tickets via AI chatbot · Powered by your Jira instance</p>
                </div>
                <div className="tk-header-actions">
                    {syncMsg && <span className="tk-sync-msg">{syncMsg}</span>}
                    <button className="tk-btn tk-btn--ghost tk-btn--sm" onClick={handleSync} disabled={syncing}>
                        {syncing ? <><span className="tk-spinner" /> Syncing…</> : '🔄 Sync Jira'}
                    </button>
                    <button className="tk-btn tk-btn--ghost tk-btn--sm" onClick={() => { loadHistory(); setShowStats(true); }}>
                        📊 Stats
                    </button>
                    <button className="tk-btn tk-btn--ghost tk-btn--sm" onClick={() => setShowRules(true)}>
                        ⚙️ Rules
                    </button>
                    <button className="tk-btn tk-btn--primary tk-btn--sm" onClick={() => { loadHistory(); setShowTickets(true); }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>
                        View All Tickets
                    </button>
                </div>
            </div>

            {/* ── Stats strip ─────────────────────────────────── */}
            <div className="tk-stats">
                {STAT_CARDS.map(s => (
                    <div key={s.label} className="tk-stat" style={{ '--tk-c': s.color }}>
                        <div className="tk-stat-icon">{s.icon}</div>
                        <div className="tk-stat-val" style={{ color: s.color }}>{s.value}</div>
                        <div className="tk-stat-lbl">{s.label}</div>
                    </div>
                ))}
            </div>

            {/* ── Full-width Chat ──────────────────────────────── */}
            <div className="tk-chat-card">
                <div className="tk-panel-hdr">
                    <span className="tk-panel-dot" />
                    <span className="tk-panel-title">AI Ticket Assistant</span>
                    <span className="tk-panel-badge">🤖 Bot-driven flow</span>
                </div>
                <ChatPanel
                    authHeaders={headers}
                    onTicketCreated={() => { loadStats(); loadHistory(); }}
                />
            </div>

            {/* ── Modals ──────────────────────────────────────── */}
            {showTickets && (
                <AllTicketsModal
                    tickets={history}
                    loading={loadH}
                    onClose={() => setShowTickets(false)}
                />
            )}
            {showRules && (
                <RulesModal
                    authHeaders={headers}
                    onClose={() => setShowRules(false)}
                />
            )}
            {showStats && (
                <StatsModal
                    tickets={history}
                    stats={stats}
                    onClose={() => setShowStats(false)}
                />
            )}
        </div>
    );
}
