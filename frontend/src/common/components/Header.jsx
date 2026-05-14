import { useAuth } from '../../modules/auth/contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Header({ showNav = true }) {
    const { displayName, role, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    return (
        <header className="app-header">
            <div className="header-brand">
                <div className="header-logo">🛡</div>
                <div className="header-text">
                    <span className="header-company">ICICI Lombard</span>
                    <span className="header-product">IT Helpdesk Chatbot</span>
                </div>
            </div>

            {showNav && role === 'admin' && (
                <nav className="header-nav">
                    <button className={`nav-link ${location.pathname === '/admin' ? 'active' : ''}`} onClick={() => navigate('/admin')}>
                        🗂 Admin Dashboard
                    </button>
                    <button className={`nav-link ${location.pathname === '/chat' ? 'active' : ''}`} onClick={() => navigate('/chat')}>
                        💬 Chat
                    </button>
                </nav>
            )}

            <div className="header-actions">
                <span className="online-badge"><span className="online-dot" /> Online</span>
                <button className="icon-btn" onClick={toggleTheme} title="Toggle theme">
                    {theme === 'dark' ? '☀️' : '🌙'}
                </button>
                {showNav && (
                    <>
                        <div className="user-chip">
                            <span className="user-avatar">{displayName?.[0] || '?'}</span>
                            <span className="user-name">{displayName}</span>
                            <span className={`role-badge-header role-${role}`}>{role}</span>
                        </div>
                        <button className="logout-btn" onClick={handleLogout}>⏏ Sign Out</button>
                    </>
                )}
            </div>
        </header>
    );
}
