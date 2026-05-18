import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import RcaForm from './RcaForm';
import RcaView from './RcaView';
import '../styles/Rca.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/* ── Shared app list (same localStorage key as RunbooksPage) */
const APPS_KEY = 'il_known_apps';
const loadKnownApps = () => {
    try { return JSON.parse(localStorage.getItem(APPS_KEY) || '[]'); } catch { return []; }
};
const saveKnownApps = (list) => localStorage.setItem(APPS_KEY, JSON.stringify(list));

/* app colour palette */
const APP_PALETTE = [
    { color: '#8b5cf6', bg: 'rgba(139,92,246,0.13)'  },
    { color: '#06b6d4', bg: 'rgba(6,182,212,0.13)'   },
    { color: '#f59e0b', bg: 'rgba(245,158,11,0.13)'  },
    { color: '#22c55e', bg: 'rgba(34,197,94,0.13)'   },
    { color: '#ef4444', bg: 'rgba(239,68,68,0.13)'   },
    { color: '#ec4899', bg: 'rgba(236,72,153,0.13)'  },
    { color: '#3b82f6', bg: 'rgba(59,130,246,0.13)'  },
];
const getAppCfg = (app, index = 0) => {
    if (!app || app === 'General' || app === 'All') return { color: '#6b7280', bg: 'rgba(107,114,128,0.13)' };
    const n = APP_PALETTE.length;
    const i = ((index % n) + n) % n;
    return APP_PALETTE[i];
};

const STATUS_CFG = {
    'Draft':            { color: '#6b7280', bg: 'rgba(107,114,128,0.12)', dot: '#6b7280' },
    'Pending Approval': { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)',  dot: '#f59e0b' },
    'Approved':         { color: '#22c55e', bg: 'rgba(34,197,94,0.12)',   dot: '#22c55e' },
    'Closed':           { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)',  dot: '#3b82f6' },
    'Rejected':         { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',   dot: '#ef4444' },
};

const SEV_CFG = {
    'Critical': { color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
    'High':     { color: '#f97316', bg: 'rgba(249,115,22,0.1)' },
    'Medium':   { color: '#eab308', bg: 'rgba(234,179,8,0.1)'  },
    'Low':      { color: '#22c55e', bg: 'rgba(34,197,94,0.1)'  },
};

const CATEGORIES = ['Infrastructure','Application','Database','Network','Security','Process'];

/* ── Manage Apps Modal ───────────────────────────────────── */
function ManageAppsModal({ apps, onAdd, onDelete, onClose }) {
    const [input, setInput] = useState('');
    const [error, setError] = useState('');
    const ref = useRef(null);

    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, []);

    const handleAdd = () => {
        const name = input.trim();
        if (!name) { setError('Please enter an application name'); return; }
        if (name.toLowerCase() === 'general') { setError('"General" is a built-in app'); return; }
        if (apps.map(a => a.toLowerCase()).includes(name.toLowerCase())) {
            setError('This application already exists'); return;
        }
        onAdd(name);
        setInput('');
        setError('');
    };

    return (
        <div className="rca-modal-backdrop">
            <div className="rca-modal-box" ref={ref} onClick={e => e.stopPropagation()}>
                <div className="rca-modal-hdr">
                    <div className="rca-modal-hdr-left">
                        <span className="rca-modal-icon">🏢</span>
                        <div>
                            <h2 className="rca-modal-title">Manage Applications</h2>
                            <p className="rca-modal-sub">Add or remove apps — they appear in RCA forms and filters</p>
                        </div>
                    </div>
                    <button className="rca-modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="rca-modal-body">
                    <div className="ma-app-list">
                        <div className="ma-app-item ma-app-item--builtin">
                            <div className="ma-app-left">
                                <span className="ma-app-dot" style={{ background: '#6b7280' }} />
                                <span className="ma-app-name">General</span>
                            </div>
                            <span className="ma-builtin-tag">Built-in · Cannot remove</span>
                        </div>

                        {apps.length === 0 && (
                            <div className="ma-empty-hint">
                                No custom apps yet — add your first one below
                            </div>
                        )}

                        {apps.map((app, i) => {
                            const cfg = getAppCfg(app, i);
                            return (
                                <div key={app} className="ma-app-item">
                                    <div className="ma-app-left">
                                        <span className="ma-app-dot" style={{ background: cfg.color }} />
                                        <span className="ma-app-name">{app}</span>
                                    </div>
                                    <button className="ma-delete-btn" onClick={() => onDelete(app)}>
                                        ✕ Remove
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    {error && <div className="rca-error-banner">⚠️ {error}</div>}

                    <div className="ma-add-row">
                        <input
                            className="rcaf-input"
                            autoFocus
                            placeholder="New application name, e.g. NYSA, GEMS…"
                            value={input}
                            onChange={e => { setInput(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
                        />
                        <button className="rca-btn rca-btn--primary" onClick={handleAdd}>
                            + Add
                        </button>
                    </div>
                </div>

                <div className="rca-modal-ftr">
                    <button className="rca-btn rca-btn--ghost" onClick={onClose}>Done</button>
                </div>
            </div>
        </div>
    );
}

/* ── Main Dashboard ──────────────────────────────────────── */
export default function RcaDashboard() {
    const { token } = useAuth();
    const [rcas,    setRcas]    = useState([]);
    const [metrics, setMetrics] = useState({ total:0, open:0, closed:0, critical:0, pendingApproval:0, mttrMins:0 });
    const [loading, setLoading] = useState(true);
    const [search,  setSearch]  = useState('');
    const [statusFilter,   setStatusFilter]   = useState('All');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [appFilter,      setAppFilter]      = useState('All');
    const [view,           setView]           = useState('dashboard');
    const [selectedId,     setSelectedId]     = useState(null);
    const [persistedApps,  setPersistedApps]  = useState(loadKnownApps);
    const [showManageApps, setShowManageApps] = useState(false);

    const headers = { Authorization: `Bearer ${token}` };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [rRes, mRes] = await Promise.all([
                fetch(`${API}/api/rca`, { headers }),
                fetch(`${API}/api/rca/dashboard`, { headers }),
            ]);
            if (rRes.ok) { const d = await rRes.json(); setRcas(d.rcas || []); }
            if (mRes.ok) { const d = await mRes.json(); setMetrics(d); }
        } catch { /* silent */ }
        finally { setLoading(false); }
    };

    useEffect(() => {
        if (view === 'dashboard') fetchData();
    }, [view]);

    const handleAddApp = (name) => {
        const updated = [...persistedApps, name];
        setPersistedApps(updated);
        saveKnownApps(updated);
    };

    const handleDeleteApp = (name) => {
        const updated = persistedApps.filter(a => a !== name);
        setPersistedApps(updated);
        saveKnownApps(updated);
        if (appFilter === name) setAppFilter('All');
    };

    if (view === 'new' || view === 'edit') {
        return <RcaForm rcaId={selectedId} onBack={() => setView(selectedId ? 'view' : 'dashboard')} />;
    }

    if (view === 'view') {
        return (
            <RcaView
                rcaId={selectedId}
                onBack={() => setView('dashboard')}
                onEdit={() => setView('edit')}
            />
        );
    }

    // Filter chips: All + General + user-defined apps
    const filterApps = ['All', 'General', ...persistedApps];

    const filtered = rcas.filter(r => {
        const q   = search.toLowerCase();
        const app = r.service_application || 'General';
        const matchSearch = !q || r.title.toLowerCase().includes(q) || r.incident_id.toLowerCase().includes(q);
        const matchStatus = statusFilter === 'All' || r.status === statusFilter;
        const matchCat    = categoryFilter === 'All' || r.category === categoryFilter;
        const matchApp    = appFilter === 'All'
            || app === appFilter
            || (appFilter === 'General' && (!r.service_application || r.service_application === 'General'))
            || (appFilter !== 'All' && appFilter !== 'General' && app === 'General');
        return matchSearch && matchStatus && matchCat && matchApp;
    });

    const mttr = metrics.mttrMins
        ? metrics.mttrMins >= 60 ? `${(metrics.mttrMins / 60).toFixed(1)}h` : `${metrics.mttrMins}m`
        : '—';

    const STATS = [
        { label: 'Total RCAs',       value: metrics.total,           accent: '#9ba3b5', stripe: 'rgba(155,163,181,0.5)' },
        { label: 'Critical',         value: metrics.critical,        accent: '#ef4444', stripe: '#ef4444' },
        { label: 'Pending Approval', value: metrics.pendingApproval, accent: '#f59e0b', stripe: '#f59e0b' },
        { label: 'Closed',           value: metrics.closed,          accent: '#22c55e', stripe: '#22c55e' },
        { label: 'MTTR',             value: mttr,                    accent: '#3b82f6', stripe: '#3b82f6' },
    ];

    return (
        <div className="rca-page" style={{ paddingLeft: 140, paddingRight: 140 }}>

            {/* ── Header ────────────────────────────────────── */}
            <div className="rca-header">
                <div>
                    <h1 className="rca-title">Root Cause Analysis</h1>
                    <p className="rca-subtitle">Track, analyse and prevent incident recurrence</p>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button className="rca-btn rca-btn--ghost" onClick={() => setShowManageApps(true)}>
                        🏢 Manage Apps
                    </button>
                    <button className="rca-btn rca-btn--primary" onClick={() => { setSelectedId(null); setView('new'); }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        New RCA
                    </button>
                </div>
            </div>

            {/* ── App filter bar — always visible ───────────── */}
            <div className="rca-app-bar">
                <span className="rca-app-bar-label">App Scope</span>
                {filterApps.map((app, i) => {
                    const cfg    = getAppCfg(app, i);
                    const count  = app === 'All'
                        ? rcas.length
                        : rcas.filter(r => (r.service_application || 'General') === app).length;
                    const active = appFilter === app;
                    return (
                        <button
                            key={app}
                            className={`rca-app-chip ${active ? 'rca-app-chip--active' : ''}`}
                            style={active ? { borderColor: cfg.color, color: cfg.color, background: cfg.bg } : {}}
                            onClick={() => setAppFilter(app)}
                        >
                            {app === 'All' ? 'All Apps' : app}
                            <span className="rca-app-chip-count">{count}</span>
                        </button>
                    );
                })}
            </div>

            {/* ── Stat strip ────────────────────────────────── */}
            <div className="rca-stats">
                {STATS.map(s => (
                    <div key={s.label} className="rca-stat" style={{ '--stat-accent': s.stripe }}>
                        <div className="rca-stat-value" style={{ color: s.accent }}>{s.value}</div>
                        <div className="rca-stat-label">{s.label}</div>
                    </div>
                ))}
            </div>

            {/* ── Filters & search ──────────────────────────── */}
            <div className="rca-toolbar">
                <div className="rca-search">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    <input
                        placeholder="Search by title or incident ID…"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    {search && <button className="rca-search-clear" onClick={() => setSearch('')}>✕</button>}
                </div>

                <div className="rca-filter-group">
                    <select className="rca-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                        <option value="All">All Statuses</option>
                        {Object.keys(STATUS_CFG).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select className="rca-select" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                        <option value="All">All Categories</option>
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button className="rca-btn rca-btn--icon" onClick={fetchData} title="Refresh">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                    </button>
                </div>
            </div>

            {/* ── Table ─────────────────────────────────────── */}
            <div className="rca-table-card">
                <div className="rca-table-head">
                    <span className="rca-table-title">
                        <span className="rca-pulse-dot" />
                        RCA Registry
                        {appFilter !== 'All' && (
                            <span className="rca-scope-badge" style={{ color: getAppCfg(appFilter, filterApps.indexOf(appFilter)).color, background: getAppCfg(appFilter, filterApps.indexOf(appFilter)).bg }}>
                                {appFilter}
                            </span>
                        )}
                    </span>
                    <span className="rca-count-badge">{filtered.length} of {rcas.length} records</span>
                </div>

                {loading ? (
                    <div className="rca-empty">
                        <span className="rca-spinner" />
                        <span>Loading registry…</span>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="rca-empty">
                        <div style={{ fontSize: 40, opacity: 0.4 }}>📋</div>
                        <p>No RCA records match your filter</p>
                        <button className="rca-btn rca-btn--ghost rca-btn--sm"
                            onClick={() => { setSearch(''); setStatusFilter('All'); setCategoryFilter('All'); setAppFilter('All'); }}>
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <div className="rca-table-scroll">
                        <table className="rca-table">
                            <thead>
                                <tr>
                                    <th>Incident ID</th>
                                    <th>Title</th>
                                    <th>App</th>
                                    <th>Severity</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Owner</th>
                                    <th style={{ textAlign: 'right' }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(r => {
                                    const sc   = STATUS_CFG[r.status]  || STATUS_CFG['Draft'];
                                    const sev  = SEV_CFG[r.severity]   || SEV_CFG['Medium'];
                                    const app  = r.service_application || 'General';
                                    const appIdx = persistedApps.indexOf(app);
                                    const acfg = getAppCfg(app, appIdx);
                                    return (
                                        <tr key={r.id} className="rca-row" onClick={() => { setSelectedId(r.id); setView('view'); }}>
                                            <td><span className="rca-incident-id">{r.incident_id}</span></td>
                                            <td>
                                                <div className="rca-title-cell">
                                                    <span className="rca-row-title">{r.title}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="rca-app-pill" style={{ color: acfg.color, background: acfg.bg }}>
                                                    {app}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="rca-sev-badge" style={{ color: sev.color, background: sev.bg }}>
                                                    {r.severity}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="rca-status-badge" style={{ color: sc.color, background: sc.bg }}>
                                                    <span className="rca-status-dot" style={{ background: sc.dot }} />
                                                    {r.status}
                                                </span>
                                            </td>
                                            <td className="rca-date">
                                                {new Date(r.incident_date).toLocaleDateString('en-GB', {
                                                    day: '2-digit', month: 'short', year: 'numeric'
                                                })}
                                            </td>
                                            <td className="rca-owner">{r.rca_owner || '—'}</td>
                                            <td style={{ textAlign: 'right' }}>
                                                <button className="rca-view-btn" onClick={e => { e.stopPropagation(); setSelectedId(r.id); setView('view'); }}>
                                                    View →
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {!loading && filtered.length > 0 && (
                    <div className="rca-table-footer">
                        {filtered.length} records · Click any row to view · Use ✏ Edit inside to make changes
                    </div>
                )}
            </div>

            {/* Manage Apps Modal */}
            {showManageApps && (
                <ManageAppsModal
                    apps={persistedApps}
                    onAdd={handleAddApp}
                    onDelete={handleDeleteApp}
                    onClose={() => setShowManageApps(false)}
                />
            )}
        </div>
    );
}
