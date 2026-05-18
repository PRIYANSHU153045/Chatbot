import { useLocation } from 'react-router-dom';
import { useAuth } from '../../modules/auth/contexts/AuthContext';
import { useState, useEffect } from 'react';

const PAGE_MAP = {
    '/chat':       { icon: '💬', label: 'AI Assistant',        sub: 'Chat with infra AI'              },
    '/knowledge':  { icon: '📚', label: 'Knowledge Base',      sub: 'SOPs & documentation'            },
    '/tickets':    { icon: '🎟', label: 'Ticketing',           sub: 'Spice / Jira integration'        },
    '/roster':     { icon: '👥', label: 'Roster',              sub: 'Team & schedule management'      },
    '/runbooks':   { icon: '📋', label: 'Runbooks',            sub: 'Incident response guides'        },
    '/rca':        { icon: '🔬', label: 'RCA Reports',         sub: 'Root cause analysis'             },
    '/automation': { icon: '⚡', label: 'Automation',          sub: 'AWS resource requests'           },
    '/dynatrace':  { icon: '🔍', label: 'Dynatrace AI',        sub: 'Observability chat · MCP'        },
    '/users':      { icon: '🛡️', label: 'User Access',         sub: 'Roles & permissions'             },
};

const ROLE_CFG = {
    admin:    { label: 'Admin',    color: '#f05a28', bg: 'rgba(240,90,40,0.15)'   },
    manager:  { label: 'Manager',  color: '#3b82f6', bg: 'rgba(59,130,246,0.15)'  },
    engineer: { label: 'Engineer', color: '#22c55e', bg: 'rgba(34,197,94,0.15)'   },
    viewer:   { label: 'Viewer',   color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
    user:     { label: 'User',     color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
};

function useClock() {
    const [time, setTime] = useState(new Date());
    useEffect(() => {
        const t = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(t);
    }, []);
    return time;
}

export default function TopBar() {
    const { pathname } = useLocation();
    const { displayName, role, logout } = useAuth();
    const now  = useClock();
    const page = PAGE_MAP[pathname] || { icon: '🏠', label: 'Dashboard', sub: '' };
    const cfg  = ROLE_CFG[role] || ROLE_CFG.user;

    const initials = (displayName || 'U')
        .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = now.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

    return (
        <div className="topbar">
            {/* ── Page breadcrumb ─────────────────────── */}
            <div className="topbar-left">
                <div className="topbar-page-icon">{page.icon}</div>
                <div className="topbar-page-info">
                    <span className="topbar-page-label">{page.label}</span>
                    {page.sub && <span className="topbar-page-sub">{page.sub}</span>}
                </div>
            </div>

            {/* ── Right section ───────────────────────── */}
            <div className="topbar-right">

                {/* Clock */}
                <div className="topbar-clock">
                    <span className="topbar-time">{timeStr}</span>
                    <span className="topbar-date">{dateStr}</span>
                </div>

                <div className="topbar-sep" />

                {/* Status dot */}
                <div className="topbar-status">
                    <span className="topbar-status-dot" />
                    <span className="topbar-status-label">System Online</span>
                </div>

                <div className="topbar-sep" />

                {/* User info */}
                <div className="topbar-user">
                    <div
                        className="topbar-avatar"
                        style={{ background: cfg.bg, color: cfg.color, border: `1.5px solid ${cfg.color}` }}
                    >
                        {initials}
                    </div>
                    <div className="topbar-user-info">
                        <span className="topbar-user-name">{displayName || 'User'}</span>
                        <span
                            className="topbar-user-role"
                            style={{ color: cfg.color }}
                        >
                            {cfg.label}
                        </span>
                    </div>
                </div>

                {/* Logout */}
                <button className="topbar-logout" onClick={logout} title="Sign out">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                </button>
            </div>

            <style>{`
.topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 52px;
    padding: 0 28px;
    background: var(--bg-2);
    border-bottom: 1px solid var(--card-border);
    flex-shrink: 0;
    position: sticky;
    top: 0;
    z-index: 100;
}

/* ── Left ───────────────────────────────────── */
.topbar-left {
    display: flex;
    align-items: center;
    gap: 10px;
}
.topbar-page-icon {
    width: 32px; height: 32px;
    border-radius: 9px;
    background: var(--bg-3);
    border: 1px solid var(--card-border);
    display: flex; align-items: center; justify-content: center;
    font-size: 16px;
    flex-shrink: 0;
}
.topbar-page-info { display: flex; flex-direction: column; gap: 1px; }
.topbar-page-label {
    font-size: 13.5px; font-weight: 700;
    color: var(--text); letter-spacing: -0.2px; line-height: 1.2;
}
.topbar-page-sub {
    font-size: 10px; color: var(--text-3);
    font-weight: 500; line-height: 1.2;
}

/* ── Right ──────────────────────────────────── */
.topbar-right {
    display: flex;
    align-items: center;
    gap: 14px;
}

/* Clock */
.topbar-clock {
    display: flex; flex-direction: column; align-items: flex-end; gap: 1px;
}
.topbar-time {
    font-size: 13px; font-weight: 700;
    color: var(--text); letter-spacing: 0.5px;
    font-variant-numeric: tabular-nums;
}
.topbar-date { font-size: 10px; color: var(--text-3); font-weight: 500; }

/* Separator */
.topbar-sep {
    width: 1px; height: 26px;
    background: var(--card-border);
    flex-shrink: 0;
}

/* Status */
.topbar-status {
    display: flex; align-items: center; gap: 5px;
}
.topbar-status-dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: #22c55e;
    box-shadow: 0 0 6px rgba(34,197,94,0.6);
    animation: topbar-pulse 2.5s ease-in-out infinite;
}
@keyframes topbar-pulse {
    0%,100% { opacity:1; box-shadow:0 0 6px rgba(34,197,94,0.6); }
    50%      { opacity:0.6; box-shadow:0 0 10px rgba(34,197,94,0.3); }
}
.topbar-status-label {
    font-size: 11px; font-weight: 600; color: #22c55e;
}

/* User */
.topbar-user {
    display: flex; align-items: center; gap: 8px;
    padding: 4px 10px 4px 6px;
    border-radius: 10px;
    background: rgba(255,255,255,0.03);
    border: 1px solid var(--card-border);
}
.topbar-avatar {
    width: 28px; height: 28px;
    border-radius: 7px;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px; font-weight: 800; flex-shrink: 0;
}
.topbar-user-info { display: flex; flex-direction: column; gap: 1px; }
.topbar-user-name { font-size: 12px; font-weight: 700; color: var(--text); line-height: 1.2; white-space: nowrap; }
.topbar-user-role { font-size: 9.5px; font-weight: 700; letter-spacing: 0.2px; line-height: 1.2; }

/* Logout */
.topbar-logout {
    width: 30px; height: 30px;
    border-radius: 8px;
    border: 1px solid var(--card-border);
    background: var(--bg-3);
    color: var(--text-3);
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.18s;
    flex-shrink: 0;
}
.topbar-logout:hover {
    background: rgba(239,68,68,0.1);
    border-color: rgba(239,68,68,0.3);
    color: #ef4444;
}
            `}</style>
        </div>
    );
}
