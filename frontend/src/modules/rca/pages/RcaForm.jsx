import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const SECTIONS = ['General Info', 'Incident Summary', 'Timeline', 'Root Cause', 'Resolution', 'Actions', 'Lessons Learned', 'Approval'];

const BLANK_FORM = {
    incident_id: '', title: '', priority: 'Medium', severity: 'Medium',
    category: 'Infrastructure', environment: 'Production',
    service_application: '', incident_date: new Date().toISOString().split('T')[0],
    detected_at: '', resolved_at: '', duration_mins: 0,
    reported_by: '', assigned_team: '', rca_owner: '',
    affected_systems: '', affected_users: 0,
    what_happened: '', detection_method: '', customer_impact: '',
    business_impact: '',
    root_cause: '', trigger_event: '', contributing_factors: '',
    dependency_failure: '', monitoring_gap: '', process_failure: '',
    methodology: 'Technical RCA', five_whys: ['', '', '', '', ''],
    immediate_actions: '', temporary_workaround: '', permanent_fix: '', recovery_actions: '',
    corrective_actions: [{ task: '', owner: '', due_date: '', priority: 'Medium', status: 'Open' }],
    monitoring_improvements: '', alert_improvements: '', automation_improvements: '',
    sop_improvements: '', architecture_improvements: '',
    what_went_well: '', what_failed: '', improvement_areas: '', recommendations: '',
    status: 'Draft', reviewer: '', approver: ''
};

// Safe helper to format ISO datetime for datetime-local input
const toLocalDT = (iso) => {
    if (!iso) return '';
    try { return new Date(iso).toISOString().slice(0, 16); } catch { return ''; }
};

// Safe parse for JSONB arrays from DB
const safeParse = (val, fallback) => {
    if (Array.isArray(val)) return val;
    try { return JSON.parse(val) || fallback; } catch { return fallback; }
};

const fld = (label, key, form, setForm, type='text', opts=null) => (
    <div className="form-group" style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-3)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</label>
        {opts ? (
            <select className="input-3d" value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })}>
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
        ) : type === 'textarea' ? (
            <textarea className="input-3d" rows={2} value={form[key] || ''}
                onChange={e => setForm({ ...form, [key]: e.target.value })}
                style={{ resize: 'vertical', minHeight: 64 }} />
        ) : type === 'datetime-local' ? (
            <input className="input-3d" type="datetime-local" value={toLocalDT(form[key])}
                onChange={e => setForm({ ...form, [key]: e.target.value })} />
        ) : (
            <input className="input-3d" type={type} value={form[key] ?? ''}
                onChange={e => setForm({ ...form, [key]: type === 'number' ? Number(e.target.value) : e.target.value })} />
        )}
    </div>
);


export default function RcaForm({ rcaId, onBack }) {
    const { token } = useAuth();
    const [form, setForm] = useState(BLANK_FORM);
    const [activeSection, setActiveSection] = useState(0);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    useEffect(() => {
        if (rcaId) {
            setLoading(true);
            Promise.all([
                fetch(`${API}/api/rca/${rcaId}`, { headers }),
                fetch(`${API}/api/rca/${rcaId}/comments`, { headers })
            ]).then(async ([r, c]) => {
                if (r.ok) {
                    const d = await r.json();
                    // Normalize JSONB fields that may arrive as strings
                    d.five_whys = safeParse(d.five_whys, ['','','','','']);
                    d.corrective_actions = safeParse(d.corrective_actions, [{ task:'', owner:'', due_date:'', priority:'Medium', status:'Open' }]);
                    // Normalize date fields
                    if (d.incident_date) d.incident_date = d.incident_date.split('T')[0];
                    setForm({ ...BLANK_FORM, ...d });
                }
                if (c.ok) { const d = await c.json(); setComments(d.comments || []); }
            }).finally(() => setLoading(false));
        }
    }, [rcaId]);

    const save = async (e) => {
        e?.preventDefault();
        setSaving(true);
        try {
            const method = rcaId ? 'PUT' : 'POST';
            const url = rcaId ? `${API}/api/rca/${rcaId}` : `${API}/api/rca`;
            const res = await fetch(url, { method, headers, body: JSON.stringify(form) });
            if (!res.ok) throw new Error('Save failed');
            if (!rcaId) {
                const d = await res.json();
                alert(`RCA created! ID: ${d.id}`);
                onBack();
            } else {
                alert('Saved successfully!');
            }
        } catch (err) { alert(err.message); }
        finally { setSaving(false); }
    };

    const submitForApproval = async () => {
        if (!rcaId) { alert('Save first before submitting.'); return; }
        await fetch(`${API}/api/rca/${rcaId}/submit`, { method: 'POST', headers });
        setForm(f => ({ ...f, status: 'Pending Approval' }));
        alert('Submitted for approval!');
    };

    const handleApprove = async () => {
        await fetch(`${API}/api/rca/${rcaId}/approve`, { method: 'POST', headers, body: JSON.stringify({ approvedBy: form.approver || 'Admin' }) });
        setForm(f => ({ ...f, status: 'Approved' }));
        alert('RCA Approved!');
    };

    const handleReject = async () => {
        const reason = prompt('Rejection reason:');
        if (!reason) return;
        await fetch(`${API}/api/rca/${rcaId}/reject`, { method: 'POST', headers, body: JSON.stringify({ rejectedBy: form.reviewer || 'Admin', reason }) });
        setForm(f => ({ ...f, status: 'Rejected' }));
    };

    const postComment = async () => {
        if (!newComment.trim() || !rcaId) return;
        const res = await fetch(`${API}/api/rca/${rcaId}/comments`, {
            method: 'POST', headers,
            body: JSON.stringify({ author: form.reported_by || 'User', comment: newComment })
        });
        if (res.ok) { const d = await res.json(); setComments(c => [...c, d]); setNewComment(''); }
    };

    const updateWhy = (i, val) => {
        const w = [...form.five_whys]; w[i] = val; setForm({ ...form, five_whys: w });
    };

    const updateCA = (i, key, val) => {
        const ca = [...form.corrective_actions]; ca[i] = { ...ca[i], [key]: val }; setForm({ ...form, corrective_actions: ca });
    };

    const addCA = () => setForm(f => ({ ...f, corrective_actions: [...f.corrective_actions, { task: '', owner: '', due_date: '', priority: 'Medium', status: 'Open' }] }));
    const removeCA = i => setForm(f => ({ ...f, corrective_actions: f.corrective_actions.filter((_, idx) => idx !== i) }));

    if (loading) return <div className="page-content" style={{ padding: 40, textAlign: 'center' }}>Loading RCA...</div>;

    return (
        <div className="page-content">
            {/* Header */}
            <div className="page-header-3d">
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <button className="btn-3d btn-ghost-3d" onClick={onBack}>← Back</button>
                    <div>
                        <h1 style={{ margin: 0, fontSize: 22 }}>{rcaId ? `RCA: ${form.incident_id || '#' + rcaId}` : '🔍 New RCA Report'}</h1>
                        <div style={{ marginTop: 4 }}>
                            <span className={`status-badge-3d ${getStatusClass(form.status)}`}>
                                {form.status}
                            </span>
                        </div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn-3d btn-ghost-3d" onClick={save} disabled={saving}>{saving ? 'Saving...' : '💾 Save'}</button>
                    {form.status === 'Draft' && rcaId && <button className="btn-3d btn-primary-3d" onClick={submitForApproval}>📤 Submit for Approval</button>}
                    {form.status === 'Pending Approval' && <>
                        <button className="btn-3d" style={{ background: '#22c55e', color: '#fff' }} onClick={handleApprove}>✅ Approve</button>
                        <button className="btn-3d" style={{ background: '#ef4444', color: '#fff' }} onClick={handleReject}>❌ Reject</button>
                    </>}
                </div>
            </div>

            <div className="rca-form-layout">
                {/* Sidebar Nav */}
                <div className="card-3d rca-sidebar-nav">
                    {SECTIONS.map((s, i) => (
                        <button key={s} onClick={() => setActiveSection(i)}
                            className={`rca-nav-item ${activeSection === i ? 'active' : ''}`}
                        >
                            <span className="rca-nav-number">
                                {i + 1}
                            </span>
                            {s}
                        </button>
                    ))}
                </div>

                {/* Form Content */}
                <div className="card-3d" style={{ padding: '28px 32px', maxHeight: 'calc(100vh - 140px)', overflowY: 'auto' }}>

                    {/* Section 0: General Info */}
                    {activeSection === 0 && (
                        <div className="rca-form-section">
                            <h3>📋 General Info</h3>
                            <div className="rca-field-grid">
                                {fld('RCA ID', 'incident_id', form, setForm)}
                                {fld('Incident ID', 'incident_id', form, setForm)}
                                {fld('Title', 'title', form, setForm)}
                                {fld('Service / Application', 'service_application', form, setForm)}
                                {fld('Priority', 'priority', form, setForm, 'text', ['Critical', 'High', 'Medium', 'Low'])}
                                {fld('Severity', 'severity', form, setForm, 'text', ['Critical', 'High', 'Medium', 'Low'])}
                                {fld('Category', 'category', form, setForm, 'text', ['Infrastructure', 'Application', 'Database', 'Network', 'Security', 'Process'])}
                                {fld('Environment', 'environment', form, setForm, 'text', ['Production', 'Staging', 'UAT', 'Dev'])}
                                {fld('Incident Date', 'incident_date', form, setForm, 'date')}
                                {fld('Duration (mins)', 'duration_mins', form, setForm, 'number')}
                                {fld('Reported By', 'reported_by', form, setForm)}
                                {fld('RCA Owner', 'rca_owner', form, setForm)}
                                {fld('Assigned Team', 'assigned_team', form, setForm, 'text', ['DBA', 'Cloud Network', 'AWS Support', 'Cloud Operation', 'EKS Support', 'DevSecOps', 'Azure Support', 'Floor Manager'])}
                                {fld('Status', 'status', form, setForm, 'text', ['Draft', 'Pending Approval', 'Approved', 'Closed', 'Rejected'])}
                            </div>
                        </div>
                    )}

                    {/* Section 1: Incident Summary */}
                    {activeSection === 1 && (
                        <div className="rca-form-section">
                            <h3>📄 Incident Summary</h3>
                            {fld('What Happened?', 'what_happened', form, setForm, 'textarea')}
                            {fld('Detection Method', 'detection_method', form, setForm, 'text', ['Monitoring Alert', 'Customer Report', 'Internal Discovery', 'Automated Detection', 'Log Analysis'])}
                            {fld('Customer Impact', 'customer_impact', form, setForm, 'textarea')}
                            {fld('Business Impact', 'business_impact', form, setForm, 'textarea')}
                            {fld('Systems Affected', 'affected_systems', form, setForm, 'textarea')}
                            {fld('Affected Users (count)', 'affected_users', form, setForm, 'number')}
                        </div>
                    )}

                    {/* Section 2: Timeline */}
                    {activeSection === 2 && (
                        <div className="rca-form-section">
                            <h3>⏱ Incident Timeline</h3>
                            <div className="rca-field-grid">
                                {[
                                    ['Detected At', 'detected_at', 'datetime-local'],
                                    ['Resolved At', 'resolved_at', 'datetime-local']
                                ].map(([label, key, type]) => fld(label, key, form, setForm, type))}
                            </div>
                            <div style={{ marginTop: 16 }}>
                                {[
                                    ['🔍 Detection', 'timeline_detection'],
                                    ['🔬 Investigation', 'timeline_investigation'],
                                    ['🛡 Mitigation', 'timeline_mitigation'],
                                    ['♻️ Recovery', 'timeline_recovery'],
                                    ['✅ Closure', 'timeline_closure']
                                ].map(([label, key]) => fld(label, key, form, setForm, 'textarea'))}
                            </div>
                        </div>
                    )}

                    {/* Section 3: Root Cause */}
                    {activeSection === 3 && (
                        <div className="rca-form-section">
                            <h3>🔬 Root Cause Analysis</h3>
                            {fld('Methodology', 'methodology', form, setForm, 'text', ['5 Whys', 'Fishbone Analysis', 'Technical RCA', 'Process RCA'])}
                            {fld('Root Cause', 'root_cause', form, setForm, 'textarea')}
                            {fld('Trigger Event', 'trigger_event', form, setForm, 'textarea')}
                            {fld('Contributing Factors', 'contributing_factors', form, setForm, 'textarea')}
                            {fld('Dependency Failure', 'dependency_failure', form, setForm, 'textarea')}
                            {fld('Monitoring Gap', 'monitoring_gap', form, setForm, 'textarea')}
                            {fld('Process Failure', 'process_failure', form, setForm, 'textarea')}
                            {form.methodology === '5 Whys' && (
                                <div style={{ marginTop: 24 }}>
                                    <label style={{ fontWeight: 700, display: 'block', marginBottom: 16 }}>5 Whys Analysis</label>
                                    {form.five_whys.map((w, i) => (
                                        <div className="form-group" style={{ marginBottom: 12 }} key={i}>
                                            <label style={{ fontSize: 12, color: 'var(--text-3)' }}>Why #{i + 1}</label>
                                            <input className="input-3d" value={w} onChange={e => updateWhy(i, e.target.value)} placeholder={`Why #${i + 1}...`} />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Section 4: Resolution */}
                    {activeSection === 4 && (
                        <div className="rca-form-section">
                            <h3>🛠 Resolution Details</h3>
                            {fld('Immediate Fix Applied', 'immediate_actions', form, setForm, 'textarea')}
                            {fld('Temporary Workaround', 'temporary_workaround', form, setForm, 'textarea')}
                            {fld('Permanent Fix', 'permanent_fix', form, setForm, 'textarea')}
                            {fld('Recovery Actions', 'recovery_actions', form, setForm, 'textarea')}
                        </div>
                    )}

                    {/* Section 5: Corrective & Preventive Actions */}
                    {activeSection === 5 && (
                        <div className="rca-form-section">
                            <h3>✅ Corrective & Preventive Actions</h3>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <h4 style={{ margin: 0 }}>Corrective Actions</h4>
                                <button className="btn-3d btn-sm" onClick={addCA}>+ Add Action</button>
                            </div>
                            {form.corrective_actions.map((ca, i) => (
                                <div key={i} className="ca-item">
                                    <div className="ca-grid">
                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Task</label>
                                            <input className="input-3d" value={ca.task} onChange={e => updateCA(i, 'task', e.target.value)} placeholder="Task description" />
                                        </div>
                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Owner</label>
                                            <input className="input-3d" value={ca.owner} onChange={e => updateCA(i, 'owner', e.target.value)} placeholder="Owner" />
                                        </div>
                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Due Date</label>
                                            <input className="input-3d" type="date" value={ca.due_date} onChange={e => updateCA(i, 'due_date', e.target.value)} />
                                        </div>
                                        <div className="form-group" style={{ margin: 0 }}>
                                            <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Status</label>
                                            <select className="input-3d" value={ca.status} onChange={e => updateCA(i, 'status', e.target.value)}>
                                                {['Open', 'In Progress', 'Completed', 'Deferred'].map(s => <option key={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <button onClick={() => removeCA(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: 16, paddingBottom: 4 }}>✕</button>
                                    </div>
                                </div>
                            ))}

                            <h4 style={{ margin: '24px 0 16px' }}>Preventive Actions</h4>
                            {fld('Monitoring Improvements', 'monitoring_improvements', form, setForm, 'textarea')}
                            {fld('Alert Improvements', 'alert_improvements', form, setForm, 'textarea')}
                            {fld('Automation Improvements', 'automation_improvements', form, setForm, 'textarea')}
                            {fld('SOP Improvements', 'sop_improvements', form, setForm, 'textarea')}
                            {fld('Architecture Improvements', 'architecture_improvements', form, setForm, 'textarea')}
                        </div>
                    )}

                    {/* Section 6: Lessons Learned */}
                    {activeSection === 6 && (
                        <div className="rca-form-section">
                            <h3>📚 Lessons Learned</h3>
                            {fld('What Went Well', 'what_went_well', form, setForm, 'textarea')}
                            {fld('What Failed', 'what_failed', form, setForm, 'textarea')}
                            {fld('Improvement Areas', 'improvement_areas', form, setForm, 'textarea')}
                            {fld('Recommendations', 'recommendations', form, setForm, 'textarea')}
                        </div>
                    )}

                    {/* Section 7: Approval & Comments */}
                    {activeSection === 7 && (
                        <div className="rca-form-section">
                            <h3>🔐 Approval Workflow</h3>
                            <div className="rca-field-grid">
                                {fld('Reviewer', 'reviewer', form, setForm)}
                                {fld('Approver', 'approver', form, setForm)}
                            </div>

                            <div style={{ display: 'flex', gap: 12, marginBottom: 32 }}>
                                {form.status === 'Draft' && rcaId && <button className="btn-3d btn-primary-3d" onClick={submitForApproval}>📤 Submit for Approval</button>}
                                {form.status === 'Pending Approval' && <>
                                    <button className="btn-3d" style={{ background: '#22c55e', color: '#fff' }} onClick={handleApprove}>✅ Approve</button>
                                    <button className="btn-3d" style={{ background: '#ef4444', color: '#fff' }} onClick={handleReject}>❌ Reject</button>
                                </>}
                                {form.status === 'Approved' && (
                                    <button className="btn-3d" style={{ background: '#3b82f6', color: '#fff' }} onClick={async () => {
                                        await fetch(`${API}/api/rca/${rcaId}`, { method: 'PUT', headers, body: JSON.stringify({ status: 'Closed' }) });
                                        setForm(f => ({ ...f, status: 'Closed' }));
                                    }}>🔒 Mark as Closed</button>
                                )}
                            </div>

                            <h4 style={{ marginBottom: 16 }}>💬 Comments & Activity</h4>
                            <div style={{ maxHeight: 300, overflowY: 'auto', marginBottom: 16 }}>
                                {comments.length === 0 ? (
                                    <p style={{ color: 'var(--text-3)', fontSize: 13 }}>No comments yet.</p>
                                ) : comments.map((c, i) => (
                                    <div key={i} className={`comment-bubble ${c.type === 'approval' ? 'type-approval' : c.type === 'rejection' ? 'type-rejection' : ''}`}>
                                        <div className="comment-header">
                                            <span className="comment-author">{c.author}</span>
                                            <span className="comment-date">{new Date(c.created_at).toLocaleString()}</span>
                                        </div>
                                        <p className="comment-text">{c.comment}</p>
                                    </div>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input className="input-3d" value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Add a comment..." style={{ flex: 1 }} onKeyDown={e => e.key === 'Enter' && postComment()} />
                                <button className="btn-3d btn-primary-3d" onClick={postComment}>Post</button>
                            </div>
                        </div>
                    )}

                    {/* Footer navigation */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--card-border)' }}>
                        <button className="btn-3d btn-ghost-3d" onClick={() => setActiveSection(s => Math.max(0, s - 1))} disabled={activeSection === 0}>← Previous</button>
                        <button className="btn-3d btn-primary-3d" onClick={() => activeSection === SECTIONS.length - 1 ? save() : setActiveSection(s => s + 1)}>
                            {activeSection === SECTIONS.length - 1 ? (saving ? 'Saving...' : '💾 Save RCA') : 'Next →'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
