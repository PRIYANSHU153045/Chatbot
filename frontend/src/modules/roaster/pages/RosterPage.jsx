import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Roster.css';

const API = import.meta.env.VITE_API_URL || '';

/* ── Calendar helpers ────────────────────────────────────── */
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_ABBR    = ['Su','Mo','Tu','We','Th','Fr','Sa'];

const toDateStr = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

const buildGrid = (y, m) => {
    const first = new Date(y, m, 1).getDay();
    const total = new Date(y, m + 1, 0).getDate();
    const grid  = Array(first).fill(null);
    for (let d = 1; d <= total; d++) grid.push(d);
    return grid;
};

/* ── Glassmorphism Calendar Picker ───────────────────────── */
function CalendarPicker({ value, onChange, label, rangeStart, rangeEnd }) {
    const [open,  setOpen]  = useState(false);
    const [viewY, setViewY] = useState(() => value ? new Date(value + 'T00:00:00').getFullYear() : new Date().getFullYear());
    const [viewM, setViewM] = useState(() => value ? new Date(value + 'T00:00:00').getMonth()    : new Date().getMonth());
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const grid  = buildGrid(viewY, viewM);
    const today = new Date().toISOString().split('T')[0];

    const prevM = () => { if (viewM === 0)  { setViewM(11); setViewY(y => y - 1); } else setViewM(m => m - 1); };
    const nextM = () => { if (viewM === 11) { setViewM(0);  setViewY(y => y + 1); } else setViewM(m => m + 1); };

    const pick = (day) => {
        if (!day) return;
        onChange(toDateStr(viewY, viewM, day));
        setOpen(false);
    };

    const display = value
        ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })
        : 'Select date';

    return (
        <div className="rs-cal-wrap" ref={ref}>
            <span className="rs-cal-field-label">{label}</span>
            <button
                type="button"
                className={`rs-cal-trigger ${open ? 'rs-cal-trigger--open' : ''}`}
                onClick={() => setOpen(o => !o)}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                    <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
                    <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <span className="rs-cal-trigger-value">{display}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12" className="rs-cal-chevron">
                    <polyline points="6 9 12 15 18 9"/>
                </svg>
            </button>

            {open && (
                <div className="rs-cal-popup">
                    {/* Month nav */}
                    <div className="rs-cal-nav-row">
                        <button type="button" className="rs-cal-nav-btn" onClick={prevM}>‹</button>
                        <span className="rs-cal-month-label">{MONTH_NAMES[viewM]} {viewY}</span>
                        <button type="button" className="rs-cal-nav-btn" onClick={nextM}>›</button>
                    </div>

                    {/* Day-of-week headers */}
                    <div className="rs-cal-dnames">
                        {DAY_ABBR.map(d => <span key={d} className="rs-cal-dname">{d}</span>)}
                    </div>

                    {/* Day grid */}
                    <div className="rs-cal-grid">
                        {grid.map((day, idx) => {
                            const ds = day ? toDateStr(viewY, viewM, day) : null;
                            const isSel    = ds === value;
                            const isToday  = ds === today && !isSel;
                            const inRange  = ds && rangeStart && rangeEnd && ds > rangeStart && ds < rangeEnd;
                            const isRangeS = ds && ds === rangeStart && rangeEnd && rangeStart !== rangeEnd;
                            const isRangeE = ds && ds === rangeEnd   && rangeStart && rangeStart !== rangeEnd;
                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    disabled={!day}
                                    className={[
                                        'rs-cal-day',
                                        !day     ? 'rs-cal-day--blank'       : '',
                                        isSel    ? 'rs-cal-day--selected'    : '',
                                        isToday  ? 'rs-cal-day--today'       : '',
                                        inRange  ? 'rs-cal-day--in-range'    : '',
                                        isRangeS ? 'rs-cal-day--range-start' : '',
                                        isRangeE ? 'rs-cal-day--range-end'   : '',
                                    ].filter(Boolean).join(' ')}
                                    onClick={() => pick(day)}
                                >
                                    {day || ''}
                                </button>
                            );
                        })}
                    </div>

                    {/* Footer */}
                    <div className="rs-cal-footer">
                        <button type="button" className="rs-cal-today-btn" onClick={() => {
                            const t = new Date();
                            setViewY(t.getFullYear()); setViewM(t.getMonth());
                            onChange(today); setOpen(false);
                        }}>
                            Today
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

const SHIFTS = ['Day (9:15AM-6:15PM)', 'Night (10PM-7AM)', 'Rotational'];
const SHIFT_OPTIONS = ['Day Shift', 'Night Shift', 'Available on call', 'Weekend Support', 'Escalation Support', 'Leave', 'Sick Leave', 'Off'];

const INITIAL_SCHEDULE = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
    .map(day => ({ day, shift: 'Off' }));

const TEAM_COLORS = [
    ['#3b82f6','rgba(59,130,246,0.15)'],['#f05a28','rgba(240,90,40,0.15)'],
    ['#a855f7','rgba(168,85,247,0.15)'],['#22c55e','rgba(34,197,94,0.15)'],
    ['#f59e0b','rgba(245,158,11,0.15)'],['#06b6d4','rgba(6,182,212,0.15)'],
    ['#ec4899','rgba(236,72,153,0.15)'],['#10b981','rgba(16,185,129,0.15)'],
    ['#8b5cf6','rgba(139,92,246,0.15)'],
];

const getTeamColor = (team, teams) => {
    const idx = teams.findIndex(t => (typeof t === 'string' ? t : t.name) === team);
    return TEAM_COLORS[Math.max(0, idx) % TEAM_COLORS.length];
};
const getInitials = name => name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();

const getShiftColor = (shift) => {
    if (!shift) return '#6b7280';
    if (shift.includes('Day'))   return '#22c55e';
    if (shift.includes('Night')) return '#a78bfa';
    if (shift === 'Leave' || shift === 'Sick Leave') return '#ef4444';
    if (['Available on call','On Call','Backup','Emergency Support','Weekend Support','Escalation Support'].includes(shift)) return '#f59e0b';
    return '#6b7280';
};
const getShiftIcon = (shift) => {
    if (!shift) return '—';
    if (shift.includes('Day'))   return '☀';
    if (shift.includes('Night')) return '🌙';
    if (shift === 'Leave' || shift === 'Sick Leave') return '🛏';
    if (['Available on call','On Call','Backup','Emergency Support','Weekend Support','Escalation Support'].includes(shift)) return '📞';
    return '—';
};

const StatusBadge = ({ member, todayName }) => {
    const entry = Array.isArray(member.schedule) ? member.schedule.find(s => s.day === todayName) : null;
    const shift = entry?.shift;
    if (!shift) return <span className="rs-status-badge rs-status-badge--none">No Schedule</span>;
    if (shift.includes('Day'))   return <span className="rs-status-badge rs-status-badge--day">☀ Day</span>;
    if (shift.includes('Night')) return <span className="rs-status-badge rs-status-badge--night">🌙 Night</span>;
    if (shift === 'Leave' || shift === 'Sick Leave') return <span className="rs-status-badge rs-status-badge--leave">🛏 Leave</span>;
    if (['Available on call','On Call','Backup','Emergency Support','Weekend Support','Escalation Support'].includes(shift))
        return <span className="rs-status-badge rs-status-badge--support">📞 Support</span>;
    if (shift === 'Off') return <span className="rs-status-badge rs-status-badge--off">— Off</span>;
    return <span className="rs-status-badge rs-status-badge--none">{shift}</span>;
};

export default function RosterPage() {
    const { token } = useAuth();
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    // Core data
    const [roster, setRoster]   = useState([]);
    const [teams,  setTeams]    = useState([]);   // [{id, name, member_count, is_default}]
    const [loading, setLoading] = useState(true);

    // UI state
    const [toast,        setToast]        = useState(null);
    const [search,       setSearch]       = useState('');
    const [teamFilter,   setTeamFilter]   = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // Modals
    const [showAddMember,   setShowAddMember]   = useState(false);
    const [showManageTeams, setShowManageTeams] = useState(false);
    const [teamDetailId,    setTeamDetailId]    = useState(null);  // viewing a team's detail
    const [teamDetail,      setTeamDetail]      = useState(null);  // {id, name, members[]}
    const [teamDetailLoad,  setTeamDetailLoad]  = useState(false);
    const [editingTeam,     setEditingTeam]     = useState(null);  // {id, name}
    const [editId,          setEditId]          = useState(null);
    const [viewingSchedule, setViewingSchedule] = useState(null);
    const [scheduleEdits,   setScheduleEdits]   = useState([]);
    const [viewEditIdx,     setViewEditIdx]     = useState(null);
    const [schedDirty,      setSchedDirty]      = useState(false);
    const [schedSaving,     setSchedSaving]     = useState(false);
    const [deleteTarget,    setDeleteTarget]    = useState(null);  // {type:'member'|'team', ...}
    const [showAI,          setShowAI]          = useState(false);

    // Forms
    const [form,        setForm]        = useState({ name: '', team: '', shift: 'Day (9:15AM-6:15PM)', schedule: [...INITIAL_SCHEDULE] });
    const [newTeamName, setNewTeamName] = useState('');
    const [newTeamDesc, setNewTeamDesc] = useState('');

    // AD (Active Directory) integration — disabled by default
    const [adEnabled,      setAdEnabled]      = useState(false);
    const [adResults,      setAdResults]      = useState([]);
    const [adLoading,      setAdLoading]      = useState(false);
    const [showAdDropdown, setShowAdDropdown] = useState(false);
    const adTimerRef = useRef(null);

    // AI
    const [aiTeam,             setAiTeam]             = useState('');
    const [generationType,     setGenerationType]     = useState('Weekly');
    const [selectedMonth,      setSelectedMonth]      = useState(new Date().getMonth());
    const [selectedYear,       setSelectedYear]       = useState(new Date().getFullYear());
    const [pickerYear,         setPickerYear]         = useState(new Date().getFullYear());
    const [aiLoading,          setAiLoading]          = useState(false);
    const [aiGeneratedResults, setAiGeneratedResults] = useState({});
    const [activeEditCell,     setActiveEditCell]     = useState(null);
    const [ctxMenuPos,         setCtxMenuPos]         = useState({ x: 0, y: 0 });
    const [schedPickerPos,     setSchedPickerPos]     = useState(null);
    const [weekStart,          setWeekStart]          = useState(() => {
        const d = new Date(), day = d.getDay();
        const mon = new Date(d); mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
        return mon.toISOString().split('T')[0];
    });
    const [weekEnd,            setWeekEnd]            = useState(() => {
        const d = new Date(), day = d.getDay();
        const sun = new Date(d); sun.setDate(d.getDate() + (day === 0 ? 0 : 7 - day));
        return sun.toISOString().split('T')[0];
    });
    const ctxMenuRef    = useRef(null);
    const schedPickerRef = useRef(null);

    const todayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
    const teamNames = teams.map(t => t.name);

    // AD is disabled by default — set AD_ENABLED=true in .env to enable
    // See SETUP.md Section 9 for full AD integration setup
    // useEffect(() => {
    //     fetch(`${API}/api/auth/config`, { headers })
    //         .then(r => r.json())
    //         .then(d => setAdEnabled(d.adEnabled || false))
    //         .catch(() => setAdEnabled(false));
    // }, []);

    // Debounced AD user search
    const searchAD = (query) => {
        clearTimeout(adTimerRef.current);
        if (!adEnabled || !query || query.length < 2) { setAdResults([]); setShowAdDropdown(false); return; }
        setAdLoading(true);
        adTimerRef.current = setTimeout(async () => {
            try {
                const res  = await fetch(`${API}/api/roster/ad-search?q=${encodeURIComponent(query)}`, { headers });
                const data = await res.json();
                setAdResults(data.users || []);
                setShowAdDropdown((data.users || []).length > 0);
            } catch { setAdResults([]); }
            finally  { setAdLoading(false); }
        }, 350);
    };

    const selectAdUser = (user) => {
        setForm(f => ({ ...f, name: user.displayName || user.username }));
        setAdResults([]); setShowAdDropdown(false);
    };

    // ── Toast ─────────────────────────────────────────────────
    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    // ── Fetch data ────────────────────────────────────────────
    const fetchRoster = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/roster`, { headers });
            const data = await res.json();
            setRoster(data.roster || []);
        } catch { showToast('Failed to load roster', 'error'); }
        finally { setLoading(false); }
    }, [token]);

    const fetchTeams = useCallback(async () => {
        try {
            const res = await fetch(`${API}/api/teams`, { headers });
            const data = await res.json();
            setTeams(data.teams || []);
        } catch { showToast('Failed to load teams', 'error'); }
    }, [token]);

    useEffect(() => { fetchRoster(); fetchTeams(); }, []);

    // Close AI context menu on outside click
    useEffect(() => {
        const handler = (e) => {
            if (ctxMenuRef.current && !ctxMenuRef.current.contains(e.target)) setActiveEditCell(null);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Close schedule shift picker on outside click
    useEffect(() => {
        if (viewEditIdx === null) return;
        const handler = (e) => {
            if (schedPickerRef.current && !schedPickerRef.current.contains(e.target)) {
                setViewEditIdx(null);
                setSchedPickerPos(null);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [viewEditIdx]);

    // ── Team detail loader ────────────────────────────────────
    const openTeamDetail = async (teamId) => {
        setTeamDetailId(teamId);
        setTeamDetailLoad(true);
        setTeamDetail(null);
        try {
            const res  = await fetch(`${API}/api/teams/${teamId}`, { headers });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
            if (!data.team) throw new Error('No team data returned');
            setTeamDetail(data.team);
        } catch (err) {
            showToast(err.message || 'Failed to load team details', 'error');
            // Close the detail view so the spinner doesn't stay forever
            setTeamDetailId(null);
            setTeamDetail(null);
        } finally {
            setTeamDetailLoad(false);
        }
    };

    // ── Member CRUD ───────────────────────────────────────────
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.team) return;
        try {
            const url    = editId ? `${API}/api/roster/${editId}` : `${API}/api/roster`;
            const method = editId ? 'PUT' : 'POST';
            await fetch(url, { method, headers, body: JSON.stringify(form) });
            showToast(editId ? 'Member updated' : 'Member added');
            const openTeamId = teamDetailId; // capture before resetForm clears it
            resetForm();
            fetchRoster();
            fetchTeams();
            // If we were inside a team detail view, refresh it so the new member appears
            if (openTeamId) openTeamDetail(openTeamId);
        } catch { showToast('Failed to save member', 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            if (deleteTarget.type === 'member') {
                await fetch(`${API}/api/roster/${deleteTarget.id}`, { method: 'DELETE', headers });
                showToast(`${deleteTarget.name} removed`);
                fetchRoster();
                fetchTeams();
                // refresh team detail if open
                if (teamDetailId) openTeamDetail(teamDetailId);
            } else if (deleteTarget.type === 'team') {
                const res = await fetch(`${API}/api/teams/${deleteTarget.id}`, { method: 'DELETE', headers });
                const data = await res.json();
                if (!res.ok) { showToast(data.error, 'error'); setDeleteTarget(null); return; }
                showToast(`Team "${deleteTarget.name}" deleted`);
                fetchTeams();
                if (teamDetailId === deleteTarget.id) { setTeamDetailId(null); setTeamDetail(null); }
            }
        } catch { showToast('Delete failed', 'error'); }
        finally { setDeleteTarget(null); }
    };

    // ── Open schedule view (initialises editable copy) ───────
    const openScheduleView = (member) => {
        setViewingSchedule(member);
        setScheduleEdits(Array.isArray(member.schedule) ? [...member.schedule] : []);
        setViewEditIdx(null);
        setSchedDirty(false);
    };

    // ── Save edited schedule back to DB ───────────────────────
    const saveSchedule = async () => {
        if (!viewingSchedule) return;
        setSchedSaving(true);
        try {
            const res = await fetch(`${API}/api/roster/${viewingSchedule.id}`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({ schedule: scheduleEdits }),
            });
            if (!res.ok) throw new Error('Save failed');
            showToast('Schedule saved');
            setSchedDirty(false);
            setViewEditIdx(null);
            // Update the in-memory record so the table reflects the new schedule
            setRoster(prev => prev.map(m => m.id === viewingSchedule.id
                ? { ...m, schedule: scheduleEdits }
                : m
            ));
            setViewingSchedule(prev => ({ ...prev, schedule: scheduleEdits }));
        } catch { showToast('Failed to save schedule', 'error'); }
        finally { setSchedSaving(false); }
    };

    const startEdit = (member) => {
        setEditId(member.id);
        setForm({
            name: member.name, team: member.team, shift: member.shift,
            schedule: (Array.isArray(member.schedule) && member.schedule.length === 7)
                ? member.schedule : [...INITIAL_SCHEDULE]
        });
        setShowAddMember(true);
    };

    const resetForm = () => {
        setForm({ name: '', team: '', shift: 'Day (9:15AM-6:15PM)', schedule: [...INITIAL_SCHEDULE] });
        setEditId(null);
        setShowAddMember(false);
    };

    // ── Team CRUD ─────────────────────────────────────────────
    const addTeam = async () => {
        const name = newTeamName.trim();
        if (!name) return;
        try {
            const res  = await fetch(`${API}/api/teams`, { method: 'POST', headers, body: JSON.stringify({ name, description: newTeamDesc }) });
            const data = await res.json();
            if (!res.ok) { showToast(data.error, 'error'); return; }
            showToast(`Team "${name}" created`);
            setNewTeamName(''); setNewTeamDesc('');
            fetchTeams();
        } catch { showToast('Failed to create team', 'error'); }
    };

    const saveEditTeam = async () => {
        if (!editingTeam) return;
        try {
            const res  = await fetch(`${API}/api/teams/${editingTeam.id}`, {
                method: 'PUT', headers, body: JSON.stringify({ name: editingTeam.name })
            });
            const data = await res.json();
            if (!res.ok) { showToast(data.error, 'error'); return; }
            showToast('Team renamed');
            setEditingTeam(null);
            fetchTeams();
            if (teamDetail) openTeamDetail(editingTeam.id);
        } catch { showToast('Failed to rename team', 'error'); }
    };

    // ── AI ─────────────────────────────────────────────────────
    const generateTeamRoster = async () => {
        const targetTeam  = aiTeam || teamNames[0];
        const teamMembers = roster.filter(m => m.team === targetTeam).map(m => ({ name: m.name }));
        if (!teamMembers.length) { showToast(`No members in ${targetTeam}`, 'error'); return; }
        setAiLoading(true);
        try {
            const res  = await fetch(`${API}/api/roster/generate-team`, {
                method: 'POST', headers,
                body: JSON.stringify({ team: targetTeam, members: teamMembers, generationType, targetMonth: selectedMonth, targetYear: selectedYear })
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            setAiGeneratedResults(prev => ({ ...prev, [targetTeam]: data.schedules }));
        } catch (err) { showToast('AI generation failed: ' + err.message, 'error'); }
        finally { setAiLoading(false); }
    };

    const handleShiftSelect = (shiftValue) => {
        if (!activeEditCell) return;
        const { team, name, dayIndex } = activeEditCell;
        setAiGeneratedResults(prev => {
            const next = { ...prev };
            const mem  = [...next[team][name]];
            mem[dayIndex] = { ...mem[dayIndex], shift: shiftValue };
            next[team] = { ...next[team], [name]: mem };
            return next;
        });
        setActiveEditCell(null);
    };

    const applyToRoster = async (teamName, schedulesMap) => {
        setAiLoading(true);
        try {
            const results = Object.entries(schedulesMap).map(([name, schedule]) => ({ name, team: teamName, schedule }));
            const res  = await fetch(`${API}/api/roster/apply-bulk`, { method: 'POST', headers, body: JSON.stringify({ results }) });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            showToast(`Schedules applied for ${teamName}`);
            fetchRoster();
            setAiGeneratedResults(prev => { const n = { ...prev }; delete n[teamName]; return n; });
        } catch (err) { showToast('Failed to apply: ' + err.message, 'error'); }
        finally { setAiLoading(false); }
    };

    // ── Filtering ─────────────────────────────────────────────
    const filtered = roster.filter(m => {
        if (search && !m.name.toLowerCase().includes(search.toLowerCase()) && !m.team.toLowerCase().includes(search.toLowerCase())) return false;
        if (teamFilter !== 'All' && m.team !== teamFilter) return false;
        if (statusFilter !== 'All') {
            const entry = Array.isArray(m.schedule) ? m.schedule.find(s => s.day === todayName) : null;
            const shift = entry?.shift;
            if (statusFilter === 'Day'   && !shift?.includes('Day'))   return false;
            if (statusFilter === 'Night' && !shift?.includes('Night'))  return false;
            if (statusFilter === 'Off'   && shift !== 'Off')            return false;
        }
        return true;
    });

    // ── Stats ─────────────────────────────────────────────────
    const onDay   = roster.filter(m => { const e = m.schedule?.find(s=>s.day===todayName); return e?.shift?.includes('Day'); }).length;
    const onNight = roster.filter(m => { const e = m.schedule?.find(s=>s.day===todayName); return e?.shift?.includes('Night'); }).length;

    const STATS = [
        { icon:'👥', label:'Total Members', value: roster.length, sub:'across all teams',  color:'#3b82f6', glow:'rgba(59,130,246,0.2)' },
        { icon:'🏢', label:'Teams',         value: teams.length,  sub:'departments',       color:'#f05a28', glow:'rgba(240,90,40,0.2)' },
        { icon:'☀',  label:'On Day Shift',  value: onDay,         sub:'today',             color:'#22c55e', glow:'rgba(34,197,94,0.2)' },
        { icon:'🌙', label:'On Night Shift', value: onNight,       sub:'tonight',           color:'#a78bfa', glow:'rgba(167,139,250,0.2)' },
    ];

    // ─────────────────────────────────────────────────────────
    return (
        <div className="roster-page">

            {/* Toast */}
            {toast && (
                <div className={`rs-toast rs-toast--${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : '✕'}</span> {toast.msg}
                </div>
            )}

            {/* Delete confirm */}
            {deleteTarget && (
                <div className="rs-backdrop" onClick={() => setDeleteTarget(null)}>
                    <div className="rs-modal rs-modal--sm" onClick={e => e.stopPropagation()}>
                        <button className="rs-modal-close" onClick={() => setDeleteTarget(null)}>✕</button>
                        <div style={{ fontSize: 36, textAlign: 'center', marginBottom: 12 }}>🗑️</div>
                        <h3 className="rs-modal-title" style={{ textAlign:'center' }}>
                            {deleteTarget.type === 'team' ? 'Delete Team?' : 'Remove Member?'}
                        </h3>
                        <p className="rs-modal-sub" style={{ textAlign:'center' }}>
                            <strong style={{ color:'var(--text)' }}>{deleteTarget.name}</strong>
                            {deleteTarget.type === 'team'
                                ? ' will be permanently deleted.'
                                : ' will be removed from the roster.'}
                        </p>
                        <div className="rs-form-actions" style={{ justifyContent:'center' }}>
                            <button className="rs-btn rs-btn--ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
                            <button className="rs-btn rs-btn--danger" onClick={confirmDelete}>
                                {deleteTarget.type === 'team' ? 'Delete Team' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Header ──────────────────────────────────────── */}
            <div className="rs-header">
                <div className="rs-header-left">
                    <div className="rs-header-eyebrow"><span className="rs-live-dot" />Shift Management · Live</div>
                    <h1 className="rs-title">Team <span className="rs-title-accent">Roster</span></h1>
                    <p className="rs-subtitle">Manage IT team shifts, schedules, and coverage across departments</p>
                </div>
                <div className="rs-header-actions">
                    <button className="rs-btn rs-btn--ghost" onClick={() => setShowManageTeams(true)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                        Manage Teams
                    </button>
                    <button className="rs-btn rs-btn--ghost" onClick={() => { setShowAI(!showAI); setAiGeneratedResults({}); }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                        Generate Roster
                    </button>
                    <button className="rs-btn rs-btn--primary" onClick={() => { setEditId(null); resetForm(); setShowAddMember(true); }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Add Member
                    </button>
                </div>
            </div>

            {/* ── Stats ────────────────────────────────────────── */}
            <div className="rs-stats">
                {STATS.map((s,i) => (
                    <div key={i} className="rs-stat-card" style={{ '--rs-color': s.color, '--rs-glow': s.glow }}>
                        <div className="rs-stat-top"><span className="rs-stat-icon">{s.icon}</span></div>
                        <div className="rs-stat-value">{s.value}</div>
                        <div className="rs-stat-label">{s.label}</div>
                        <div className="rs-stat-sub">{s.sub}</div>
                    </div>
                ))}
            </div>

            {/* ── AI Panel ─────────────────────────────────────── */}
            {showAI && (
                <div className="rs-ai-panel">
                    <div className="rs-ai-head">
                        <h3>⚡ AI Roster Generator</h3>
                        <button className="rs-btn rs-btn--ghost rs-btn--sm" onClick={() => { setShowAI(false); setAiGeneratedResults({}); }}>✕ Close</button>
                    </div>
                    {!Object.keys(aiGeneratedResults).length ? (
                        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                            <div className="rs-field">
                                <label className="rs-label">Select Team</label>
                                <select className="rs-select-field" value={aiTeam || teamNames[0] || ''} onChange={e => setAiTeam(e.target.value)}>
                                    {teamNames.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div className="rs-field">
                                <label className="rs-label">Schedule Type</label>
                                <div className="rs-type-toggle">
                                    {['Weekly','Monthly'].map(t => (
                                        <button
                                            key={t}
                                            type="button"
                                            className={`rs-type-btn ${generationType === t ? 'rs-type-btn--active' : ''}`}
                                            onClick={() => setGenerationType(t)}
                                        >
                                            {t === 'Weekly' ? '📅 Weekly' : '🗓 Monthly'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Weekly — custom glassmorphism calendar date range */}
                            {generationType === 'Weekly' && (
                                <div className="rs-field">
                                    <label className="rs-label">Select Week Range</label>
                                    <div className="rs-cal-range-row">
                                        <CalendarPicker
                                            label="FROM"
                                            value={weekStart}
                                            rangeStart={weekStart}
                                            rangeEnd={weekEnd}
                                            onChange={date => {
                                                setWeekStart(date);
                                                const d = new Date(date + 'T00:00:00');
                                                d.setDate(d.getDate() + 6);
                                                setWeekEnd(d.toISOString().split('T')[0]);
                                            }}
                                        />
                                        <div className="rs-cal-range-sep">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                                            {weekStart && weekEnd && (
                                                <span className="rs-cal-range-badge">
                                                    {Math.round((new Date(weekEnd) - new Date(weekStart)) / 86400000) + 1} days
                                                </span>
                                            )}
                                        </div>
                                        <CalendarPicker
                                            label="TO"
                                            value={weekEnd}
                                            rangeStart={weekStart}
                                            rangeEnd={weekEnd}
                                            onChange={date => { if (date >= weekStart) setWeekEnd(date); }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Monthly — custom month-grid picker */}
                            {generationType === 'Monthly' && (
                                <div className="rs-field">
                                    <label className="rs-label">Select Month</label>
                                    <div className="rs-month-picker">
                                        <div className="rs-month-picker-nav">
                                            <button type="button" className="rs-month-nav-btn" onClick={() => setPickerYear(y => y - 1)}>‹</button>
                                            <span className="rs-month-picker-year">{pickerYear}</span>
                                            <button type="button" className="rs-month-nav-btn" onClick={() => setPickerYear(y => y + 1)}>›</button>
                                        </div>
                                        <div className="rs-month-grid">
                                            {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, idx) => {
                                                const isActive = selectedMonth === idx && selectedYear === pickerYear;
                                                const isPast   = new Date(pickerYear, idx) < new Date(new Date().getFullYear(), new Date().getMonth());
                                                return (
                                                    <button
                                                        key={m}
                                                        type="button"
                                                        className={`rs-month-cell ${isActive ? 'rs-month-cell--active' : ''} ${isPast ? 'rs-month-cell--past' : ''}`}
                                                        onClick={() => { setSelectedMonth(idx); setSelectedYear(pickerYear); }}
                                                    >
                                                        {m}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="rs-month-picker-selected">
                                            Selected: <strong>{new Date(selectedYear, selectedMonth).toLocaleString('default',{month:'long',year:'numeric'})}</strong>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <button className="rs-btn rs-btn--primary" onClick={generateTeamRoster} disabled={aiLoading} style={{ alignSelf:'flex-start' }}>
                                {aiLoading ? <><span className="rs-spinner"/>Generating…</> : `⚡ Generate ${generationType} Roster`}
                            </button>
                        </div>
                    ) : (
                        Object.entries(aiGeneratedResults).map(([teamName, scheduleMap]) => (
                            <div key={teamName}>
                                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:8 }}>
                                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                                        <span className="rs-team-badge">{teamName}</span>
                                        <span style={{ fontSize:12, color:'var(--text-3)' }}>{Object.keys(scheduleMap).length} members · click a cell to edit shift</span>
                                    </div>
                                    <div style={{ display:'flex', gap:8 }}>
                                        <button className="rs-btn rs-btn--success rs-btn--sm" onClick={() => applyToRoster(teamName, scheduleMap)} disabled={aiLoading}>✅ Apply</button>
                                        <button className="rs-btn rs-btn--ghost rs-btn--sm" onClick={() => setAiGeneratedResults({})}>✕ Discard</button>
                                    </div>
                                </div>
                                <div className="rs-ai-table-wrap">
                                    <table className="rs-mini-table">
                                        <thead>
                                            <tr>
                                                <th>Member</th>
                                                {scheduleMap[Object.keys(scheduleMap)[0]].map((s,idx) => {
                                                    const parts = s.day.split('(');
                                                    return (
                                                        <th key={idx}>
                                                            <div>{parts[0].trim()}</div>
                                                            {parts[1] && <div style={{ fontWeight:400, color:'var(--text-3)', fontSize:9 }}>{`(${parts[1]}`}</div>}
                                                        </th>
                                                    );
                                                })}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {Object.entries(scheduleMap).map(([name, schedule]) => (
                                                <tr key={name}>
                                                    <td>{name}</td>
                                                    {schedule.map((s,i) => (
                                                        <td key={i} style={{ position:'relative' }}>
                                                            <button
                                                                className="rs-shift-cell-btn"
                                                                style={{ color: getShiftColor(s.shift) }}
                                                                onClick={(e) => {
                                                                    if (activeEditCell?.team===teamName&&activeEditCell?.name===name&&activeEditCell?.dayIndex===i) {
                                                                        setActiveEditCell(null);
                                                                    } else {
                                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                                        setCtxMenuPos({ x: rect.left + rect.width / 2, y: rect.bottom + 8 });
                                                                        setActiveEditCell({ team:teamName, name, dayIndex:i });
                                                                    }
                                                                }}
                                                            >
                                                                <span>{getShiftIcon(s.shift)}</span>
                                                                <span className="rs-shift-cell-label">{s.shift.replace(' Shift','')}</span>
                                                            </button>
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* ── Master Roster Table ───────────────────────────── */}
            <div className="rs-table-card">
                <div className="rs-table-head">
                    <div className="rs-table-head-left"><span className="rs-pulse-dot" /><h3>Master Roster</h3></div>
                    <span className="rs-results-badge">{filtered.length} / {roster.length} members</span>
                </div>
                <div className="rs-toolbar" style={{ padding:'14px 20px 0' }}>
                    <div className="rs-toolbar-left">
                        <div className="rs-search">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                            <input placeholder="Search name or team…" value={search} onChange={e => setSearch(e.target.value)} />
                            {search && <button style={{ background:'none', border:'none', color:'var(--text-3)', cursor:'pointer', fontSize:12 }} onClick={() => setSearch('')}>✕</button>}
                        </div>
                    </div>
                    <div className="rs-toolbar-right">
                        <select className="rs-select" value={teamFilter} onChange={e => setTeamFilter(e.target.value)}>
                            <option value="All">All Teams</option>
                            {teamNames.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <select className="rs-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                            <option value="All">Today: All</option>
                            <option value="Day">Today: Day ☀</option>
                            <option value="Night">Today: Night 🌙</option>
                            <option value="Off">Today: Off —</option>
                        </select>
                        <button className="rs-btn rs-btn--icon" onClick={() => { fetchRoster(); fetchTeams(); }} title="Refresh">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        </button>
                    </div>
                </div>

                <div className="rs-table-scroll" style={{ marginTop:14 }}>
                    <table className="rs-table">
                        <thead>
                            <tr>
                                <th style={{ paddingLeft:22 }}>Member</th>
                                <th>Team</th>
                                <th>Today's Status</th>
                                <th>Default Shift</th>
                                <th style={{ textAlign:'right', paddingRight:22 }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5"><div className="rs-empty"><span className="rs-spinner" style={{ width:28,height:28,borderTopColor:'var(--il-orange)',borderColor:'rgba(240,90,40,0.2)' }}/><span>Loading roster…</span></div></td></tr>
                            ) : filtered.length === 0 ? (
                                <tr><td colSpan="5"><div className="rs-empty"><div className="rs-empty-icon">👥</div><p>No members found</p><button className="rs-btn rs-btn--ghost rs-btn--sm" onClick={() => { setSearch(''); setTeamFilter('All'); setStatusFilter('All'); }}>Clear filters</button></div></td></tr>
                            ) : (
                                filtered.map(m => {
                                    const [tc,tbg] = getTeamColor(m.team, teams);
                                    const isDay = m.shift?.includes('Night') ? false : !m.shift?.includes('Rotational');
                                    const shiftCls = m.shift?.includes('Night') ? 'rs-shift-badge--night' : m.shift?.includes('Rotational') ? 'rs-shift-badge--rot' : 'rs-shift-badge--day';
                                    const shiftIcon = m.shift?.includes('Night') ? '🌙' : m.shift?.includes('Rotational') ? '🔄' : '☀';
                                    return (
                                        <tr key={m.id}>
                                            <td style={{ paddingLeft:22 }}>
                                                <div className="rs-member-cell">
                                                    <div className="rs-avatar" style={{ background:tbg, color:tc }}>{getInitials(m.name)}</div>
                                                    <div><span className="rs-member-name">{m.name}</span><span className="rs-member-id">ID #{m.id}</span></div>
                                                </div>
                                            </td>
                                            <td><span className="rs-team-badge" style={{ color:tc, borderColor:tbg, background:tbg }}>{m.team}</span></td>
                                            <td><StatusBadge member={m} todayName={todayName} /></td>
                                            <td><span className={`rs-shift-badge ${shiftCls}`}>{shiftIcon} {m.shift}</span></td>
                                            <td style={{ textAlign:'right', paddingRight:22 }}>
                                                <div className="rs-row-actions" style={{ justifyContent:'flex-end' }}>
                                                    <button className="rs-action-btn" title="View schedule" onClick={() => openScheduleView(m)}>
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                                                    </button>
                                                    <button className="rs-action-btn rs-action-btn--edit" title="Edit" onClick={() => startEdit(m)}>
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                                    </button>
                                                    <button className="rs-action-btn rs-action-btn--delete" title="Remove" onClick={() => setDeleteTarget({ type:'member', id:m.id, name:m.name })}>
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                {!loading && filtered.length > 0 && (
                    <div className="rs-table-footer">{filtered.length} members · {teams.length} teams · Today: {todayName}</div>
                )}
            </div>

            {/* ── Manage Teams Modal ───────────────────────────── */}
            {showManageTeams && !teamDetailId && (
                <div className="rs-backdrop" onClick={() => setShowManageTeams(false)}>
                    <div className="rs-modal rs-modal--md" onClick={e => e.stopPropagation()}>
                        <button className="rs-modal-close" onClick={() => setShowManageTeams(false)}>✕</button>
                        <h2 className="rs-modal-title">Manage Teams</h2>
                        <p className="rs-modal-sub">Click a team to view members. Custom teams can be renamed or deleted.</p>

                        <div className="rs-team-list">
                            {teams.map(t => {
                                const [tc, tbg] = getTeamColor(t.name, teams);
                                return (
                                    <div key={t.id} className={`rs-team-item ${!t.is_default ? 'rs-team-item--custom' : ''}`}>
                                        {editingTeam?.id === t.id ? (
                                            <div style={{ display:'flex', alignItems:'center', gap:8, flex:1 }}>
                                                <input
                                                    className="rs-input"
                                                    style={{ height:34, flex:1 }}
                                                    value={editingTeam.name}
                                                    onChange={e => setEditingTeam({...editingTeam, name:e.target.value})}
                                                    onKeyDown={e => { if(e.key==='Enter') saveEditTeam(); if(e.key==='Escape') setEditingTeam(null); }}
                                                    autoFocus
                                                />
                                                <button className="rs-btn rs-btn--primary rs-btn--sm" onClick={saveEditTeam}>Save</button>
                                                <button className="rs-btn rs-btn--ghost rs-btn--sm" onClick={() => setEditingTeam(null)}>✕</button>
                                            </div>
                                        ) : (
                                            <>
                                                <button
                                                    style={{ display:'flex', alignItems:'center', gap:10, background:'none', border:'none', cursor:'pointer', flex:1, textAlign:'left', padding:0 }}
                                                    onClick={() => { openTeamDetail(t.id); }}
                                                >
                                                    <span style={{ width:32, height:32, borderRadius:8, background:tbg, color:tc, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:800, flexShrink:0 }}>
                                                        {t.name.slice(0,2).toUpperCase()}
                                                    </span>
                                                    <div>
                                                        <div style={{ fontSize:13, fontWeight:700, color:'var(--text)' }}>{t.name}</div>
                                                        <div style={{ fontSize:11, color:'var(--text-3)' }}>{t.member_count} member{t.member_count !== 1 ? 's':''}</div>
                                                    </div>
                                                    {!t.is_default && <span className="rs-custom-tag" style={{ marginLeft:6 }}>Custom</span>}
                                                </button>
                                                <div style={{ display:'flex', gap:6 }}>
                                                    <button className="rs-action-btn rs-action-btn--edit" title="Rename" onClick={() => setEditingTeam({ id:t.id, name:t.name })}>
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                                    </button>
                                                    {!t.is_default && (
                                                        <button className="rs-action-btn rs-action-btn--delete" title="Delete" onClick={() => setDeleteTarget({ type:'team', id:t.id, name:t.name })}>
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div style={{ borderTop:'1px solid var(--card-border)', paddingTop:16, marginTop:8 }}>
                            <label className="rs-label" style={{ display:'block', marginBottom:8 }}>Add New Team</label>
                            <div className="rs-add-team-row">
                                <input className="rs-input" placeholder="Team name e.g. Security Ops" value={newTeamName} onChange={e => setNewTeamName(e.target.value)} onKeyDown={e => e.key==='Enter' && addTeam()} />
                                <button className="rs-btn rs-btn--primary" onClick={addTeam} disabled={!newTeamName.trim()}>Add Team</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Team Detail Modal ─────────────────────────────── */}
            {showManageTeams && teamDetailId && (
                <div className="rs-backdrop" onClick={() => { setTeamDetailId(null); setTeamDetail(null); }}>
                    <div className="rs-modal rs-modal--lg" onClick={e => e.stopPropagation()}>
                        <button className="rs-modal-close" onClick={() => { setTeamDetailId(null); setTeamDetail(null); }}>✕</button>
                        <button
                            className="rs-btn rs-btn--ghost rs-btn--sm"
                            style={{ marginBottom:16, display:'flex', alignItems:'center', gap:6 }}
                            onClick={() => { setTeamDetailId(null); setTeamDetail(null); }}
                        >
                            ← Back to Teams
                        </button>

                        {teamDetailLoad ? (
                            <div className="rs-empty">
                                <span className="rs-spinner" style={{ width:32,height:32,borderTopColor:'var(--il-orange)',borderColor:'rgba(240,90,40,0.15)' }}/>
                                <span style={{ marginTop:8 }}>Loading team…</span>
                            </div>
                        ) : !teamDetail ? (
                            <div className="rs-empty">
                                <div className="rs-empty-icon">⚠️</div>
                                <p>Could not load team data</p>
                                <button className="rs-btn rs-btn--primary rs-btn--sm" onClick={() => openTeamDetail(teamDetailId)}>
                                    Retry
                                </button>
                            </div>
                        ) : (
                            <>
                                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20, flexWrap:'wrap', gap:10 }}>
                                    <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                                        {(() => { const [tc,tbg]=getTeamColor(teamDetail.name,teams); return (
                                            <div style={{ width:48,height:48,borderRadius:12,background:tbg,color:tc,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,fontWeight:800 }}>
                                                {teamDetail.name.slice(0,2).toUpperCase()}
                                            </div>
                                        ); })()}
                                        <div>
                                            <h2 className="rs-modal-title" style={{ marginBottom:2 }}>{teamDetail.name}</h2>
                                            <p style={{ margin:0, fontSize:12, color:'var(--text-3)' }}>{teamDetail.members?.length || 0} members</p>
                                        </div>
                                    </div>
                                    <button
                                        className="rs-btn rs-btn--primary rs-btn--sm"
                                        onClick={() => {
                                            setForm(f => ({ ...f, team: teamDetail.name }));
                                            setEditId(null);
                                            setShowAddMember(true);
                                        }}
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                                        Add Member to Team
                                    </button>
                                </div>

                                {teamDetail.members?.length === 0 ? (
                                    <div className="rs-empty" style={{ padding:'32px 0' }}>
                                        <div className="rs-empty-icon">👤</div>
                                        <p>No members in this team yet</p>
                                    </div>
                                ) : (
                                    <div style={{ display:'flex', flexDirection:'column', gap:8, maxHeight:'50vh', overflowY:'auto' }}>
                                        {teamDetail.members.map(m => {
                                            const [tc,tbg] = getTeamColor(m.team, teams);
                                            const sfCls = m.shift?.includes('Night') ? 'rs-shift-badge--night' : m.shift?.includes('Rotational') ? 'rs-shift-badge--rot' : 'rs-shift-badge--day';
                                            const sfIcon = m.shift?.includes('Night') ? '🌙' : m.shift?.includes('Rotational') ? '🔄' : '☀';
                                            return (
                                                <div key={m.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px', background:'var(--input-bg)', border:'1px solid var(--card-border)', borderRadius:10 }}>
                                                    <div className="rs-member-cell">
                                                        <div className="rs-avatar" style={{ background:tbg, color:tc, width:36, height:36, fontSize:12 }}>{getInitials(m.name)}</div>
                                                        <div>
                                                            <span className="rs-member-name">{m.name}</span>
                                                            <span className="rs-member-id">ID #{m.id} · <span className={`rs-shift-badge ${sfCls}`} style={{ padding:'1px 6px', fontSize:10 }}>{sfIcon} {m.shift}</span></span>
                                                        </div>
                                                    </div>
                                                    <div style={{ display:'flex', gap:6 }}>
                                                        <button className="rs-action-btn rs-action-btn--edit" title="Edit" onClick={() => startEdit(m)}>
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                                        </button>
                                                        <button className="rs-action-btn rs-action-btn--delete" title="Remove" onClick={() => setDeleteTarget({ type:'member', id:m.id, name:m.name })}>
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ── Add / Edit Member Modal — must render LAST so it sits above Team Detail ── */}
            {showAddMember && (
                <div className="rs-backdrop" style={{ zIndex: 1100 }} onClick={resetForm}>
                    <div className="rs-modal rs-modal--md" onClick={e => e.stopPropagation()}>
                        <button className="rs-modal-close" onClick={resetForm}>✕</button>
                        <h2 className="rs-modal-title">{editId ? 'Edit Member' : 'Add New Member'}</h2>
                        <p className="rs-modal-sub">{editId ? 'Update member details' : 'Fill in details to add a team member'}</p>
                        <form onSubmit={handleSubmit}>
                            <div className="rs-form-grid">
                                <div className="rs-field rs-field--full" style={{ position: 'relative' }}>
                                    <label className="rs-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        Full Name
                                        {adEnabled
                                            ? <span style={{ fontSize: 9, fontWeight: 800, background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 10, padding: '1px 7px', letterSpacing: '0.05em' }}>AD CONNECTED</span>
                                            : <span style={{ fontSize: 9, fontWeight: 800, background: 'rgba(107,114,128,0.12)', color: '#6b7280', border: '1px solid rgba(107,114,128,0.2)', borderRadius: 10, padding: '1px 7px', letterSpacing: '0.05em' }}>MANUAL</span>
                                        }
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            className="rs-input"
                                            value={form.name}
                                            onChange={e => { setForm({...form, name: e.target.value}); searchAD(e.target.value); }}
                                            onBlur={() => setTimeout(() => setShowAdDropdown(false), 200)}
                                            onFocus={() => adResults.length > 0 && setShowAdDropdown(true)}
                                            placeholder={adEnabled ? 'Type to search Active Directory…' : 'Enter full name'}
                                            required
                                            autoFocus
                                        />
                                        {adLoading && (
                                            <span style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', width:14, height:14, border:'2px solid rgba(255,255,255,0.2)', borderTopColor:'var(--il-orange)', borderRadius:'50%', animation:'spin 0.7s linear infinite', display:'inline-block' }} />
                                        )}
                                    </div>
                                    {/* AD user dropdown */}
                                    {showAdDropdown && adResults.length > 0 && (
                                        <div style={{ position:'absolute', top:'100%', left:0, right:0, zIndex:2000, background:'var(--bg-2)', border:'1px solid var(--card-border)', borderRadius:12, boxShadow:'0 12px 40px rgba(0,0,0,0.4)', overflow:'hidden', marginTop:4 }}>
                                            <div style={{ padding:'6px 12px', fontSize:10, fontWeight:800, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:'0.07em', borderBottom:'1px solid var(--card-border)', background:'rgba(255,255,255,0.02)' }}>
                                                Active Directory Users
                                            </div>
                                            {adResults.map((u, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    style={{ width:'100%', display:'flex', alignItems:'center', gap:10, padding:'10px 14px', background:'none', border:'none', cursor:'pointer', textAlign:'left', borderBottom:'1px solid var(--card-border)', transition:'background 0.12s' }}
                                                    onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.04)'}
                                                    onMouseLeave={e => e.currentTarget.style.background='none'}
                                                    onMouseDown={() => selectAdUser(u)}
                                                >
                                                    <div style={{ width:32, height:32, borderRadius:8, background:'rgba(240,90,40,0.15)', color:'var(--il-orange)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:800, flexShrink:0 }}>
                                                        {(u.displayName||u.username||'?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2)}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize:13, fontWeight:700, color:'var(--text)' }}>{u.displayName || u.username}</div>
                                                        <div style={{ fontSize:11, color:'var(--text-3)' }}>{[u.email, u.department, u.title].filter(Boolean).join(' · ')}</div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {adEnabled && !adLoading && form.name.length > 0 && adResults.length === 0 && (
                                        <span style={{ fontSize:11, color:'var(--text-3)', marginTop:4, display:'block' }}>
                                            No AD users found — you can still enter the name manually.
                                        </span>
                                    )}
                                </div>
                                <div className="rs-field">
                                    <label className="rs-label">Assign Team</label>
                                    <select className="rs-select-field" value={form.team} onChange={e => setForm({...form, team:e.target.value})} required>
                                        <option value="">Select a team…</option>
                                        {teamNames.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="rs-field">
                                    <label className="rs-label">Default Shift</label>
                                    <select className="rs-select-field" value={form.shift} onChange={e => setForm({...form, shift:e.target.value})}>
                                        {SHIFTS.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="rs-form-actions">
                                <button type="button" className="rs-btn rs-btn--ghost" onClick={resetForm}>Cancel</button>
                                <button type="submit" className="rs-btn rs-btn--primary">{editId ? '💾 Update' : '➕ Add to Roster'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Shift context menu — fixed to viewport, never clips ── */}
            {activeEditCell && (
                <div
                    ref={ctxMenuRef}
                    className="rs-shift-ctx-menu"
                    style={{
                        position: 'fixed',
                        top:  Math.min(ctxMenuPos.y, window.innerHeight - 360),
                        left: Math.min(Math.max(ctxMenuPos.x - 90, 8), window.innerWidth - 196),
                        zIndex: 9999,
                    }}
                >
                    <div className="rs-shift-ctx-header">
                        <span className="rs-shift-ctx-heading">Set Shift</span>
                        <button className="rs-shift-ctx-close" onClick={() => setActiveEditCell(null)}>✕</button>
                    </div>
                    <div className="rs-shift-ctx-body">
                        {[
                            { label: 'Day Shift',          icon: '☀',  group: 'work' },
                            { label: 'Night Shift',        icon: '🌙', group: 'work' },
                            { label: 'Available on call',  icon: '📞', group: 'support' },
                            { label: 'Weekend Support',    icon: '📞', group: 'support' },
                            { label: 'Escalation Support', icon: '📞', group: 'support' },
                            { label: 'Leave',              icon: '🛏', group: 'leave' },
                            { label: 'Sick Leave',         icon: '🛏', group: 'leave' },
                            { label: 'Off',                icon: '—',  group: 'off' },
                        ].map((opt, idx, arr) => {
                            const prevGroup = idx > 0 ? arr[idx - 1].group : opt.group;
                            const showDivider = idx > 0 && opt.group !== prevGroup;
                            return (
                                <div key={opt.label}>
                                    {showDivider && <div className="rs-shift-ctx-divider" />}
                                    <button
                                        className="rs-shift-ctx-item"
                                        style={{ color: getShiftColor(opt.label) }}
                                        onClick={e => { e.stopPropagation(); handleShiftSelect(opt.label); }}
                                    >
                                        <span className="rs-shift-ctx-icon-wrap" style={{ background: `${getShiftColor(opt.label)}18` }}>
                                            {opt.icon}
                                        </span>
                                        <span>{opt.label}</span>
                                        {activeEditCell && (() => {
                                            const { team, name, dayIndex } = activeEditCell;
                                            const cur = aiGeneratedResults[team]?.[name]?.[dayIndex]?.shift;
                                            return cur === opt.label ? <span className="rs-shift-ctx-check">✓</span> : null;
                                        })()}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ── Schedule View + Edit Modal ────────────────────── */}
            {viewingSchedule && (<>
                <div className="rs-backdrop" onClick={() => { setViewingSchedule(null); setViewEditIdx(null); setSchedPickerPos(null); }}>
                    <div className="rs-modal rs-modal--lg" onClick={e => e.stopPropagation()}>
                        <button className="rs-modal-close" onClick={() => { setViewingSchedule(null); setViewEditIdx(null); }}>✕</button>

                        {/* Header */}
                        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6, flexWrap:'wrap', gap:10 }}>
                            <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                                <div className="rs-avatar" style={{ width:44, height:44, fontSize:16, background:'rgba(240,90,40,0.15)', color:'var(--il-orange)' }}>
                                    {getInitials(viewingSchedule.name)}
                                </div>
                                <div>
                                    <h2 className="rs-modal-title" style={{ marginBottom:2 }}>{viewingSchedule.name}</h2>
                                    <p style={{ margin:0, fontSize:12, color:'var(--text-3)' }}>
                                        {viewingSchedule.team} · {scheduleEdits.length > 7 ? 'Monthly' : 'Weekly'} Schedule
                                        {schedDirty && <span style={{ marginLeft:8, color:'var(--il-orange)', fontWeight:700 }}>· Unsaved changes</span>}
                                    </p>
                                </div>
                            </div>
                            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                                <span style={{ fontSize:11, color:'var(--text-3)' }}>Click any day to change shift</span>
                                <span style={{ width:1, height:16, background:'var(--card-border)' }} />
                                {schedDirty && (
                                    <button className="rs-btn rs-btn--ghost rs-btn--sm" onClick={() => {
                                        setScheduleEdits([...viewingSchedule.schedule]);
                                        setSchedDirty(false);
                                        setViewEditIdx(null);
                                    }}>
                                        ↺ Reset
                                    </button>
                                )}
                                <button
                                    className="rs-btn rs-btn--primary rs-btn--sm"
                                    onClick={saveSchedule}
                                    disabled={!schedDirty || schedSaving}
                                >
                                    {schedSaving ? <><span className="rs-spinner" /> Saving…</> : '💾 Save Schedule'}
                                </button>
                            </div>
                        </div>

                        <div style={{ height:1, background:'var(--card-border)', margin:'14px 0' }} />

                        {scheduleEdits.length > 0 ? (
                            <div className="rs-schedule-grid" style={{ gridTemplateColumns: scheduleEdits.length > 7 ? 'repeat(7,1fr)' : 'repeat(7,1fr)' }}>
                                {scheduleEdits.map((s, i) => {
                                    const m1 = s.day.match(/([A-Za-z]+)\s+(\d+)\s+\((.*?)\)/);
                                    const m2 = s.day.match(/(\d+)\s*\((.*?)\)/);
                                    let primary = '', secondary = '';
                                    if (m1)       { primary = m1[2]; secondary = m1[3]; }          // "Day 3 (Wed)" → "3", "Wed"
                                    else if (m2)  { primary = m2[1]; secondary = m2[2]; }          // "3 (Wed)"     → "3", "Wed"
                                    else          { primary = s.day.slice(0,3).toUpperCase(); secondary = s.day; } // "Monday" → "MON"

                                    const isEditing = viewEditIdx === i;
                                    const changed   = viewingSchedule.schedule?.[i]?.shift !== s.shift;

                                    return (
                                        <div key={i}>
                                            <button
                                                className={`rs-day-card rs-day-card--btn ${isEditing ? 'rs-day-card--active' : ''}`}
                                                style={{ borderBottomColor: getShiftColor(s.shift), width:'100%', outline: changed ? `2px solid ${getShiftColor(s.shift)}` : 'none', position:'relative' }}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (isEditing) {
                                                        setViewEditIdx(null);
                                                        setSchedPickerPos(null);
                                                    } else {
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        setSchedPickerPos({
                                                            top:  Math.min(rect.bottom + 8, window.innerHeight - 330),
                                                            left: Math.min(Math.max(rect.left + rect.width / 2 - 100, 8), window.innerWidth - 212),
                                                        });
                                                        setViewEditIdx(i);
                                                    }
                                                }}
                                                title="Click to change shift"
                                            >
                                                <div>
                                                    <div className="rs-day-name">{primary}</div>
                                                    <div className="rs-day-sub">{secondary}</div>
                                                </div>
                                                <div className="rs-day-icon">{getShiftIcon(s.shift)}</div>
                                                <div className="rs-day-shift" style={{ color: getShiftColor(s.shift) }}>{s.shift}</div>
                                                {changed && <div style={{ position:'absolute', top:4, right:4, width:6, height:6, borderRadius:'50%', background:'var(--il-orange)' }} />}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="rs-empty">
                                <div className="rs-empty-icon">📭</div>
                                <p>No schedule generated yet for this member</p>
                                <p style={{ fontSize:11, color:'var(--text-3)' }}>Use the AI Roster Generator to create one</p>
                            </div>
                        )}

                        <div className="rs-form-actions">
                            <button className="rs-btn rs-btn--ghost" onClick={() => { setViewingSchedule(null); setViewEditIdx(null); setSchedPickerPos(null); }}>Close</button>
                            {schedDirty && (
                                <button className="rs-btn rs-btn--primary" onClick={saveSchedule} disabled={schedSaving}>
                                    {schedSaving ? <><span className="rs-spinner" /> Saving…</> : '💾 Save Schedule'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* ── Fixed-position shift picker (never clips inside modal) ── */}
                {viewEditIdx !== null && schedPickerPos && (
                    <div
                        ref={schedPickerRef}
                        className="rs-sched-picker"
                        style={{ position:'fixed', top: schedPickerPos.top, left: schedPickerPos.left, zIndex: 9999 }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="rs-shift-ctx-header">
                            <span className="rs-shift-ctx-heading">Set Shift</span>
                            <button className="rs-shift-ctx-close" onClick={() => { setViewEditIdx(null); setSchedPickerPos(null); }}>✕</button>
                        </div>
                        <div className="rs-shift-ctx-body">
                            {[
                                { label:'Day Shift',          icon:'☀',  color:'#22c55e', group:'work' },
                                { label:'Night Shift',        icon:'🌙', color:'#a78bfa', group:'work' },
                                { label:'Available on call',  icon:'📞', color:'#f59e0b', group:'support' },
                                { label:'Weekend Support',    icon:'📞', color:'#f59e0b', group:'support' },
                                { label:'Escalation Support', icon:'📞', color:'#f59e0b', group:'support' },
                                { label:'Leave',              icon:'🛏', color:'#ef4444', group:'leave' },
                                { label:'Sick Leave',         icon:'🛏', color:'#ef4444', group:'leave' },
                                { label:'Off',                icon:'—',  color:'#6b7280', group:'off'   },
                            ].map((opt, oi, arr) => {
                                const sep = oi > 0 && arr[oi - 1].group !== opt.group;
                                const cur = scheduleEdits[viewEditIdx]?.shift;
                                return (
                                    <div key={opt.label}>
                                        {sep && <div className="rs-shift-ctx-divider" />}
                                        <button
                                            className="rs-shift-ctx-item"
                                            style={{ color: opt.color }}
                                            onClick={() => {
                                                const next = [...scheduleEdits];
                                                next[viewEditIdx] = { ...next[viewEditIdx], shift: opt.label };
                                                setScheduleEdits(next);
                                                setSchedDirty(true);
                                                setViewEditIdx(null);
                                                setSchedPickerPos(null);
                                            }}
                                        >
                                            <span className="rs-shift-ctx-icon-wrap" style={{ background:`${opt.color}18` }}>{opt.icon}</span>
                                            <span>{opt.label}</span>
                                            {cur === opt.label && <span className="rs-shift-ctx-check">✓</span>}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </>)}
        </div>
    );
}
