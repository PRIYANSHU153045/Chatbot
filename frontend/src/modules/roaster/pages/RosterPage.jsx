import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';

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
    const [generationType, setGenerationType] = useState('Weekly');
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [activeEditCell, setActiveEditCell] = useState(null);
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
                body: JSON.stringify({ team: teamName, members: teamMembers, generationType, targetMonth: selectedMonth, targetYear: selectedYear })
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

    const handleShiftSelect = (shiftValue) => {
        if (!activeEditCell) return;
        const { team, name, dayIndex } = activeEditCell;
        setAiGeneratedResults(prev => {
            const next = { ...prev };
            const teamResults = { ...next[team] };
            const memberSchedule = [...teamResults[name]];
            memberSchedule[dayIndex] = { ...memberSchedule[dayIndex], shift: shiftValue };
            teamResults[name] = memberSchedule;
            next[team] = teamResults;
            return next;
        });
        setActiveEditCell(null);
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
        if (shift === 'Day' || shift === 'Day Shift') return '#22c55e';
        if (shift === 'Night' || shift === 'Night Shift') return '#a78bfa';
        if (shift === 'Leave' || shift === 'Sick Leave') return '#ef4444';
        if (['Available on call', 'On Call', 'Backup', 'Emergency Support', 'Weekend Support', 'Escalation Support'].includes(shift)) return '#f59e0b';
        return '#6b7280';
    };

    const getShiftIcon = (shift) => {
        if (shift === 'Day' || shift === 'Day Shift') return '☀';
        if (shift === 'Night' || shift === 'Night Shift') return '🌙';
        if (shift === 'Leave' || shift === 'Sick Leave') return '🛏';
        if (['Available on call', 'On Call', 'Backup', 'Emergency Support', 'Weekend Support', 'Escalation Support'].includes(shift)) return '📞';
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
        
        if (todayShift === 'Day' || todayShift === 'Day Shift') return <span className="status-badge working-day">Working (Day) ☀</span>;
        if (todayShift === 'Night' || todayShift === 'Night Shift') return <span className="status-badge working-night">Working (Night) 🌙</span>;
        if (todayShift === 'Leave' || todayShift === 'Sick Leave') return <span className="status-badge" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid currentColor' }}>Leave 🛏</span>;
        if (['Available on call', 'On Call', 'Backup', 'Emergency Support', 'Weekend Support', 'Escalation Support'].includes(todayShift)) return <span className="status-badge" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', border: '1px solid currentColor' }}>Support 📞</span>;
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
                    <button className="btn-3d btn-ghost-3d" onClick={() => { setShowForm(false); setShowAI(true); setAiGeneratedResults({}); }}>
                        ⚙️ Generate Roster
                    </button>
                    <button className="btn-3d btn-primary-3d" onClick={() => { setShowAI(false); setShowForm(!showForm); if (showForm) resetForm(); }}>
                        {showForm ? '✕ Close Form' : '➕ Add Member'}
                    </button>
                </div>
            </div>

            {/* AI Roster Generator Overlay */}
            {showAI && (
                <div className="card-3d ai-roster-card" style={{ border: '1px solid var(--card-border)', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', background: 'var(--bg-2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingBottom: 15, borderBottom: '1px solid var(--card-border)' }}>
                        <h3 style={{ color: 'var(--text)', fontSize: '18px', fontWeight: 700, margin: 0 }}>
                            ⚙️ Generate Team Roster
                        </h3>
                        <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setShowAI(false)} style={{ background: 'var(--bg-3)' }}>✕ Close</button>
                    </div>

                    <div className="ai-manual-section">
                        {!Object.keys(aiGeneratedResults).length ? (
                            <>
                                <div className="form-group" style={{ marginBottom: 20 }}>
                                    <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-2)', display: 'block', marginBottom: 8 }}>Select Team to Generate For</label>
                                    <select 
                                        className="input-3d" 
                                        value={aiForm.team || VALID_TEAMS[0]} 
                                        onChange={e => setAiForm({...aiForm, team: e.target.value})}
                                    >
                                        <option value="">Select team...</option>
                                        {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="form-group" style={{ marginBottom: '20px' }}>
                                    <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-2)', display: 'block', marginBottom: 8 }}>Schedule Type</label>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', marginTop: 8, alignItems: 'center', padding: '12px', background: 'var(--bg-3)', borderRadius: '8px', border: '1px solid var(--card-border)' }}>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: 'var(--text)' }}>
                                            <input type="radio" value="Weekly" checked={generationType === 'Weekly'} onChange={() => setGenerationType('Weekly')} style={{ accentColor: 'var(--il-orange)' }} /> Weekly Rotation
                                        </label>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', color: 'var(--text)' }}>
                                            <input type="radio" value="Monthly" checked={generationType === 'Monthly'} onChange={() => setGenerationType('Monthly')} style={{ accentColor: 'var(--il-orange)' }} /> Monthly Template
                                        </label>
                                        {generationType === 'Monthly' && (
                                            <select 
                                                className="input-3d" 
                                                value={selectedMonth} 
                                                onChange={e => setSelectedMonth(Number(e.target.value))} 
                                                style={{ minWidth: '160px' }}
                                            >
                                                {Array.from({length: 12}).map((_, i) => (
                                                    <option key={i} value={i}>{new Date(selectedYear, i).toLocaleString('default', { month: 'long', year: 'numeric' })}</option>
                                                ))}
                                            </select>
                                        )}
                                    </div>
                                </div>
                                <button 
                                    className="btn-3d btn-primary-3d" 
                                    onClick={() => {
                                        const targetTeam = aiForm.team || VALID_TEAMS[0];
                                        const teamMembers = roster.filter(m => m.team === targetTeam).map(m => ({ name: m.name }));
                                        if (teamMembers.length === 0) {
                                            alert(`No members found for ${targetTeam}. Please add members first.`);
                                            return;
                                        }
                                        generateTeamRoster(targetTeam, teamMembers);
                                    }} 
                                    disabled={aiLoading} 
                                    style={{ width: '100%', padding: '12px', fontSize: '15px' }}
                                >
                                    {aiLoading ? '⏳ Generating...' : `⚡ Generate ${generationType} Roster`}
                                </button>
                            </>
                        ) : (
                            <div className="ai-teams-preview">
                                {Object.entries(aiGeneratedResults).map(([teamName, scheduleMap]) => (
                                    <div key={teamName} className="team-group-card card-3d" style={{ background: 'var(--bg-3)', marginBottom: 16, padding: '16px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                            <div>
                                                <span className="team-badge" style={{ fontSize: 13, background: 'var(--il-orange-light)', color: 'var(--il-orange)' }}>{teamName}</span>
                                                <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-3)' }}>{Object.keys(scheduleMap).length} members</span>
                                            </div>
                                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{ fontSize: 11, color: 'var(--il-orange)', fontWeight: 600, animation: 'pulse 2s infinite' }}>
                                                    💡 Click cells to manually edit shifts
                                                </span>
                                                <button className="btn-3d btn-success-3d btn-sm" onClick={() => applyToRoster(teamName, scheduleMap)} disabled={aiLoading}>
                                                    ✅ Apply to Main Roster
                                                </button>
                                                <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setAiGeneratedResults({})}>
                                                    ✕ Cancel
                                                </button>
                                            </div>
                                        </div>

                                            {aiGeneratedResults[teamName] && (
                                                <div className="ai-team-results" style={{ overflowX: 'auto', paddingBottom: '10px' }}>
                                                    <table className="mini-table" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 10 }}>
                                                        <thead>
                                                            <tr>
                                                                <th style={{ textAlign: 'left', padding: '8px', minWidth: '120px', position: 'sticky', left: 0, background: 'var(--bg-3)', zIndex: 1, boxShadow: '2px 0 5px rgba(0,0,0,0.1)' }}>Member</th>
                                                                {aiGeneratedResults[teamName][Object.keys(aiGeneratedResults[teamName])[0]].map((s, idx) => {
                                                                    const parts = s.day.split('(');
                                                                    return (
                                                                        <th key={idx} style={{ textAlign: 'center', padding: '8px', minWidth: '85px', fontSize: '12px' }}>
                                                                            <div style={{ fontWeight: 600 }}>{parts[0].trim()}</div>
                                                                            {parts[1] && <div style={{ fontSize: '10px', color: 'var(--text-3)', fontWeight: 400 }}>{`(${parts[1]}`}</div>}
                                                                        </th>
                                                                    );
                                                                })}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Object.entries(aiGeneratedResults[teamName]).map(([name, schedule]) => (
                                                                <tr key={name} style={{ borderTop: '1px solid var(--card-border)' }}>
                                                                    <td style={{ padding: '8px', position: 'sticky', left: 0, background: 'var(--bg-3)', zIndex: 1, boxShadow: '2px 0 5px rgba(0,0,0,0.1)' }}><strong>{name}</strong></td>
                                                                    {schedule.map((s, i) => (
                                                                        <td key={i} style={{ textAlign: 'center', padding: '8px', minWidth: '85px', position: 'relative' }}>
                                                                            <button 
                                                                                className="shift-toggle-btn" 
                                                                                onClick={() => setActiveEditCell({ team: teamName, name, dayIndex: i })}
                                                                                style={{ 
                                                                                    background: 'none', border: '1px solid transparent', color: getShiftColor(s.shift), 
                                                                                    fontWeight: 700, cursor: 'pointer', fontSize: '16px',
                                                                                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', width: '100%',
                                                                                    borderRadius: '8px', padding: '4px'
                                                                                }}
                                                                                // Hover effect added via CSS but basic inline hover handles gracefully
                                                                                onMouseOver={(e) => e.currentTarget.style.borderColor = 'var(--card-border)'}
                                                                                onMouseOut={(e) => e.currentTarget.style.borderColor = 'transparent'}
                                                                            >
                                                                                <span>{getShiftIcon(s.shift)}</span>
                                                                                <span style={{ fontSize: '9px', fontWeight: 600 }}>{s.shift.replace(' Shift', '')}</span>
                                                                            </button>

                                                                            {/* Floating Context Menu */}
                                                                            {activeEditCell?.team === teamName && activeEditCell?.name === name && activeEditCell?.dayIndex === i && (
                                                                                <div style={{
                                                                                    position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)',
                                                                                    background: 'var(--bg-3)', border: '1px solid var(--card-border)',
                                                                                    borderRadius: '8px', padding: '8px', zIndex: 10,
                                                                                    boxShadow: '0 10px 25px rgba(0,0,0,0.2)', width: '140px',
                                                                                    display: 'flex', flexDirection: 'column', gap: '4px'
                                                                                }}>
                                                                                    <div style={{ fontSize: '11px', color: 'var(--text-3)', marginBottom: '4px', borderBottom: '1px solid var(--card-border)', paddingBottom: '4px' }}>Set Shift</div>
                                                                                    {['Day Shift', 'Night Shift', 'Available on call', 'Weekend Support', 'Leave', 'Sick Leave', 'Off'].map(opts => (
                                                                                        <button 
                                                                                            key={opts} 
                                                                                            onClick={(e) => { e.stopPropagation(); handleShiftSelect(opts); }}
                                                                                            style={{ 
                                                                                                background: 'transparent', border: 'none', textAlign: 'left', 
                                                                                                padding: '4px 6px', fontSize: '12px', cursor: 'pointer',
                                                                                                borderRadius: '4px', color: getShiftColor(opts)
                                                                                            }}
                                                                                            onMouseOver={(e) => e.currentTarget.style.background = 'var(--bg-1)'}
                                                                                            onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                                                                                        >
                                                                                            {getShiftIcon(opts)} {opts}
                                                                                        </button>
                                                                                    ))}
                                                                                </div>
                                                                            )}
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
                </div>
            )}

            {/* Main Roster Table */}
            <div className="card-3d" style={{ marginTop: showAI ? 40 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: '15px' }}>
                    <h3 style={{ color: 'var(--text)', margin: 0 }}>📋 Master Team Roster</h3>
                    
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <select className="input-3d" value={teamFilter} onChange={e => setTeamFilter(e.target.value)} style={{ width: '150px' }}>
                            <option value="All">All Teams</option>
                            {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        
                        <select className="input-3d" value={statusTodayFilter} onChange={e => setStatusTodayFilter(e.target.value)} style={{ width: '170px' }}>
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
                    <div className="card-3d form-modal-3d" style={{ width: '480px', maxWidth: '95%' }}>
                        <h3 style={{ marginBottom: 20 }}>{editId ? '✏ Edit Team Member' : '➕ Add New Member'}</h3>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group" style={{ marginBottom: 16 }}>
                                <label>Full Name</label>
                                <input className="input-3d" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Enter member name" required />
                            </div>
                            <div className="form-group" style={{ marginBottom: 24 }}>
                                <label>Team</label>
                                <select className="input-3d" value={form.team} onChange={e => setForm({...form, team: e.target.value})} required>
                                    <option value="">Select team...</option>
                                    {VALID_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button type="submit" className="btn-3d btn-primary-3d" style={{ flex: 1 }}>💾 {editId ? 'Update Member' : 'Add to Database'}</button>
                                <button type="button" className="btn-3d btn-ghost-3d" onClick={resetForm}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Detailed Schedule Modal */}
            {viewingSchedule && (
                <div className="form-overlay-3d" onClick={() => setViewingSchedule(null)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div className="card-3d form-modal-3d" onClick={e => e.stopPropagation()} style={{ width: '800px', maxWidth: '95%', padding: '30px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                            <div>
                                <h3 style={{ margin: 0 }}>📅 {viewingSchedule.schedule?.length > 7 ? 'Full Monthly Roster' : 'Full Weekly Roster'}</h3>
                                <p style={{ margin: '4px 0 0', color: 'var(--text-3)' }}>{viewingSchedule.name} • {viewingSchedule.team}</p>
                            </div>
                            <button className="btn-3d btn-ghost-3d btn-sm" onClick={() => setViewingSchedule(null)}>✕</button>
                        </div>

                        <div className="full-weekly-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px', maxHeight: '60vh', overflowY: 'auto', paddingRight: '4px' }}>
                            {Array.isArray(viewingSchedule.schedule) && viewingSchedule.schedule.length > 0 ? (
                                viewingSchedule.schedule.map((s, i) => {
                                    let primaryText = '';
                                    let secondaryText = '';
                                    
                                    const monthMatch = s.day.match(/([A-Za-z]+)\s+(\d+)\s+\((.*?)\)/);
                                    const dayMatch = s.day.match(/(\d+)\s*\((.*?)\)/);
                                    
                                    if (monthMatch) {
                                        primaryText = monthMatch[2];
                                        secondaryText = `${monthMatch[1].slice(0,3)} • ${monthMatch[3]}`;
                                    } else if (dayMatch) {
                                        primaryText = dayMatch[1];
                                        secondaryText = dayMatch[2];
                                    } else {
                                        primaryText = s.day.slice(0, 3);
                                        secondaryText = s.day;
                                    }

                                    return (
                                        <div key={i} className="day-detail-card" style={{ 
                                            background: 'var(--bg-3)', padding: '8px 4px', borderRadius: '8px', textAlign: 'center',
                                            borderBottom: `3px solid ${getShiftColor(s.shift)}`, animation: `fadeIn 0.3s ease-out ${i * 0.02}s`,
                                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', minHeight: '85px'
                                        }}>
                                            <div>
                                                <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{primaryText}</div>
                                                <div style={{ fontSize: '9px', fontWeight: 600, color: 'var(--text-3)', marginBottom: 4, marginTop: 4, textTransform: 'uppercase' }}>{secondaryText}</div>
                                            </div>
                                            <div style={{ fontSize: '18px', marginBottom: 2 }}>{getShiftIcon(s.shift)}</div>
                                            <div style={{ 
                                                fontSize: '10px', fontWeight: 700, color: getShiftColor(s.shift),
                                                whiteSpace: 'normal', lineHeight: 1.1, wordWrap: 'break-word', maxWidth: '100%'
                                            }}>{s.shift}</div>
                                        </div>
                                    )
                                })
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
