import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/UserManagement.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const ROLES = [
    { id: 'admin',    label: 'Admin',    color: '#f05a28', bg: 'rgba(240,90,40,0.12)',   desc: 'Full access — manage users, all modules'       },
    { id: 'manager',  label: 'Manager',  color: '#3b82f6', bg: 'rgba(59,130,246,0.12)',  desc: 'View all, approve RCAs, create tickets'         },
    { id: 'engineer', label: 'Engineer', color: '#22c55e', bg: 'rgba(34,197,94,0.12)',   desc: 'Create RCAs, runbooks, raise tickets'           },
    { id: 'viewer',   label: 'Viewer',   color: '#6b7280', bg: 'rgba(107,114,128,0.12)', desc: 'Read-only access across all modules'            },
];

const ROLE_TABS = [{ id: 'all', label: 'All' }, ...ROLES];

function RoleBadge({ role }) {
    const r = ROLES.find(x => x.id === role) || ROLES[3];
    return <span className="um-role-badge" style={{ color: r.color, background: r.bg }}>{r.label}</span>;
}

function StatusBadge({ active }) {
    return <span className={`um-status ${active ? 'um-status--on' : 'um-status--off'}`}>{active ? 'Active' : 'Inactive'}</span>;
}

function Avatar({ name, role }) {
    const r = ROLES.find(x => x.id === role) || ROLES[3];
    const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return <div className="um-avatar" style={{ background: r.bg, color: r.color, borderColor: r.color }}>{initials}</div>;
}

function Modal({ title, onClose, children }) {
    return (
        <div className="um-overlay" onClick={onClose}>
            <div className="um-modal" onClick={e => e.stopPropagation()}>
                <div className="um-modal-header">
                    <span className="um-modal-title">{title}</span>
                    <button className="um-modal-close" onClick={onClose}>✕</button>
                </div>
                {children}
            </div>
        </div>
    );
}

const EMPTY_FORM = { username: '', email: '', full_name: '', password: '', role: 'engineer', department: '' };

export default function UserManagementPage() {
    const { token } = useAuth();
    const [users,     setUsers]     = useState([]);
    const [stats,     setStats]     = useState(null);
    const [tab,       setTab]       = useState('all');
    const [search,    setSearch]    = useState('');
    const [loading,   setLoading]   = useState(false);
    const [showAdd,   setShowAdd]   = useState(false);
    const [editUser,  setEditUser]  = useState(null);
    const [pwdUser,   setPwdUser]   = useState(null);
    const [form,      setForm]      = useState(EMPTY_FORM);
    const [newPwd,    setNewPwd]    = useState('');
    const [saving,    setSaving]    = useState(false);
    const [error,     setError]     = useState('');

    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const load = async () => {
        setLoading(true);
        try {
            const [uRes, sRes] = await Promise.all([
                fetch(`${API}/api/users?role=${tab === 'all' ? '' : tab}&search=${encodeURIComponent(search)}`, { headers }),
                fetch(`${API}/api/users/stats`, { headers }),
            ]);
            const [ud, sd] = await Promise.all([uRes.json(), sRes.json()]);
            setUsers(ud.users || []);
            setStats(sd);
        } finally { setLoading(false); }
    };

    useEffect(() => { load(); }, [tab, search]);

    const handleAdd = async () => {
        setSaving(true); setError('');
        try {
            const res = await fetch(`${API}/api/users`, { method: 'POST', headers, body: JSON.stringify(form) });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            setShowAdd(false); setForm(EMPTY_FORM); load();
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const handleEdit = async () => {
        setSaving(true); setError('');
        try {
            const res = await fetch(`${API}/api/users/${editUser.id}`, { method: 'PUT', headers, body: JSON.stringify(form) });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            setEditUser(null); load();
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const handleToggle = async (u) => {
        await fetch(`${API}/api/users/${u.id}/toggle`, { method: 'PATCH', headers, body: JSON.stringify({ is_active: !u.is_active }) });
        load();
    };

    const handleDelete = async (u) => {
        if (!confirm(`Delete user "${u.username}"? This cannot be undone.`)) return;
        await fetch(`${API}/api/users/${u.id}`, { method: 'DELETE', headers });
        load();
    };

    const handleResetPwd = async () => {
        setSaving(true); setError('');
        try {
            const res = await fetch(`${API}/api/users/${pwdUser.id}/password`, { method: 'PATCH', headers, body: JSON.stringify({ password: newPwd }) });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            setPwdUser(null); setNewPwd('');
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const openEdit = (u) => { setEditUser(u); setForm({ email: u.email, full_name: u.full_name, role: u.role, department: u.department || '' }); setError(''); };

    const StatCard = ({ value, label, color }) => (
        <div className="um-stat" style={{ borderTop: `3px solid ${color}` }}>
            <div className="um-stat-value" style={{ color }}>{value ?? '—'}</div>
            <div className="um-stat-label">{label}</div>
        </div>
    );

    return (
        <div className="um-page">
            {/* Header */}
            <div className="um-header">
                <div>
                    <h1 className="um-title">User Management</h1>
                    <p className="um-subtitle">Manage portal access, roles and permissions</p>
                </div>
                <button className="um-btn um-btn--primary" onClick={() => { setShowAdd(true); setForm(EMPTY_FORM); setError(''); }}>
                    + Add User
                </button>
            </div>

            {/* Stats */}
            <div className="um-stats-row">
                <StatCard value={stats?.total}    label="Total Users"       color="#6b7280" />
                <StatCard value={stats?.active}   label="Active"            color="#22c55e" />
                <StatCard value={stats?.admins}   label="Admins"            color="#f05a28" />
                <StatCard value={stats?.managers} label="Managers"          color="#3b82f6" />
                <StatCard value={stats?.engineers}label="Engineers"         color="#22c55e" />
                <StatCard value={stats?.viewers}  label="Viewers"           color="#6b7280" />
                <StatCard value={stats?.active_week} label="Active This Week" color="#a855f7" />
            </div>

            {/* Filters */}
            <div className="um-filters">
                <div className="um-tabs">
                    {ROLE_TABS.map(t => (
                        <button key={t.id} className={`um-tab ${tab === t.id ? 'um-tab--active' : ''}`} onClick={() => setTab(t.id)}>
                            {t.label}
                        </button>
                    ))}
                </div>
                <input
                    className="um-search"
                    placeholder="Search name, email or username…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {/* Table */}
            <div className="um-table-wrap">
                <table className="um-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Username</th>
                            <th>Role</th>
                            <th>Department</th>
                            <th>Status</th>
                            <th>Last Login</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="7" className="um-empty">Loading…</td></tr>
                        ) : users.length === 0 ? (
                            <tr><td colSpan="7" className="um-empty">No users found.</td></tr>
                        ) : users.map(u => (
                            <tr key={u.id} className="um-row">
                                <td>
                                    <div className="um-user-cell">
                                        <Avatar name={u.full_name} role={u.role} />
                                        <div>
                                            <div className="um-user-name">{u.full_name}</div>
                                            <div className="um-user-email">{u.email}</div>
                                        </div>
                                    </div>
                                </td>
                                <td><code className="um-code">{u.username}</code></td>
                                <td><RoleBadge role={u.role} /></td>
                                <td><span className="um-dept">{u.department || '—'}</span></td>
                                <td><StatusBadge active={u.is_active} /></td>
                                <td className="um-login">{u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</td>
                                <td>
                                    <div className="um-actions">
                                        <button className="um-act" title="Edit" onClick={() => openEdit(u)}>✏️</button>
                                        <button className="um-act" title="Reset password" onClick={() => { setPwdUser(u); setNewPwd(''); setError(''); }}>🔑</button>
                                        <button className="um-act" title={u.is_active ? 'Deactivate' : 'Activate'} onClick={() => handleToggle(u)}>
                                            {u.is_active ? '🔴' : '🟢'}
                                        </button>
                                        <button className="um-act um-act--danger" title="Delete" onClick={() => handleDelete(u)}>🗑️</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Roles legend */}
            <div className="um-legend">
                {ROLES.map(r => (
                    <div key={r.id} className="um-legend-item">
                        <RoleBadge role={r.id} />
                        <span className="um-legend-desc">{r.desc}</span>
                    </div>
                ))}
            </div>

            {/* ── Add User Modal ── */}
            {showAdd && (
                <Modal title="Add New User" onClose={() => setShowAdd(false)}>
                    <UserForm form={form} setForm={setForm} showPassword roles={ROLES} />
                    {error && <div className="um-form-error">{error}</div>}
                    <div className="um-modal-footer">
                        <button className="um-btn" onClick={() => setShowAdd(false)}>Cancel</button>
                        <button className="um-btn um-btn--primary" onClick={handleAdd} disabled={saving}>{saving ? 'Creating…' : 'Create User'}</button>
                    </div>
                </Modal>
            )}

            {/* ── Edit User Modal ── */}
            {editUser && (
                <Modal title={`Edit — ${editUser.full_name}`} onClose={() => setEditUser(null)}>
                    <UserForm form={form} setForm={setForm} roles={ROLES} />
                    {error && <div className="um-form-error">{error}</div>}
                    <div className="um-modal-footer">
                        <button className="um-btn" onClick={() => setEditUser(null)}>Cancel</button>
                        <button className="um-btn um-btn--primary" onClick={handleEdit} disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
                    </div>
                </Modal>
            )}

            {/* ── Reset Password Modal ── */}
            {pwdUser && (
                <Modal title={`Reset Password — ${pwdUser.username}`} onClose={() => setPwdUser(null)}>
                    <div className="um-form">
                        <label className="um-label">New Password</label>
                        <input className="um-input" type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="Min 8 characters" />
                    </div>
                    {error && <div className="um-form-error">{error}</div>}
                    <div className="um-modal-footer">
                        <button className="um-btn" onClick={() => setPwdUser(null)}>Cancel</button>
                        <button className="um-btn um-btn--primary" onClick={handleResetPwd} disabled={saving}>{saving ? 'Resetting…' : 'Reset Password'}</button>
                    </div>
                </Modal>
            )}
        </div>
    );
}

function UserForm({ form, setForm, showPassword, roles }) {
    const f = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));
    return (
        <div className="um-form um-form--grid">
            <div className="um-form-row">
                <div className="um-form-group">
                    <label className="um-label">Full Name *</label>
                    <input className="um-input" value={form.full_name} onChange={f('full_name')} placeholder="e.g. Rajesh Kumar" />
                </div>
                <div className="um-form-group">
                    <label className="um-label">Email *</label>
                    <input className="um-input" type="email" value={form.email} onChange={f('email')} placeholder="user@icicilombard.com" />
                </div>
            </div>
            <div className="um-form-row">
                {showPassword && (
                    <div className="um-form-group">
                        <label className="um-label">Username *</label>
                        <input className="um-input" value={form.username} onChange={f('username')} placeholder="username" />
                    </div>
                )}
                {showPassword && (
                    <div className="um-form-group">
                        <label className="um-label">Password *</label>
                        <input className="um-input" type="password" value={form.password} onChange={f('password')} placeholder="Min 8 characters" />
                    </div>
                )}
            </div>
            <div className="um-form-row">
                <div className="um-form-group">
                    <label className="um-label">Role *</label>
                    <select className="um-input" value={form.role} onChange={f('role')}>
                        {roles.map(r => <option key={r.id} value={r.id}>{r.label} — {r.desc}</option>)}
                    </select>
                </div>
                <div className="um-form-group">
                    <label className="um-label">Department</label>
                    <input className="um-input" value={form.department} onChange={f('department')} placeholder="e.g. Cloud Ops" />
                </div>
            </div>
        </div>
    );
}
