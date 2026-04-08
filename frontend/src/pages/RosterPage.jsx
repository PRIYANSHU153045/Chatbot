import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

const API = import.meta.env.VITE_API_URL || '';

const VALID_TEAMS = [
    'DBA', 'Cloud Network', 'AWS Support', 'Cloud Operation',
    'EKS Support', 'DevSecOps', 'Azure Support', 'Floor Manager',
    'Dynatrace Team'
];

const SHIFTS = ['Day (9AM-6PM)', 'Night (10PM-7AM)', 'Rotational'];

const INITIAL_SCHEDULE = [
    { day: 'Monday', shift: 'Off' },
    { day: 'Tuesday', shift: 'Off' },
    { day: 'Wednesday', shift: 'Off' },
    { day: 'Thursday', shift: 'Off' },
    { day: 'Friday', shift: 'Off' },
    { day: 'Saturday', shift: 'Off' },
    { day: 'Sunday', shift: 'Off' }
];

export default function RosterPage() {
    const { token } = useAuth();
    const [roster, setRoster] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editId, setEditId] = useState(null);
    const [search, setSearch] = useState('');
    const [teamFilter, setTeamFilter] = useState('All');
    const [shiftFilter, setShiftFilter] = useState('All');
    const [statusTodayFilter, setStatusTodayFilter] = useState('All'); // Working Day, Working Night, Off
    
    const [form, setForm] = useState({ 
        name: '', 
        team: '', 
        shift: 'Day (9AM-6PM)', 
        schedule: [...INITIAL_SCHEDULE] 
    });

    // AI Generation state
    const [showAI, setShowAI] = useState(false);
    const [aiMode, setAiMode] = useState('manual');
    const [aiForm, setAiForm] = useState({ name: '', team: '' });
    const [aiInputs, setAiInputs] = useState([]); // {name, team}
    const [aiGeneratedResults, setAiGeneratedResults] = useState({}); // { teamName: { memberName: [schedule] } }
    const [aiLoading, setAiLoading] = useState(false);
    const aiFileInputRef = useRef(null);

    // Detailed View state
    const [viewingSchedule, setViewingSchedule] = useState(null); // Member object

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const fetchRoster = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/roster`, { headers });
            const data = await res.json();
            setRoster(data.roster || []);
        } catch (err) {
            console.error('Failed to load roster:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchRoster(); }, []);

    // ── CRUD ─────────────────────────────────────────────────
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name || !form.team) return;
        try {
            if (editId) {
                await fetch(`${API}/api/roster/${editId}`, { method: 'PUT', headers, body: JSON.stringify(form) });
            } else {
                await fetch(`${API}/api/roster`, { method: 'POST', headers, body: JSON.stringify(form) });
            }
            resetForm();
            fetchRoster();
        } catch (err) {
            console.error('Failed to save:', err);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Delete this team member?')) return;
        try {
            await fetch(`${API}/api/roster/${id}`, { method: 'DELETE', headers });
            fetchRoster();
        } catch (err) {
            console.error('Failed to delete:', err);
        }
    };

    const startEdit = (member) => {
        setEditId(member.id);
        setForm({ 
            name: member.name, 
            team: member.team, 
            shift: member.shift, 
            schedule: (Array.isArray(member.schedule) && member.schedule.length === 7) 
                ? member.schedule 
                : [...INITIAL_SCHEDULE] 
        });
        setShowForm(true);
    };

    const resetForm = () => {
        setForm({ 
            name: '', 
            team: '', 
            shift: 'Day (9AM-6PM)', 
            schedule: [...INITIAL_SCHEDULE] 
        });
        setEditId(null);
        setShowForm(false);
    };

    // ── AI Roster Generation ─────────────────────────────────
    const handleAIFileInput = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setAiLoading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch(`${API}/api/roster/parse-ai-file`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });

            if (!res.ok) throw new Error(`Server error: ${res.status}`);
            
            const data = await res.json();
            setAiInputs(data.inputs || []);
            setAiGeneratedResults({});
        } catch (err) {
            alert('Failed: ' + err.message);
        } finally {
            setAiLoading(false);
            if (aiFileInputRef.current) aiFileInputRef.current.value = '';
        }
    };

    const generateTeamRoster = async (teamName, teamMembers) => {
        setAiLoading(true);
        try {
            const res = await fetch(`${API}/api/roster/generate-team`, {
                method: 'POST', headers,
                body: JSON.stringify({ team: teamName, members: teamMembers })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            
            setAiGeneratedResults(prev => ({
                ...prev,
                [teamName]: data.schedules
            }));
        } catch (err) {
            alert('AI Generation failed: ' + err.message);
        } finally {
            setAiLoading(false);
        }
    };

    const cycleShiftAI = (teamName, memberName, dayIndex) => {
        setAiGeneratedResults(prev => {
            const next = { ...prev };
            const teamResults = { ...next[teamName] };
            const memberSchedule = [...teamResults[memberName]];
            const currentShift = memberSchedule[dayIndex].shift;
            
            const shifts = ['Day', 'Night', 'Off'];
            const nextIndex = (shifts.indexOf(currentShift) + 1) % shifts.length;
            
            memberSchedule[dayIndex] = { ...memberSchedule[dayIndex], shift: shifts[nextIndex] };
            teamResults[memberName] = memberSchedule;
            next[teamName] = teamResults;
            return next;
        });
    };

    const applyToRoster = async (teamName, schedulesMap) => {
        setAiLoading(true);
        try {
            const results = Object.entries(schedulesMap).map(([name, schedule]) => ({
                name, team: teamName, schedule
            }));
            
            const res = await fetch(`${API}/api/roster/apply-bulk`, {
                method: 'POST', headers,
                body: JSON.stringify({ results })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            
            alert(`Schedules applied for ${teamName}!`);
            fetchRoster();
            setAiGeneratedResults(prev => {
                const next = { ...prev };
                delete next[teamName];
                return next;
            });
        } catch (err) {
            alert('Failed to apply: ' + err.message);
        } finally {
            setAiLoading(false);
        }
    };

    const getShiftColor = (shift) => {
        if (shift === 'Day') return '#22c55e';
        if (shift === 'Night') return '#a78bfa';
        return '#6b7280';
    };

    const getShiftIcon = (shift) => {
        if (shift === 'Day') return '☀';
        if (shift === 'Night') return '🌙';
        return '—';
    };

    const todayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());

    // ── Filtering ────────────────────────────────────────────
    const filtered = roster.filter(m => {
        const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) ||
            m.team.toLowerCase().includes(search.toLowerCase());
        const matchesTeam = teamFilter === 'All' || m.team === teamFilter;
        const matchesShift = shiftFilter === 'All' || m.shift === shiftFilter;
        
        let matchesStatusToday = true;
        if (statusTodayFilter !== 'All') {
            const todayShiftItem = Array.isArray(m.schedule) 
                ? m.schedule.find(s => s.day === todayName) 
                : null;
            const todayShift = todayShiftItem?.shift;
            
            if (statusTodayFilter === 'Working Day') matchesStatusToday = (todayShift === 'Day');
            else if (statusTodayFilter === 'Working Night') matchesStatusToday = (todayShift === 'Night');
            else if (statusTodayFilter === 'Off') matchesStatusToday = (todayShift === 'Off');
        }

        return matchesSearch && matchesTeam && matchesShift && matchesStatusToday;
    });

    const getStatusBadge = (member) => {
        const todayShiftItem = Array.isArray(member.schedule) 
            ? member.schedule.find(s => s.day === todayName) 
            : null;
        const todayShift = todayShiftItem?.shift;
        
        if (todayShift === 'Day') return <span className="status-badge working-day">Working (Day) ☀</span>;
        if (todayShift === 'Night') return <span className="status-badge working-night">Working (Night) 🌙</span>;
        if (todayShift === 'Off') return <span className="status-badge off">Off Duty —</span>;
        return <span className="status-badge unknown">No Schedule</span>;
    };

    const inputsByTeam = aiInputs.reduce((acc, curr) => {
        if (!acc[curr.team]) acc[curr.team] = [];
        acc[curr.team].push(curr);
        return acc;
    }, {});

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">👥 Roster Management</h1>
                    <p className="page-subtitle">Manage IT team shifts, non-overlapping weekly schedules, and coverage</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn-3d btn-ghost-3d" onClick={() => { setShowAI(!showAI); setAiGeneratedResults({}); setAiInputs([]); }}>
                        🤖 AI Roster
                    </button>
                    <button className="btn-3d btn-primary-3d" onClick={() => { setShowForm(!showForm); if (showForm) resetForm(); }}>
                        {showForm ? '✕ Close' : '➕ Add Member'}
                    </button>
                </div>
            </div>

            {/* AI Roster Generator Overlay */}
            {showAI && (
                <div className="card-3d ai-roster-card" style={{ border: '2px solid var(--il-orange)', boxShadow: '0 0 50px rgba(240, 90, 40, 0.2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <h3 style={{ color: 'var(--text)' }}>🤖 Team-Based AI Roster</h3>
                        <div className="ai-mode-tabs">
                            <button className={`tab-btn ${aiMode === 'manual' ? 'tab-active' : ''}`} onClick={() => setAiMode('manual')}>Manual Entry</button>
                            <button className={`tab-btn ${aiMode === 'file' ? 'tab-active' : ''}`} onClick={() => setAiMode('file')}>Bulk Excel Upload</button>
                        </div>
                    </div>

                    {aiMode === 'manual' ? (
                        <div className="ai-manual-section">
                            <div className="form-grid" style={{ marginBottom: 16 }}>
                                <div className="form-group">
                                    <label>Name *</label>
                                    <input className="input-3d" value={aiForm.name} onChange={e => setAiForm({...aiForm, name: e.target.value})} placeholder="Employee name" />
                                </div>
                                <div className="form-group">
                                    <label>Team *</label>
                                    <select className="input-3d visible-select" value={aiForm.team} onChange={e => setAiForm({...aiForm, team: e.target.value})}>
                                        <option value="">Select team...</option>
                                        {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button className="btn-3d btn-primary-3d" onClick={() => generateTeamRoster(aiForm.team, [{name: aiForm.name}])} disabled={aiLoading || !aiForm.name || !aiForm.team}>
                                {aiLoading ? '⏳ AI Thinking...' : '🤖 Generate Weekly Schedule'}
                            </button>
                        </div>
                    ) : (
                        <div className="ai-file-section">
                            {!aiInputs.length ? (
                                <div className="upload-box-3d" onClick={() => aiFileInputRef.current?.click()} style={{ padding: '40px', border: '2px dashed var(--card-border)', textAlign: 'center' }}>
                                    <span style={{ fontSize: 40 }}>📄</span>
                                    <p style={{ marginTop: 12 }}>Upload Excel/CSV with <strong>Name</strong> and <strong>Team</strong> columns</p>
                                    <input type="file" ref={aiFileInputRef} accept=".xlsx,.xls,.csv" onChange={handleAIFileInput} style={{ display: 'none' }} />
                                </div>
                            ) : (
                                <div className="ai-teams-preview">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                        <p style={{ fontWeight: 700 }}>Detected Teams ({Object.keys(inputsByTeam).length})</p>
                                        <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setAiInputs([])}>✕ Clear All</button>
                                    </div>
                                    {Object.entries(inputsByTeam).map(([teamName, teamMembers]) => (
                                        <div key={teamName} className="team-group-card card-3d" style={{ background: 'var(--bg-3)', marginBottom: 16, padding: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                                <div>
                                                    <span className="team-badge" style={{ fontSize: 13, background: 'var(--il-orange-light)', color: 'var(--il-orange)' }}>{teamName}</span>
                                                    <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-3)' }}>{teamMembers.length} members</span>
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                    {aiGeneratedResults[teamName] && (
                                                        <span style={{ fontSize: 11, color: 'var(--il-orange)', fontWeight: 600, animation: 'pulse 2s infinite' }}>
                                                            💡 Click icons to cycle shifts
                                                        </span>
                                                    )}
                                                    {!aiGeneratedResults[teamName] ? (
                                                        <button className="btn-3d btn-primary-3d btn-sm" onClick={() => generateTeamRoster(teamName, teamMembers)} disabled={aiLoading}>
                                                            🤖 Generate Team Roster
                                                        </button>
                                                    ) : (
                                                        <button className="btn-3d btn-success-3d btn-sm" onClick={() => applyToRoster(teamName, aiGeneratedResults[teamName])} disabled={aiLoading}>
                                                            ✅ Apply to Main Roster
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {aiGeneratedResults[teamName] && (
                                                <div className="ai-team-results" style={{ overflowX: 'auto' }}>
                                                    <table className="mini-table" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10 }}>
                                                        <thead>
                                                            <tr>
                                                                <th style={{ textAlign: 'left', padding: '8px' }}>Member</th>
                                                                {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <th key={d}>{d}</th>)}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Object.entries(aiGeneratedResults[teamName]).map(([name, schedule]) => (
                                                                <tr key={name} style={{ borderTop: '1px solid var(--card-border)' }}>
                                                                    <td style={{ padding: '8px' }}><strong>{name}</strong></td>
                                                                    {schedule.map((s, i) => (
                                                                        <td key={i} style={{ textAlign: 'center', padding: '8px' }}>
                                                                            <button 
                                                                                className="shift-toggle-btn" 
                                                                                onClick={() => cycleShiftAI(teamName, name, i)}
                                                                                style={{ background: 'none', border: 'none', color: getShiftColor(s.shift), fontWeight: 700, cursor: 'pointer', fontSize: '16px' }}
                                                                            >
                                                                                {getShiftIcon(s.shift)}
                                                                            </button>
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Main Roster Table */}
            <div className="card-3d" style={{ marginTop: showAI ? 40 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: '15px' }}>
                    <h3 style={{ color: 'var(--text)', margin: 0 }}>📋 Master Team Roster</h3>
                    
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <select className="input-3d btn-sm visible-select" value={teamFilter} onChange={e => setTeamFilter(e.target.value)} style={{ width: '150px' }}>
                            <option value="All">All Teams</option>
                            {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        
                        <select className="input-3d btn-sm visible-select" value={statusTodayFilter} onChange={e => setStatusTodayFilter(e.target.value)} style={{ width: '170px' }}>
                            <option value="All">Today: All Status</option>
                            <option value="Working Day">Today: Day Shift ☀</option>
                            <option value="Working Night">Today: Night Shift 🌙</option>
                            <option value="Off">Today: Off —</option>
                        </select>

                        <div className="search-input-wrap" style={{ width: '200px' }}>
                            <span className="search-icon">🔍</span>
                            <input className="search-input-3d" placeholder="Search name..." value={search} onChange={e => setSearch(e.target.value)} />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div className="loading-state">Loading master roster...</div>
                ) : filtered.length === 0 ? (
                    <div className="empty-state-3d">
                        <span className="empty-icon">👥</span>
                        <p>No members found. Use AI Roster or Add Member to get started.</p>
                    </div>
                ) : (
                    <div className="table-wrap-3d">
                        <table className="table-3d roster-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Team</th>
                                    <th>Status Today</th>
                                    <th>Default Shift</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(m => (
                                    <tr key={m.id}>
                                        <td style={{ minWidth: '150px' }}><strong>{m.name}</strong></td>
                                        <td><span className="team-badge">{m.team}</span></td>
                                        <td>{getStatusBadge(m)}</td>
                                        <td>
                                            <span className={`shift-badge ${m.shift?.includes('Night') ? 'shift-night' : m.shift?.includes('Rotational') ? 'shift-rotational' : 'shift-day'}`}>
                                                {m.shift}
                                            </span>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '4px' }}>
                                                <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setViewingSchedule(m)} title="View Weekly Roster">📅</button>
                                                <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => startEdit(m)} title="Edit">✏</button>
                                                <button className="btn-3d btn-danger-3d btn-sm" onClick={() => handleDelete(m.id)} title="Delete">🗑</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            
            {/* Add Member Form Modal */}
            {showForm && (
                <div className="form-overlay-3d" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="card-3d form-modal-3d" style={{ width: '600px', maxWidth: '95%' }}>
                        <h3 style={{ marginBottom: 20 }}>{editId ? '✏ Edit Team Member' : '➕ Add New Member'}</h3>
                        <form onSubmit={handleSubmit}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                                <div className="form-group">
                                    <label>Full Name</label>
                                    <input className="input-3d" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
                                </div>
                                <div className="form-group">
                                    <label>Team</label>
                                    <select className="input-3d visible-select" value={form.team} onChange={e => setForm({...form, team: e.target.value})} required>
                                        <option value="">Select team...</option>
                                        {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                                    <label>Default Shift (Initial reference)</label>
                                    <select className="input-3d visible-select" value={form.shift} onChange={e => setForm({...form, shift: e.target.value})}>
                                        {SHIFTS.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="manual-schedule-section">
                                <label style={{ display: 'block', marginBottom: '12px', fontWeight: 600 }}>📅 Weekly Schedule (Manual)</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px' }}>
                                    {form.schedule.map((s, i) => (
                                        <div key={i} style={{ textAlign: 'center' }}>
                                            <div style={{ fontSize: '10px', color: 'var(--text-3)', marginBottom: '4px' }}>{s.day.slice(0,3)}</div>
                                            <button 
                                                type="button"
                                                className={`shift-badge-btn ${s.shift === 'Day' ? 'shift-day' : s.shift === 'Night' ? 'shift-night' : 'shift-off'}`}
                                                style={{ 
                                                    width: '100%', padding: '8px 0', border: '1px solid var(--card-border)', 
                                                    borderRadius: '8px', cursor: 'pointer', fontSize: '14px',
                                                    background: s.shift === 'Day' ? 'rgba(34, 197, 94, 0.1)' : s.shift === 'Night' ? 'rgba(167, 139, 250, 0.1)' : 'transparent',
                                                    color: s.shift === 'Day' ? '#22c55e' : s.shift === 'Night' ? '#a78bfa' : 'var(--text-3)'
                                                }}
                                                onClick={() => {
                                                    const nextSchedule = [...form.schedule];
                                                    const shifts = ['Day', 'Night', 'Off'];
                                                    const nextIdx = (shifts.indexOf(s.shift) + 1) % shifts.length;
                                                    nextSchedule[i] = { ...s, shift: shifts[nextIdx] };
                                                    setForm({ ...form, schedule: nextSchedule });
                                                }}
                                            >
                                                {getShiftIcon(s.shift)}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '10px', marginTop: 32 }}>
                                <button type="submit" className="btn-3d btn-primary-3d">Save Member</button>
                                <button type="button" className="btn-3d btn-ghost-3d" onClick={resetForm}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Detailed Weekly Schedule Modal */}
            {viewingSchedule && (
                <div className="form-overlay-3d" onClick={() => setViewingSchedule(null)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="card-3d form-modal-3d" onClick={e => e.stopPropagation()} style={{ width: '600px', maxWidth: '95%', padding: '30px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                            <div>
                                <h3 style={{ margin: 0 }}>📅 Full Weekly Roster</h3>
                                <p style={{ margin: '4px 0 0', color: 'var(--text-3)' }}>{viewingSchedule.name} • {viewingSchedule.team}</p>
                            </div>
                            <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setViewingSchedule(null)}>✕</button>
                        </div>

                        <div className="full-weekly-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '12px' }}>
                            {Array.isArray(viewingSchedule.schedule) && viewingSchedule.schedule.length === 7 ? (
                                viewingSchedule.schedule.map((s, i) => (
                                    <div key={i} className="day-detail-card" style={{ 
                                        background: 'var(--bg-3)', padding: '15px 10px', borderRadius: '12px', textAlign: 'center',
                                        borderBottom: `4px solid ${getShiftColor(s.shift)}`, animation: `fadeIn 0.3s ease-out ${i * 0.05}s`
                                    }}>
                                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-3)', marginBottom: 8 }}>{s.day.slice(0, 3)}</div>
                                        <div style={{ fontSize: '24px', marginBottom: 4 }}>{getShiftIcon(s.shift)}</div>
                                        <div style={{ fontSize: '11px', fontWeight: 700, color: getShiftColor(s.shift) }}>{s.shift}</div>
                                    </div>
                                ))
                            ) : (
                                <div style={{ gridColumn: 'span 7', textAlign: 'center', padding: '40px', color: 'var(--text-3)' }}>
                                    No weekly schedule has been generated for this member yet.
                                </div>
                            )}
                        </div>

                        <div style={{ marginTop: 30, display: 'flex', justifyContent: 'flex-end' }}>
                            <button className="btn-3d btn-primary-3d" onClick={() => setViewingSchedule(null)}>Close View</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
