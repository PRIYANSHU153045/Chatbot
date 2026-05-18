import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Rca.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const APPS_KEY = 'il_known_apps';
const loadKnownApps = () => {
    try { return JSON.parse(localStorage.getItem(APPS_KEY) || '[]'); } catch { return []; }
};

const SECTIONS = [
    { label: 'General Info',      icon: '📋' },
    { label: 'Incident Summary',  icon: '📄' },
    { label: 'Timeline',          icon: '⏱' },
    { label: 'Root Cause',        icon: '🔬' },
    { label: 'Resolution',        icon: '🛠' },
    { label: 'Actions',           icon: '✅' },
    { label: 'Lessons Learned',   icon: '📚' },
    { label: 'Approval',          icon: '🔐' },
];

const STATUS_CFG = {
    'Draft':            { color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
    'Pending Approval': { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
    'Approved':         { color: '#22c55e', bg: 'rgba(34,197,94,0.12)'  },
    'Closed':           { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
    'Rejected':         { color: '#ef4444', bg: 'rgba(239,68,68,0.12)'  },
};

const BLANK_FORM = {
    incident_id: '', title: '', priority: 'Medium', severity: 'Medium',
    category: 'Infrastructure', environment: 'Production',
    service_application: '', incident_date: new Date().toISOString().split('T')[0],
    detected_at: '', resolved_at: '', duration_mins: 0,
    reported_by: '', assigned_team: '', rca_owner: '',
    affected_systems: '', affected_users: 0,
    what_happened: '', detection_method: 'Monitoring Alert', customer_impact: '',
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

const toLocalDT = (iso) => { if (!iso) return ''; try { return new Date(iso).toISOString().slice(0, 16); } catch { return ''; } };
const safeParse = (val, fallback) => { if (Array.isArray(val)) return val; try { return JSON.parse(val) || fallback; } catch { return fallback; } };

/* ── Consistent field component ─────────────────────────── */
function Field({ label, hint, children, span }) {
    return (
        <div className={`rcaf-field${span === 2 ? ' rcaf-field--full' : ''}`}>
            <label className="rcaf-label">{label}</label>
            {hint && <span className="rcaf-hint">{hint}</span>}
            {children}
        </div>
    );
}

function Input({ value, onChange, type = 'text', placeholder = '' }) {
    return (
        <input
            className="rcaf-input"
            type={type}
            value={value ?? ''}
            placeholder={placeholder}
            onChange={e => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
        />
    );
}

function Textarea({ value, onChange, rows = 3, placeholder = '' }) {
    return (
        <textarea
            className="rcaf-input rcaf-textarea"
            rows={rows}
            value={value || ''}
            placeholder={placeholder}
            onChange={e => onChange(e.target.value)}
        />
    );
}

function Select({ value, onChange, options }) {
    return (
        <select className="rcaf-input rcaf-select" value={value || ''} onChange={e => onChange(e.target.value)}>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
    );
}

function SectionTitle({ icon, title, description }) {
    return (
        <div className="rcaf-section-title">
            <div className="rcaf-section-icon">{icon}</div>
            <div>
                <h3 className="rcaf-section-heading">{title}</h3>
                {description && <p className="rcaf-section-desc">{description}</p>}
            </div>
        </div>
    );
}

function Divider({ label }) {
    return (
        <div className="rcaf-divider">
            {label && <span className="rcaf-divider-label">{label}</span>}
        </div>
    );
}

/* ── Main form ───────────────────────────────────────────── */
export default function RcaForm({ rcaId, onBack }) {
    const { token }   = useAuth();
    const [form, setForm]             = useState(BLANK_FORM);
    const [activeSection, setSection] = useState(0);
    const [loading,  setLoading]      = useState(false);
    const [saving,   setSaving]       = useState(false);
    const [comments, setComments]     = useState([]);
    const [newComment, setNewComment] = useState('');
    const [toast, setToast]           = useState(null);

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const set = (key) => (val) => setForm(f => ({ ...f, [key]: val }));

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3200);
    };

    useEffect(() => {
        if (!rcaId) return;
        setLoading(true);
        Promise.all([
            fetch(`${API}/api/rca/${rcaId}`, { headers }),
            fetch(`${API}/api/rca/${rcaId}/comments`, { headers }),
        ]).then(async ([r, c]) => {
            if (r.ok) {
                const d = await r.json();
                d.five_whys         = safeParse(d.five_whys, ['','','','','']);
                d.corrective_actions = safeParse(d.corrective_actions, [{ task:'', owner:'', due_date:'', priority:'Medium', status:'Open' }]);
                if (d.incident_date) d.incident_date = d.incident_date.split('T')[0];
                setForm({ ...BLANK_FORM, ...d });
            }
            if (c.ok) { const d = await c.json(); setComments(d.comments || []); }
        }).finally(() => setLoading(false));
    }, [rcaId]);

    /* ── API actions ─────────────────────────────────────── */
    const save = async () => {
        setSaving(true);
        try {
            const method = rcaId ? 'PUT' : 'POST';
            const url    = rcaId ? `${API}/api/rca/${rcaId}` : `${API}/api/rca`;
            const res    = await fetch(url, { method, headers, body: JSON.stringify(form) });
            if (!res.ok) throw new Error('Save failed');
            if (!rcaId) { showToast('RCA created'); setTimeout(onBack, 1400); }
            else showToast('Saved successfully');
        } catch (err) { showToast(err.message, 'error'); }
        finally { setSaving(false); }
    };

    const submitForApproval = async () => {
        if (!rcaId) { showToast('Save first before submitting', 'error'); return; }
        await fetch(`${API}/api/rca/${rcaId}/submit`, { method: 'POST', headers });
        setForm(f => ({ ...f, status: 'Pending Approval' }));
        showToast('Submitted for approval');
    };

    const handleApprove = async () => {
        await fetch(`${API}/api/rca/${rcaId}/approve`, { method: 'POST', headers, body: JSON.stringify({ approvedBy: form.approver || 'Admin' }) });
        setForm(f => ({ ...f, status: 'Approved' }));
        showToast('RCA Approved');
    };

    const handleReject = async () => {
        const reason = window.prompt('Rejection reason:');
        if (!reason) return;
        await fetch(`${API}/api/rca/${rcaId}/reject`, { method: 'POST', headers, body: JSON.stringify({ rejectedBy: form.reviewer || 'Admin', reason }) });
        setForm(f => ({ ...f, status: 'Rejected' }));
        showToast('RCA Rejected');
    };

    const postComment = async () => {
        if (!newComment.trim() || !rcaId) return;
        const res = await fetch(`${API}/api/rca/${rcaId}/comments`, {
            method: 'POST', headers,
            body: JSON.stringify({ author: form.reported_by || 'User', comment: newComment }),
        });
        if (res.ok) { const d = await res.json(); setComments(c => [...c, d]); setNewComment(''); }
    };

    const updateWhy = (i, val) => { const w = [...form.five_whys]; w[i] = val; setForm(f => ({ ...f, five_whys: w })); };
    const updateCA  = (i, k, v) => { const ca = [...form.corrective_actions]; ca[i] = { ...ca[i], [k]: v }; setForm(f => ({ ...f, corrective_actions: ca })); };
    const addCA     = () => setForm(f => ({ ...f, corrective_actions: [...f.corrective_actions, { task:'', owner:'', due_date:'', priority:'Medium', status:'Open' }] }));
    const removeCA  = (i) => setForm(f => ({ ...f, corrective_actions: f.corrective_actions.filter((_, idx) => idx !== i) }));

    if (loading) return (
        <div className="rca-page" style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:300, gap:12, color:'var(--text-3)' }}>
            <span className="rca-spinner" /> Loading RCA…
        </div>
    );

    const sc = STATUS_CFG[form.status] || STATUS_CFG['Draft'];
    const isLast = activeSection === SECTIONS.length - 1;

    return (
        <div className="rca-page">

            {/* Toast */}
            {toast && (
                <div className={`rcaf-toast rcaf-toast--${toast.type}`}>
                    {toast.type === 'success' ? '✓' : '✕'} {toast.msg}
                </div>
            )}

            {/* ── Page header ──────────────────────────── */}
            <div className="rcaf-page-header">
                <div className="rcaf-header-left">
                    <button className="rca-btn rca-btn--ghost rca-btn--sm" onClick={onBack}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
                        Back
                    </button>
                    <div className="rcaf-title-block">
                        <h1 className="rcaf-page-title">
                            {rcaId ? (form.incident_id || `RCA #${rcaId}`) : 'New RCA Report'}
                        </h1>
                        <span className="rcaf-status-pill" style={{ color: sc.color, background: sc.bg }}>
                            {form.status}
                        </span>
                    </div>
                </div>
                <div className="rcaf-header-actions">
                    {form.status === 'Approved' && rcaId && (
                        <button className="rca-btn rca-btn--sm" style={{ background:'rgba(59,130,246,0.12)', border:'1px solid rgba(59,130,246,0.25)', color:'#3b82f6' }}
                            onClick={async () => {
                                await fetch(`${API}/api/rca/${rcaId}`, { method:'PUT', headers, body: JSON.stringify({ status:'Closed' }) });
                                setForm(f => ({ ...f, status:'Closed' }));
                                showToast('RCA closed');
                            }}>
                            🔒 Close RCA
                        </button>
                    )}
                    {form.status === 'Pending Approval' && (
                        <>
                            <button className="rca-btn rca-btn--sm" style={{ background:'rgba(239,68,68,0.12)', border:'1px solid rgba(239,68,68,0.25)', color:'#ef4444' }} onClick={handleReject}>Reject</button>
                            <button className="rca-btn rca-btn--sm" style={{ background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.25)', color:'#22c55e' }} onClick={handleApprove}>Approve</button>
                        </>
                    )}
                    {form.status === 'Draft' && rcaId && (
                        <button className="rca-btn rca-btn--ghost rca-btn--sm" onClick={submitForApproval}>📤 Submit</button>
                    )}
                    <button className="rca-btn rca-btn--primary rca-btn--sm" onClick={save} disabled={saving}>
                        {saving ? <><span className="rca-spinner" style={{ width:12, height:12, borderWidth:2 }} /> Saving…</> : '💾 Save'}
                    </button>
                </div>
            </div>

            {/* ── Layout ───────────────────────────────── */}
            <div className="rca-form-layout">

                {/* Sidebar */}
                <div className="rca-sidebar-nav">
                    {SECTIONS.map((s, i) => (
                        <button
                            key={s.label}
                            className={`rca-nav-item ${activeSection === i ? 'active' : ''}`}
                            onClick={() => setSection(i)}
                        >
                            <span className="rca-nav-number">{i + 1}</span>
                            <span className="rca-nav-label">{s.label}</span>
                        </button>
                    ))}
                </div>

                {/* Form card */}
                <div className="rca-form-card">
                  <div className="rcaf-section-scroll">

                    {/* ── 0: General Info ─────────────── */}
                    {activeSection === 0 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="📋" title="General Info" description="Core identifiers and ownership for this RCA report" />
                            <div className="rcaf-grid rcaf-grid--2">
                                <Field label="Incident ID">
                                    <Input value={form.incident_id} onChange={set('incident_id')} placeholder="e.g. INC-2026-0042" />
                                </Field>
                                <Field label="Title">
                                    <Input value={form.title} onChange={set('title')} placeholder="Short descriptive title" />
                                </Field>
                                <Field label="Service / Application">
                                    <select
                                        className="rcaf-input rcaf-select"
                                        value={form.service_application || 'General'}
                                        onChange={e => set('service_application')(e.target.value)}
                                    >
                                        <option value="General">General</option>
                                        {loadKnownApps().map(a => <option key={a} value={a}>{a}</option>)}
                                    </select>
                                </Field>
                                <Field label="Assigned Team">
                                    <Select value={form.assigned_team} onChange={set('assigned_team')} options={['DBA','Cloud Network','AWS Support','Cloud Operation','EKS Support','DevSecOps','Azure Support','Floor Manager']} />
                                </Field>
                            </div>

                            <Divider label="Classification" />

                            <div className="rcaf-grid rcaf-grid--4">
                                <Field label="Priority">
                                    <Select value={form.priority} onChange={set('priority')} options={['Critical','High','Medium','Low']} />
                                </Field>
                                <Field label="Severity">
                                    <Select value={form.severity} onChange={set('severity')} options={['Critical','High','Medium','Low']} />
                                </Field>
                                <Field label="Category">
                                    <Select value={form.category} onChange={set('category')} options={['Infrastructure','Application','Database','Network','Security','Process']} />
                                </Field>
                                <Field label="Environment">
                                    <Select value={form.environment} onChange={set('environment')} options={['Production','Staging','UAT','Dev']} />
                                </Field>
                            </div>

                            <Divider label="Dates & Ownership" />

                            <div className="rcaf-grid rcaf-grid--3">
                                <Field label="Incident Date">
                                    <Input type="date" value={form.incident_date} onChange={set('incident_date')} />
                                </Field>
                                <Field label="Duration (minutes)">
                                    <Input type="number" value={form.duration_mins} onChange={set('duration_mins')} placeholder="0" />
                                </Field>
                                <Field label="Status">
                                    <Select value={form.status} onChange={set('status')} options={['Draft','Pending Approval','Approved','Closed','Rejected']} />
                                </Field>
                                <Field label="Reported By">
                                    <Input value={form.reported_by} onChange={set('reported_by')} placeholder="Name or email" />
                                </Field>
                                <Field label="RCA Owner">
                                    <Input value={form.rca_owner} onChange={set('rca_owner')} placeholder="Person responsible" />
                                </Field>
                            </div>
                        </div>
                    )}

                    {/* ── 1: Incident Summary ──────────── */}
                    {activeSection === 1 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="📄" title="Incident Summary" description="Describe what happened, how it was detected, and the business impact" />
                            <div className="rcaf-grid rcaf-grid--1">
                                <Field label="What Happened?" hint="Describe the incident in plain language">
                                    <Textarea rows={4} value={form.what_happened} onChange={set('what_happened')} placeholder="Describe the sequence of events…" />
                                </Field>
                            </div>
                            <Divider label="Detection & Impact" />
                            <div className="rcaf-grid rcaf-grid--2">
                                <Field label="Detection Method">
                                    <Select value={form.detection_method} onChange={set('detection_method')} options={['Monitoring Alert','Customer Report','Internal Discovery','Automated Detection','Log Analysis']} />
                                </Field>
                                <Field label="Affected Users (count)">
                                    <Input type="number" value={form.affected_users} onChange={set('affected_users')} placeholder="0" />
                                </Field>
                                <Field label="Customer Impact" span={2}>
                                    <Textarea rows={3} value={form.customer_impact} onChange={set('customer_impact')} placeholder="How did this affect customers?" />
                                </Field>
                                <Field label="Business Impact" span={2}>
                                    <Textarea rows={3} value={form.business_impact} onChange={set('business_impact')} placeholder="Financial, SLA, reputational impact…" />
                                </Field>
                                <Field label="Systems Affected" span={2}>
                                    <Textarea rows={2} value={form.affected_systems} onChange={set('affected_systems')} placeholder="List all affected services / components" />
                                </Field>
                            </div>
                        </div>
                    )}

                    {/* ── 2: Timeline ──────────────────── */}
                    {activeSection === 2 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="⏱" title="Incident Timeline" description="Key timestamps from detection to closure" />
                            <div className="rcaf-grid rcaf-grid--2">
                                <Field label="Detected At">
                                    <input className="rcaf-input" type="datetime-local" value={toLocalDT(form.detected_at)} onChange={e => set('detected_at')(e.target.value)} />
                                </Field>
                                <Field label="Resolved At">
                                    <input className="rcaf-input" type="datetime-local" value={toLocalDT(form.resolved_at)} onChange={e => set('resolved_at')(e.target.value)} />
                                </Field>
                            </div>
                            <Divider label="Phase Notes" />
                            <div className="rcaf-grid rcaf-grid--1">
                                {[
                                    ['🔍 Detection Phase',     'timeline_detection',     'What triggered the alert or report?'],
                                    ['🔬 Investigation Phase', 'timeline_investigation', 'Steps taken to identify the root cause'],
                                    ['🛡 Mitigation Phase',    'timeline_mitigation',    'Actions taken to reduce or stop impact'],
                                    ['♻️ Recovery Phase',       'timeline_recovery',      'How was full service restored?'],
                                    ['✅ Closure Phase',        'timeline_closure',       'Post-incident verification and sign-off'],
                                ].map(([label, key, hint]) => (
                                    <Field key={key} label={label} hint={hint}>
                                        <Textarea rows={2} value={form[key]} onChange={set(key)} placeholder={hint} />
                                    </Field>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── 3: Root Cause ────────────────── */}
                    {activeSection === 3 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="🔬" title="Root Cause Analysis" description="Identify the underlying cause and contributing factors" />
                            <div className="rcaf-grid rcaf-grid--2">
                                <Field label="Methodology">
                                    <Select value={form.methodology} onChange={set('methodology')} options={['5 Whys','Fishbone Analysis','Technical RCA','Process RCA']} />
                                </Field>
                            </div>
                            <div className="rcaf-grid rcaf-grid--1">
                                <Field label="Root Cause" hint="The primary underlying cause">
                                    <Textarea rows={3} value={form.root_cause} onChange={set('root_cause')} placeholder="What was the fundamental cause?" />
                                </Field>
                                <Field label="Trigger Event">
                                    <Textarea rows={2} value={form.trigger_event} onChange={set('trigger_event')} placeholder="The specific event that triggered the incident" />
                                </Field>
                            </div>
                            <Divider label="Contributing Factors" />
                            <div className="rcaf-grid rcaf-grid--1">
                                {[
                                    ['Contributing Factors',  'contributing_factors',  'Other factors that made the impact worse'],
                                    ['Dependency Failure',    'dependency_failure',    'Any upstream/downstream dependency that failed'],
                                    ['Monitoring Gap',        'monitoring_gap',        'What monitoring was missing or insufficient?'],
                                    ['Process Failure',       'process_failure',       'Any process or runbook that was not followed?'],
                                ].map(([label, key, hint]) => (
                                    <Field key={key} label={label} hint={hint}>
                                        <Textarea rows={2} value={form[key]} onChange={set(key)} placeholder={hint} />
                                    </Field>
                                ))}
                            </div>

                            {form.methodology === '5 Whys' && (
                                <>
                                    <Divider label="5 Whys Analysis" />
                                    <div className="rcaf-grid rcaf-grid--1">
                                        {form.five_whys.map((w, i) => (
                                            <div key={i} className="rcaf-why-row">
                                                <div className="rcaf-why-num">Why {i + 1}</div>
                                                <Input value={w} onChange={v => updateWhy(i, v)} placeholder={`Why did this happen? (level ${i + 1})`} />
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {/* ── 4: Resolution ────────────────── */}
                    {activeSection === 4 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="🛠" title="Resolution Details" description="Actions taken to resolve the incident and prevent recurrence" />
                            <div className="rcaf-grid rcaf-grid--1">
                                {[
                                    ['Immediate Fix Applied',  'immediate_actions',    'What was done immediately to stop the impact?'],
                                    ['Temporary Workaround',   'temporary_workaround', 'Any short-term workaround applied while fixing?'],
                                    ['Permanent Fix',          'permanent_fix',        'The long-term solution implemented'],
                                    ['Recovery Actions',       'recovery_actions',     'Steps taken to fully restore the service'],
                                ].map(([label, key, hint]) => (
                                    <Field key={key} label={label} hint={hint}>
                                        <Textarea rows={3} value={form[key]} onChange={set(key)} placeholder={hint} />
                                    </Field>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── 5: Actions ───────────────────── */}
                    {activeSection === 5 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="✅" title="Corrective & Preventive Actions" description="Track action items to prevent this incident from recurring" />

                            <div className="rcaf-ca-header">
                                <span className="rcaf-sub-heading">Corrective Actions</span>
                                <button className="rcaf-add-btn" onClick={addCA}>+ Add Action</button>
                            </div>

                            <div className="rcaf-ca-list">
                                {form.corrective_actions.map((ca, i) => (
                                    <div key={i} className="rcaf-ca-item">
                                        <div className="rcaf-ca-num">{i + 1}</div>
                                        <div className="rcaf-ca-fields">
                                            <div className="rcaf-grid rcaf-grid--2">
                                                <Field label="Task Description" span={2}>
                                                    <Input value={ca.task} onChange={v => updateCA(i, 'task', v)} placeholder="Describe the corrective action" />
                                                </Field>
                                                <Field label="Owner">
                                                    <Input value={ca.owner} onChange={v => updateCA(i, 'owner', v)} placeholder="Responsible person" />
                                                </Field>
                                                <Field label="Due Date">
                                                    <input className="rcaf-input" type="date" value={ca.due_date} onChange={e => updateCA(i, 'due_date', e.target.value)} />
                                                </Field>
                                                <Field label="Priority">
                                                    <Select value={ca.priority} onChange={v => updateCA(i, 'priority', v)} options={['Critical','High','Medium','Low']} />
                                                </Field>
                                                <Field label="Status">
                                                    <Select value={ca.status} onChange={v => updateCA(i, 'status', v)} options={['Open','In Progress','Completed','Deferred']} />
                                                </Field>
                                            </div>
                                        </div>
                                        <button className="rcaf-ca-remove" onClick={() => removeCA(i)} title="Remove">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <Divider label="Preventive Actions" />
                            <div className="rcaf-grid rcaf-grid--1">
                                {[
                                    ['Monitoring Improvements',  'monitoring_improvements',  'What new alerts or dashboards to add?'],
                                    ['Alert Improvements',       'alert_improvements',       'Tuning existing alerts to reduce noise or gaps'],
                                    ['Automation Improvements',  'automation_improvements',  'Auto-remediation or deployment improvements'],
                                    ['SOP / Runbook Updates',    'sop_improvements',         'Runbooks or process docs to create/update'],
                                    ['Architecture Improvements','architecture_improvements', 'Infra or design changes for resilience'],
                                ].map(([label, key, hint]) => (
                                    <Field key={key} label={label} hint={hint}>
                                        <Textarea rows={2} value={form[key]} onChange={set(key)} placeholder={hint} />
                                    </Field>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── 6: Lessons Learned ───────────── */}
                    {activeSection === 6 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="📚" title="Lessons Learned" description="Reflect on what worked, what failed, and recommendations for the team" />
                            <div className="rcaf-grid rcaf-grid--1">
                                {[
                                    ['What Went Well',    'what_went_well',    'Processes, tools, or people that performed well'],
                                    ['What Failed',       'what_failed',       'Processes, tools, or decisions that made things worse'],
                                    ['Improvement Areas', 'improvement_areas', 'Specific areas for improvement across teams'],
                                    ['Recommendations',   'recommendations',   'Actionable recommendations for leadership or architects'],
                                ].map(([label, key, hint]) => (
                                    <Field key={key} label={label} hint={hint}>
                                        <Textarea rows={3} value={form[key]} onChange={set(key)} placeholder={hint} />
                                    </Field>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── 7: Approval ──────────────────── */}
                    {activeSection === 7 && (
                        <div className="rcaf-section">
                            <SectionTitle icon="🔐" title="Approval Workflow" description="Assign a reviewer and approver, then submit for sign-off" />
                            <div className="rcaf-grid rcaf-grid--2">
                                <Field label="Reviewer">
                                    <Input value={form.reviewer} onChange={set('reviewer')} placeholder="Name or email" />
                                </Field>
                                <Field label="Approver">
                                    <Input value={form.approver} onChange={set('approver')} placeholder="Name or email" />
                                </Field>
                            </div>

                            <Divider label="Workflow Actions" />
                            <div className="rcaf-workflow-actions">
                                {form.status === 'Draft' && rcaId && (
                                    <button className="rca-btn rca-btn--primary" onClick={submitForApproval}>📤 Submit for Approval</button>
                                )}
                                {form.status === 'Pending Approval' && (
                                    <>
                                        <button className="rca-btn" style={{ background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.25)', color:'#22c55e' }} onClick={handleApprove}>✅ Approve RCA</button>
                                        <button className="rca-btn" style={{ background:'rgba(239,68,68,0.12)', border:'1px solid rgba(239,68,68,0.25)', color:'#ef4444' }} onClick={handleReject}>❌ Reject RCA</button>
                                    </>
                                )}
                                {form.status === 'Approved' && rcaId && (
                                    <button className="rca-btn" style={{ background:'rgba(59,130,246,0.12)', border:'1px solid rgba(59,130,246,0.25)', color:'#3b82f6' }}
                                        onClick={async () => {
                                            await fetch(`${API}/api/rca/${rcaId}`, { method:'PUT', headers, body: JSON.stringify({ status:'Closed' }) });
                                            setForm(f => ({ ...f, status:'Closed' }));
                                            showToast('RCA closed');
                                        }}>🔒 Mark as Closed</button>
                                )}
                                {form.status === 'Closed' && <span style={{ color:'var(--text-3)', fontSize:13 }}>This RCA is closed.</span>}
                            </div>

                            <Divider label="Comments & Activity" />
                            <div className="rcaf-comments">
                                {comments.length === 0 ? (
                                    <p className="rcaf-no-comments">No comments yet.</p>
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
                            <div className="rcaf-comment-input">
                                <input
                                    className="rcaf-input"
                                    value={newComment}
                                    onChange={e => setNewComment(e.target.value)}
                                    placeholder="Add a comment…"
                                    onKeyDown={e => e.key === 'Enter' && postComment()}
                                />
                                <button className="rca-btn rca-btn--primary rca-btn--sm" onClick={postComment}>Post</button>
                            </div>
                        </div>
                    )}

                  </div>{/* /rcaf-section-scroll */}

                    {/* ── Section footer nav ────────────── */}
                    <div className="rcaf-footer-nav">
                        <button className="rca-btn rca-btn--ghost" onClick={() => setSection(s => Math.max(0, s - 1))} disabled={activeSection === 0}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
                            Previous
                        </button>
                        <div className="rcaf-step-indicator">
                            {SECTIONS.map((_, i) => (
                                <button key={i} className={`rcaf-step-dot ${i === activeSection ? 'active' : i < activeSection ? 'done' : ''}`} onClick={() => setSection(i)} />
                            ))}
                        </div>
                        <button className="rca-btn rca-btn--primary" onClick={() => isLast ? save() : setSection(s => s + 1)}>
                            {isLast ? (saving ? 'Saving…' : '💾 Save RCA') : <>Next <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/></svg></>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
