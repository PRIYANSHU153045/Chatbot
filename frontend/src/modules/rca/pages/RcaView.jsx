import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Rca.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const SECTIONS = [
    { label: 'General Info',     icon: '📋' },
    { label: 'Incident Summary', icon: '📄' },
    { label: 'Timeline',         icon: '⏱'  },
    { label: 'Root Cause',       icon: '🔬' },
    { label: 'Resolution',       icon: '🛠'  },
    { label: 'Actions',          icon: '✅' },
    { label: 'Lessons Learned',  icon: '📚' },
    { label: 'Approval',         icon: '🔐' },
];

const STATUS_CFG = {
    'Draft':            { color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
    'Pending Approval': { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)'  },
    'Approved':         { color: '#22c55e', bg: 'rgba(34,197,94,0.12)'   },
    'Closed':           { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)'  },
    'Rejected':         { color: '#ef4444', bg: 'rgba(239,68,68,0.12)'   },
};

const SEV_CFG = {
    'Critical': { color: '#ef4444', bg: 'rgba(239,68,68,0.1)'   },
    'High':     { color: '#f97316', bg: 'rgba(249,115,22,0.1)'  },
    'Medium':   { color: '#eab308', bg: 'rgba(234,179,8,0.1)'   },
    'Low':      { color: '#22c55e', bg: 'rgba(34,197,94,0.1)'   },
};

const safeParse = (val, fb) => { if (Array.isArray(val)) return val; try { return JSON.parse(val) || fb; } catch { return fb; } };
const fmtDate  = (d) => d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDT    = (d) => d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/* ── Read-only field atoms ─────────────────────────────── */
function VF({ label, value, span }) {
    return (
        <div className={`rcav-field${span === 2 ? ' rcav-field--full' : ''}`}>
            <span className="rcav-label">{label}</span>
            <span className="rcav-value">{value != null && value !== '' ? String(value) : '—'}</span>
        </div>
    );
}

function VT({ label, value, span }) {
    return (
        <div className={`rcav-field rcav-field--text${span === 2 ? ' rcav-field--full' : ''}`}>
            <span className="rcav-label">{label}</span>
            <p className="rcav-para">{value || '—'}</p>
        </div>
    );
}

function STitle({ icon, title, description }) {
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

function Div({ label }) {
    return (
        <div className="rcaf-divider">
            {label && <span className="rcaf-divider-label">{label}</span>}
        </div>
    );
}

/* ── Main component ────────────────────────────────────── */
export default function RcaView({ rcaId, onBack, onEdit }) {
    const { token } = useAuth();
    const [data,     setData]     = useState(null);
    const [comments, setComments] = useState([]);
    const [loading,  setLoading]  = useState(true);
    const [activeSection, setSection] = useState(0);

    const headers = { Authorization: `Bearer ${token}` };
    const isLast  = activeSection === SECTIONS.length - 1;

    useEffect(() => {
        setLoading(true);
        Promise.all([
            fetch(`${API}/api/rca/${rcaId}`, { headers }),
            fetch(`${API}/api/rca/${rcaId}/comments`, { headers }),
        ]).then(async ([r, c]) => {
            if (r.ok) {
                const d = await r.json();
                d.five_whys          = safeParse(d.five_whys, ['', '', '', '', '']);
                d.corrective_actions = safeParse(d.corrective_actions, []);
                setData(d);
            }
            if (c.ok) { const cd = await c.json(); setComments(cd.comments || []); }
        }).finally(() => setLoading(false));
    }, [rcaId]);

    if (loading) return (
        <div className="rca-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300, gap: 12, color: 'var(--text-3)' }}>
            <span className="rca-spinner" /> Loading RCA…
        </div>
    );
    if (!data) return null;

    const sc  = STATUS_CFG[data.status]   || STATUS_CFG['Draft'];
    const sev = SEV_CFG[data.severity]    || SEV_CFG['Medium'];

    return (
        <div className="rca-page">

            {/* ── Header ──────────────────────────── */}
            <div className="rcaf-page-header">
                <div className="rcaf-header-left">
                    <button className="rca-btn rca-btn--ghost rca-btn--sm" onClick={onBack}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
                        Back
                    </button>
                    <div className="rcaf-title-block">
                        <h1 className="rcaf-page-title">{data.incident_id || `RCA #${rcaId}`}</h1>
                        <span className="rcaf-status-pill" style={{ color: sc.color, background: sc.bg }}>{data.status}</span>
                    </div>
                </div>
                <div className="rcaf-header-actions">
                    <span className="rcav-ro-badge">Read Only</span>
                    <button className="rca-btn rca-btn--primary rca-btn--sm" onClick={onEdit}>✏ Edit RCA</button>
                </div>
            </div>

            {/* ── Key info strip ──────────────────── */}
            <div className="rcav-info-strip">
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Severity</span>
                    <span className="rcav-sev-badge" style={{ color: sev.color, background: sev.bg }}>{data.severity}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Priority</span>
                    <span className="rcav-tag">{data.priority}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Category</span>
                    <span className="rcav-tag">{data.category}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Environment</span>
                    <span className="rcav-tag">{data.environment}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Incident Date</span>
                    <span className="rcav-tag">{fmtDate(data.incident_date)}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">Duration</span>
                    <span className="rcav-tag">{data.duration_mins ? `${data.duration_mins} min` : '—'}</span>
                </div>
                <div className="rcav-info-item">
                    <span className="rcav-info-label">RCA Owner</span>
                    <span className="rcav-tag">{data.rca_owner || '—'}</span>
                </div>
            </div>

            {/* ── Layout ──────────────────────────── */}
            <div className="rca-form-layout">

                {/* Sidebar nav */}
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

                {/* View card */}
                <div className="rca-form-card">
                    <div className="rcaf-section-scroll">

                        {/* 0: General Info */}
                        {activeSection === 0 && (
                            <div className="rcaf-section">
                                <STitle icon="📋" title="General Info" description="Core identifiers and ownership for this RCA report" />
                                <div className="rcav-grid rcav-grid--2">
                                    <VF label="Incident ID"      value={data.incident_id} />
                                    <VF label="Title"            value={data.title} />
                                    <VF label="Service / App"    value={data.service_application} />
                                    <VF label="Assigned Team"    value={data.assigned_team} />
                                </div>
                                <Div label="Classification" />
                                <div className="rcav-grid rcav-grid--4">
                                    <VF label="Priority"    value={data.priority} />
                                    <VF label="Severity"    value={data.severity} />
                                    <VF label="Category"    value={data.category} />
                                    <VF label="Environment" value={data.environment} />
                                </div>
                                <Div label="Dates & Ownership" />
                                <div className="rcav-grid rcav-grid--3">
                                    <VF label="Incident Date"      value={fmtDate(data.incident_date)} />
                                    <VF label="Duration (minutes)" value={data.duration_mins} />
                                    <VF label="Status"             value={data.status} />
                                    <VF label="Reported By"        value={data.reported_by} />
                                    <VF label="RCA Owner"          value={data.rca_owner} />
                                </div>
                            </div>
                        )}

                        {/* 1: Incident Summary */}
                        {activeSection === 1 && (
                            <div className="rcaf-section">
                                <STitle icon="📄" title="Incident Summary" description="What happened, how it was detected, and the business impact" />
                                <VT label="What Happened" value={data.what_happened} />
                                <Div label="Detection & Impact" />
                                <div className="rcav-grid rcav-grid--2">
                                    <VF label="Detection Method" value={data.detection_method} />
                                    <VF label="Affected Users"   value={data.affected_users} />
                                    <VT label="Customer Impact"  value={data.customer_impact}  span={2} />
                                    <VT label="Business Impact"  value={data.business_impact}  span={2} />
                                    <VT label="Systems Affected" value={data.affected_systems} span={2} />
                                </div>
                            </div>
                        )}

                        {/* 2: Timeline */}
                        {activeSection === 2 && (
                            <div className="rcaf-section">
                                <STitle icon="⏱" title="Incident Timeline" description="Key timestamps from detection to closure" />
                                <div className="rcav-grid rcav-grid--2">
                                    <VF label="Detected At" value={fmtDT(data.detected_at)} />
                                    <VF label="Resolved At" value={fmtDT(data.resolved_at)} />
                                </div>
                                <Div label="Phase Notes" />
                                <div className="rcav-grid rcav-grid--1">
                                    <VT label="🔍 Detection Phase"     value={data.timeline_detection} />
                                    <VT label="🔬 Investigation Phase" value={data.timeline_investigation} />
                                    <VT label="🛡 Mitigation Phase"    value={data.timeline_mitigation} />
                                    <VT label="♻️ Recovery Phase"       value={data.timeline_recovery} />
                                    <VT label="✅ Closure Phase"        value={data.timeline_closure} />
                                </div>
                            </div>
                        )}

                        {/* 3: Root Cause */}
                        {activeSection === 3 && (
                            <div className="rcaf-section">
                                <STitle icon="🔬" title="Root Cause Analysis" description="Underlying cause and contributing factors" />
                                <div className="rcav-grid rcav-grid--2">
                                    <VF label="Methodology" value={data.methodology} />
                                </div>
                                <div className="rcav-grid rcav-grid--1" style={{ marginTop: 14 }}>
                                    <VT label="Root Cause"    value={data.root_cause} />
                                    <VT label="Trigger Event" value={data.trigger_event} />
                                </div>
                                <Div label="Contributing Factors" />
                                <div className="rcav-grid rcav-grid--1">
                                    <VT label="Contributing Factors" value={data.contributing_factors} />
                                    <VT label="Dependency Failure"   value={data.dependency_failure} />
                                    <VT label="Monitoring Gap"       value={data.monitoring_gap} />
                                    <VT label="Process Failure"      value={data.process_failure} />
                                </div>
                                {data.methodology === '5 Whys' && data.five_whys?.some(w => w) && (
                                    <>
                                        <Div label="5 Whys Analysis" />
                                        <div className="rcav-grid rcav-grid--1">
                                            {data.five_whys.map((w, i) => w ? (
                                                <div key={i} className="rcav-why-row">
                                                    <span className="rcaf-why-num">Why {i + 1}</span>
                                                    <span className="rcav-value" style={{ flex: 1 }}>{w}</span>
                                                </div>
                                            ) : null)}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* 4: Resolution */}
                        {activeSection === 4 && (
                            <div className="rcaf-section">
                                <STitle icon="🛠" title="Resolution Details" description="Actions taken to resolve the incident" />
                                <div className="rcav-grid rcav-grid--1">
                                    <VT label="Immediate Fix Applied" value={data.immediate_actions} />
                                    <VT label="Temporary Workaround"  value={data.temporary_workaround} />
                                    <VT label="Permanent Fix"         value={data.permanent_fix} />
                                    <VT label="Recovery Actions"      value={data.recovery_actions} />
                                </div>
                            </div>
                        )}

                        {/* 5: Actions */}
                        {activeSection === 5 && (
                            <div className="rcaf-section">
                                <STitle icon="✅" title="Corrective & Preventive Actions" description="Action items to prevent recurrence" />
                                {data.corrective_actions?.length > 0 ? (
                                    <div className="rcav-ca-table">
                                        <div className="rcav-ca-head">
                                            <span>Task</span>
                                            <span>Owner</span>
                                            <span>Due Date</span>
                                            <span>Priority</span>
                                            <span>Status</span>
                                        </div>
                                        {data.corrective_actions.map((ca, i) => (
                                            <div key={i} className="rcav-ca-row">
                                                <span>{ca.task || '—'}</span>
                                                <span>{ca.owner || '—'}</span>
                                                <span>{ca.due_date ? fmtDate(ca.due_date) : '—'}</span>
                                                <span>{ca.priority || '—'}</span>
                                                <span className={`rcav-ca-status rcav-ca-status--${(ca.status || '').toLowerCase().replace(/\s+/g, '-')}`}>
                                                    {ca.status || '—'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="rcaf-no-comments">No corrective actions recorded.</p>
                                )}
                                <Div label="Preventive Actions" />
                                <div className="rcav-grid rcav-grid--1">
                                    <VT label="Monitoring Improvements"   value={data.monitoring_improvements} />
                                    <VT label="Alert Improvements"        value={data.alert_improvements} />
                                    <VT label="Automation Improvements"   value={data.automation_improvements} />
                                    <VT label="SOP / Runbook Updates"     value={data.sop_improvements} />
                                    <VT label="Architecture Improvements" value={data.architecture_improvements} />
                                </div>
                            </div>
                        )}

                        {/* 6: Lessons Learned */}
                        {activeSection === 6 && (
                            <div className="rcaf-section">
                                <STitle icon="📚" title="Lessons Learned" description="Reflect on what worked, what failed, and recommendations" />
                                <div className="rcav-grid rcav-grid--1">
                                    <VT label="What Went Well"    value={data.what_went_well} />
                                    <VT label="What Failed"       value={data.what_failed} />
                                    <VT label="Improvement Areas" value={data.improvement_areas} />
                                    <VT label="Recommendations"   value={data.recommendations} />
                                </div>
                            </div>
                        )}

                        {/* 7: Approval */}
                        {activeSection === 7 && (
                            <div className="rcaf-section">
                                <STitle icon="🔐" title="Approval Workflow" description="Review and approval status" />
                                <div className="rcav-grid rcav-grid--2">
                                    <VF label="Reviewer" value={data.reviewer} />
                                    <VF label="Approver" value={data.approver} />
                                </div>
                                <Div label="Comments & Activity" />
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
                            </div>
                        )}

                    </div>{/* /rcaf-section-scroll */}

                    {/* Footer nav */}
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
                        <button className="rca-btn rca-btn--primary" onClick={() => isLast ? onEdit() : setSection(s => s + 1)}>
                            {isLast
                                ? '✏ Edit RCA'
                                : <>Next <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/></svg></>
                            }
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
