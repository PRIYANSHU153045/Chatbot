import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../modules/auth/contexts/AuthContext';

const NAV_ITEMS = [
    { path: '/chat', icon: '💬', label: 'Chat', description: 'AI Assistant' },
    { path: '/knowledge', icon: '📚', label: 'Knowledge Base', description: 'SOPs & Docs' },
    { path: '/tickets', icon: '🎟', label: 'Ticketing', description: 'Spice / Jira' },
    { path: '/roster', icon: '👥', label: 'Roster', description: 'Team Management' },
    { path: '/runbooks', icon: '📋', label: 'RCA & Runbooks', description: 'Incident Records' },
    { path: '/automation', icon: '⚡', label: 'Automation', description: 'AWS Requests' },
];

const ADMIN_ITEMS = [
    { path: '/admin', icon: '⚙', label: 'Admin', description: 'Dashboard' },
];

export default function Sidebar() {
    const [collapsed, setCollapsed] = useState(false);
    const { role, logout } = useAuth();

    return (
        <aside className={`sidebar-premium ${collapsed ? 'collapsed' : ''}`}>
            {/* Branding */}
            <div className="sidebar-brand-3d">
                <div className="logo-orb">🛡</div>
                {!collapsed && (
                    <div className="brand-text">
                        <span className="brand-main">ICICI Lombard</span>
                        <span className="brand-sub">Infra Assistant</span>
                    </div>
                )}
                <button
                    className="toggle-btn-3d"
                    onClick={() => setCollapsed(!collapsed)}
                >
                    {collapsed ? '→' : '←'}
                </button>
            </div>

            {/* Navigation */}
            <nav className="nav-container">
                <div className="nav-group">
                    <div className="nav-label">{!collapsed && 'MAIN'}</div>
                    <div className="nav-items">
                        {NAV_ITEMS.map(item => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                className={({ isActive }) =>
                                    `nav-link-3d ${isActive ? 'active' : ''}`
                                }
                            >
                                <div className="link-content">
                                    <span className="icon-wrapper">{item.icon}</span>
                                    {!collapsed && (
                                        <div className="text-wrapper">
                                            <span className="label">{item.label}</span>
                                            <span className="description">{item.description}</span>
                                        </div>
                                    )}
                                </div>
                                {collapsed && <div className="tooltip-3d">{item.label}</div>}
                            </NavLink>
                        ))}
                    </div>
                </div>

                {role === 'admin' && (
                    <div className="nav-group admin-group">
                        <div className="nav-label">{!collapsed && 'ADMIN'}</div>
                        <div className="nav-items">
                            {ADMIN_ITEMS.map(item => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    className={({ isActive }) =>
                                        `nav-link-3d ${isActive ? 'active' : ''}`
                                    }
                                >
                                    <div className="link-content">
                                        <span className="icon-wrapper">{item.icon}</span>
                                        {!collapsed && (
                                            <div className="text-wrapper">
                                                <span className="label">{item.label}</span>
                                                <span className="description">{item.description}</span>
                                            </div>
                                        )}
                                    </div>
                                    {collapsed && <div className="tooltip-3d">{item.label}</div>}
                                </NavLink>
                            ))}
                        </div>
                    </div>
                )}
            </nav>

            {/* User Footer */}
            <div className="sidebar-footer-3d">
                <button className="logout-btn-3d" onClick={logout}>
                    <span className="footer-icon">🚪</span>
                    {!collapsed && <span>Sign Out</span>}
                </button>
            </div>

            <style dangerouslySetInnerHTML={{ __html: `
                .sidebar-premium {
                    width: 280px;
                    height: 100vh;
                    background: var(--bg-2);
                    border-right: 1px solid var(--card-border);
                    display: flex;
                    flex-direction: column;
                    transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                    position: relative;
                    z-index: 100;
                }
                .sidebar-premium.collapsed { width: 80px; }

                .sidebar-brand-3d {
                    padding: 16px 20px;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-bottom: 10px;
                    position: relative;
                }
                .logo-orb {
                    width: 32px;
                    height: 32px;
                    background: var(--il-orange);
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 16px;
                    box-shadow: 0 4px 12px var(--il-orange-glow);
                    flex-shrink: 0;
                }
                .brand-text { display: flex; flex-direction: column; }
                .brand-main { font-weight: 800; font-size: 14px; color: var(--text); letter-spacing: -0.5px; }
                .brand-sub { font-size: 10px; color: var(--il-orange); font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; }

                .toggle-btn-3d {
                    position: absolute;
                    right: -10px;
                    top: 24px;
                    width: 20px;
                    height: 20px;
                    background: var(--il-orange);
                    border: none;
                    border-radius: 5px;
                    color: white;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    box-shadow: 0 4px 10px rgba(0,0,0,0.2);
                    z-index: 10;
                    font-size: 12px;
                    transition: transform 0.2s;
                }
                .toggle-btn-3d:hover { transform: scale(1.1); }

                .nav-container { flex: 1; overflow-y: auto; padding: 0 12px; scrollbar-width: none; }
                .nav-container::-webkit-scrollbar { display: none; }
                .nav-group { margin-bottom: 16px; }
                .nav-label { font-size: 9px; font-weight: 900; color: var(--text-3); margin-bottom: 8px; padding-left: 10px; letter-spacing: 1.2px; }

                .nav-items { display: flex; flex-direction: column; gap: 2px; }
                .nav-link-3d {
                    text-decoration: none;
                    padding: 8px 10px;
                    border-radius: 10px;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    position: relative;
                }
                .nav-link-3d:hover { background: var(--hover-bg); transform: translateX(3px); }
                .nav-link-3d.active {
                    background: var(--bg-3);
                    box-shadow: 
                        inset 0 1px 1px rgba(255,255,255,0.1),
                        0 4px 12px rgba(0,0,0,0.1);
                    transform: translateX(4px);
                }
                .nav-link-3d.active .icon-wrapper { background: var(--il-orange); color: white; transform: rotate(5deg); }
                .nav-link-3d.active .label { color: var(--il-orange); font-weight: 700; }

                .link-content { display: flex; align-items: center; gap: 10px; }
                .icon-wrapper {
                    width: 30px;
                    height: 30px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 16px;
                    border-radius: 8px;
                    background: var(--bg-3);
                    transition: all 0.3s;
                    flex-shrink: 0;
                }
                .text-wrapper { display: flex; flex-direction: column; overflow: hidden; }
                .label { font-size: 13px; font-weight: 600; color: var(--text); }
                .description { font-size: 9px; color: var(--text-3); white-space: nowrap; }

                .sidebar-footer-3d { padding: 16px; border-top: 1px solid var(--card-border); }
                .logout-btn-3d {
                    width: 100%;
                    padding: 10px;
                    background: rgba(239, 68, 68, 0.08);
                    border: 1px solid rgba(239, 68, 68, 0.1);
                    border-radius: 10px;
                    color: #ef4444;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    font-size: 13px;
                    font-weight: 700;
                    cursor: pointer;
                    transition: all 0.3s;
                }
                .logout-btn-3d:hover { background: #ef4444; color: white; box-shadow: 0 8px 20px rgba(239, 68, 68, 0.3); }

                /* Tooltip for collapsed mode */
                .tooltip-3d {
                    position: absolute;
                    left: 60px;
                    top: 50%;
                    transform: translateY(-50%);
                    background: var(--il-navy);
                    color: white;
                    padding: 4px 10px;
                    border-radius: 5px;
                    font-size: 11px;
                    font-weight: 600;
                    opacity: 0;
                    visibility: hidden;
                    transition: all 0.2s;
                    white-space: nowrap;
                    box-shadow: 4px 4px 15px rgba(0,0,0,0.3);
                    z-index: 1000;
                }
                .nav-link-3d:hover .tooltip-3d { opacity: 1; visibility: visible; transform: translateY(-50%) translateX(10px); }

                /* Admin Section Style */
                .admin-group { margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--card-border); }
            `}} />
        </aside>
    );
}
