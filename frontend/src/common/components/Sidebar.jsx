import { NavLink, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../modules/auth/contexts/AuthContext';

const MAIN_NAV = [
    { path: '/chat',       icon: '💬', label: 'Chat',          sub: 'AI Assistant'       },
    { path: '/knowledge',  icon: '📚', label: 'Knowledge',     sub: 'SOPs & Docs'        },
    { path: '/tickets',    icon: '🎟', label: 'Ticketing',     sub: 'Spice / Jira'       },
    { path: '/roster',     icon: '👥', label: 'Roster',        sub: 'Team Management'    },
];

const OPS_NAV = [
    { path: '/runbooks',   icon: '📋', label: 'Runbooks',      sub: 'Incident Guides'    },
    { path: '/rca',        icon: '🔬', label: 'RCA Reports',   sub: 'Root Cause'         },
    { path: '/automation', icon: '⚡', label: 'Automation',    sub: 'AWS Requests'       },
    { path: '/dynatrace',  icon: '🔍', label: 'Dynatrace',     sub: 'Observability'      },
];

const ADMIN_NAV = [
    { path: '/users',      icon: '🛡️', label: 'User Access',   sub: 'Roles & Perms'      },
];

export default function Sidebar() {
    const [collapsed, setCollapsed] = useState(false);
    const { logout, displayName, role } = useAuth();
    const location = useLocation();

    const initials = (displayName || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

    const NavItem = ({ item }) => (
        <NavLink
            to={item.path}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) => `sb-link ${isActive ? 'sb-link--active' : ''}`}
        >
            <span className="sb-icon">{item.icon}</span>
            {!collapsed && (
                <div className="sb-text">
                    <span className="sb-label">{item.label}</span>
                    <span className="sb-sub">{item.sub}</span>
                </div>
            )}
            {collapsed && <span className="sb-tooltip">{item.label}</span>}
        </NavLink>
    );

    return (
        <aside className={`sb ${collapsed ? 'sb--collapsed' : ''}`}>

            {/* ── Brand ───────────────────────────────── */}
            <div className="sb-brand">
                <div className="sb-orb">
                    <span>🛡</span>
                </div>
                {!collapsed && (
                    <div className="sb-brand-text">
                        <span className="sb-brand-name">ICICI Lombard</span>
                        <span className="sb-brand-tag">INFRA ASSISTANT</span>
                    </div>
                )}
                <button
                    className="sb-toggle"
                    onClick={() => setCollapsed(c => !c)}
                    title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                        {collapsed
                            ? <polyline points="9 18 15 12 9 6" />
                            : <polyline points="15 18 9 12 15 6" />
                        }
                    </svg>
                </button>
            </div>

            {/* ── Nav ─────────────────────────────────── */}
            <nav className="sb-nav">
                <div className="sb-section">
                    {!collapsed && <span className="sb-section-label">Main</span>}
                    {MAIN_NAV.map(item => <NavItem key={item.path} item={item} />)}
                </div>

                <div className="sb-divider" />

                <div className="sb-section">
                    {!collapsed && <span className="sb-section-label">Operations</span>}
                    {OPS_NAV.map(item => <NavItem key={item.path} item={item} />)}
                </div>

                <div className="sb-divider" />

                <div className="sb-section">
                    {!collapsed && <span className="sb-section-label">Admin</span>}
                    {ADMIN_NAV.map(item => <NavItem key={item.path} item={item} />)}
                </div>
            </nav>

            {/* ── User footer ─────────────────────────── */}
            <div className="sb-footer">
                <div className={`sb-user ${collapsed ? 'sb-user--collapsed' : ''}`}>
                    <div className="sb-avatar">{initials}</div>
                    {!collapsed && (
                        <div className="sb-user-info">
                            <span className="sb-user-name">{displayName || 'User'}</span>
                            <span className="sb-user-role">{role || 'user'}</span>
                        </div>
                    )}
                </div>
                <button
                    className={`sb-logout ${collapsed ? 'sb-logout--icon' : ''}`}
                    onClick={logout}
                    title="Sign out"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                        <polyline points="16 17 21 12 16 7"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                    {!collapsed && <span>Sign Out</span>}
                </button>
            </div>

            <style>{`
/* ════════════════════════════════════════════════════
   SIDEBAR
   ════════════════════════════════════════════════════ */
.sb {
    width: 230px;
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--bg-2);
    border-right: 1px solid var(--card-border);
    transition: width 0.28s cubic-bezier(0.4,0,0.2,1);
    flex-shrink: 0;
    overflow: hidden;
    position: relative;
    z-index: 100;
}
.sb--collapsed { width: 64px; }

/* ── Brand ────────────────────────────────────────── */
.sb-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 12px 14px;
    border-bottom: 1px solid var(--card-border);
    flex-shrink: 0;
    position: relative;
    min-height: 62px;
}

.sb-orb {
    width: 36px; height: 36px;
    min-width: 36px;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--il-orange) 0%, #c94a1c 100%);
    display: flex; align-items: center; justify-content: center;
    font-size: 17px;
    box-shadow: 0 4px 14px var(--il-orange-glow);
    flex-shrink: 0;
}

.sb-brand-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    overflow: hidden;
    white-space: nowrap;
    flex: 1;
    min-width: 0;
}
.sb-brand-name {
    font-size: 13px;
    font-weight: 800;
    color: var(--text);
    letter-spacing: -0.3px;
    line-height: 1.2;
}
.sb-brand-tag {
    font-size: 8.5px;
    font-weight: 800;
    color: var(--il-orange);
    letter-spacing: 1px;
    text-transform: uppercase;
    line-height: 1.2;
}

.sb-toggle {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 22px; height: 22px;
    border-radius: 6px;
    border: 1px solid var(--card-border);
    background: var(--bg-3);
    color: var(--text-3);
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.15s;
    flex-shrink: 0;
}
.sb-toggle:hover {
    background: var(--il-orange);
    border-color: var(--il-orange);
    color: #fff;
}
.sb--collapsed .sb-toggle {
    right: 50%;
    transform: translate(50%, -50%);
}

/* ── Nav ──────────────────────────────────────────── */
.sb-nav {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 10px 8px;
    scrollbar-width: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.sb-nav::-webkit-scrollbar { display: none; }

.sb-section { display: flex; flex-direction: column; gap: 1px; }

.sb-section-label {
    font-size: 9px;
    font-weight: 800;
    color: var(--text-3);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    padding: 8px 10px 4px;
    opacity: 0.6;
}

.sb-divider {
    height: 1px;
    background: var(--card-border);
    margin: 6px 8px;
}

/* Nav link */
.sb-link {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 10px;
    text-decoration: none;
    border: 1px solid transparent;
    transition: background 0.15s, border-color 0.15s;
    position: relative;
    overflow: hidden;
}

.sb-link:hover {
    background: rgba(255,255,255,0.04);
    border-color: rgba(255,255,255,0.06);
}

/* Active orange left accent */
.sb-link--active {
    background: linear-gradient(90deg,rgba(240,90,40,0.12) 0%,rgba(240,90,40,0.04) 100%);
    border-color: rgba(240,90,40,0.18);
}
.sb-link--active::before {
    content: '';
    position: absolute;
    left: 0; top: 20%; bottom: 20%;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--il-orange);
}

/* Icon box */
.sb-icon {
    width: 30px; height: 30px;
    min-width: 30px;
    display: flex; align-items: center; justify-content: center;
    font-size: 15px;
    border-radius: 8px;
    background: var(--bg-3);
    border: 1px solid rgba(255,255,255,0.05);
    transition: all 0.15s;
    flex-shrink: 0;
}
.sb-link:hover .sb-icon {
    background: rgba(255,255,255,0.07);
    border-color: rgba(255,255,255,0.09);
}
.sb-link--active .sb-icon {
    background: rgba(240,90,40,0.15);
    border-color: rgba(240,90,40,0.25);
}

/* Label + sub */
.sb-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
    overflow: hidden;
}
.sb-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-2);
    white-space: nowrap;
    line-height: 1.3;
    transition: color 0.15s;
}
.sb-sub {
    font-size: 10px;
    color: var(--text-3);
    white-space: nowrap;
    font-weight: 500;
    line-height: 1.2;
}
.sb-link:hover .sb-label   { color: var(--text); }
.sb-link--active .sb-label { color: var(--il-orange); font-weight: 700; }
.sb-link--active .sb-sub   { color: rgba(240,90,40,0.55); }

/* Collapsed tooltip */
.sb-tooltip {
    position: absolute;
    left: calc(100% + 10px);
    top: 50%;
    transform: translateY(-50%) translateX(-4px);
    background: var(--bg-3);
    border: 1px solid var(--card-border);
    color: var(--text);
    padding: 5px 11px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: all 0.15s;
    box-shadow: 0 6px 20px rgba(0,0,0,0.3);
    z-index: 999;
}
.sb-tooltip::before {
    content: '';
    position: absolute;
    right: 100%; top: 50%;
    transform: translateY(-50%);
    border: 5px solid transparent;
    border-right-color: var(--card-border);
}
.sb-link:hover .sb-tooltip {
    opacity: 1;
    transform: translateY(-50%) translateX(0);
}

/* Collapsed: centre icons */
.sb--collapsed .sb-link { justify-content: center; padding: 8px 0; }

/* ── Footer ───────────────────────────────────────── */
.sb-footer {
    padding: 10px 8px 12px;
    border-top: 1px solid var(--card-border);
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex-shrink: 0;
}

.sb-user {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: rgba(255,255,255,0.03);
    border: 1px solid var(--card-border);
}
.sb-user--collapsed { justify-content: center; padding: 8px 0; border: none; background: none; }

.sb-avatar {
    width: 28px; height: 28px;
    border-radius: 7px;
    background: linear-gradient(135deg,rgba(240,90,40,0.2),rgba(240,90,40,0.1));
    border: 1.5px solid rgba(240,90,40,0.3);
    color: var(--il-orange);
    font-size: 10px;
    font-weight: 800;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
}
.sb-user-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; overflow: hidden; }
.sb-user-name {
    font-size: 12px; font-weight: 700; color: var(--text-2);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2;
}
.sb-user-role {
    font-size: 9.5px; color: var(--text-3); font-weight: 600;
    text-transform: capitalize; line-height: 1.2;
}

/* Sign out */
.sb-logout {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid rgba(239,68,68,0.15);
    background: rgba(239,68,68,0.06);
    color: #ef4444;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s;
    font-family: inherit;
}
.sb-logout:hover {
    background: #ef4444;
    border-color: #ef4444;
    color: #fff;
    box-shadow: 0 3px 12px rgba(239,68,68,0.3);
}
.sb-logout--icon {
    width: 36px; height: 36px;
    padding: 0;
    border-radius: 9px;
    align-self: center;
}
            `}</style>
        </aside>
    );
}
