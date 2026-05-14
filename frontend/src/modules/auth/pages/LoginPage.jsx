import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../../../common/contexts/ThemeContext';

const API = import.meta.env.VITE_API_URL || ''; // Uses Vite proxy → /api/* goes to localhost:5000

export default function LoginPage() {
    const [selectedRole, setSelectedRole] = useState(null); // 'admin' | 'user'
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const { login } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    // Demo mode: set true to skip backend login
    const DEMO_MODE = false;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedRole) return;
        setError('');
        setLoading(true);

        if (DEMO_MODE) {
            await new Promise(r => setTimeout(r, 800));
            const data = {
                token: 'demo-token',
                role: selectedRole,
                displayName: selectedRole === 'admin' ? 'Demo Admin' : 'Demo User',
            };
            login(data);
            navigate(selectedRole === 'admin' ? '/admin' : '/chat', { replace: true });
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(`${API}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Login failed.');
            login(data);
            navigate(data.role === 'admin' ? '/admin' : '/chat', { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-root" data-theme={theme}>
            {/* ── Left Panel ────────────────────────────────────────────── */}
            <div className="login-left">
                {/* Top branding */}
                <div className="ll-brand">
                    <div className="ll-logo-wrap">
                        <span className="ll-logo-icon">🛡</span>
                    </div>
                    <div>
                        <p className="ll-company">ICICI Lombard</p>
                        <p className="ll-tagline">AI IT Helpdesk Assistant</p>
                    </div>
                </div>

                {/* Illustration */}
                <div className="ll-illustration">
                    <img
                        src="/ai_illustration.png"
                        alt="AI Helpdesk Assistant"
                        className="ll-img"
                        onError={e => { e.target.style.display = 'none'; }}
                    />
                </div>

                {/* Content Area */}
                <div className="ll-content">
                    <div className="ll-copy">
                        <h2 className="ll-heading">
                            Accelerating IT Support<br />
                            <span className="ll-heading-accent">with AI Intelligence</span>
                        </h2>
                        <p className="ll-sub">
                            Empowering ICICI Lombard employees with instant technical resolutions, 
                            automated ticket routing, and intelligent SOP navigation.
                        </p>
                    </div>

                </div>

                {/* Footer / Copyright */}
                <div className="ll-footer">
                    <p className="ll-copyright">© 2025 ICICI Lombard General Insurance Company Limited. All rights reserved.</p>
                </div>
            </div>

            {/* ── Right Panel ───────────────────────────────────────────── */}
            <div className="login-right">
                {/* Theme toggle */}
                <button className="lr-theme-btn" onClick={toggleTheme} title="Toggle theme">
                    {theme === 'dark' ? '☀️' : '🌙'}
                </button>

                <div className="lr-card">
                    {/* Card header */}
                    <div className="lr-header">
                        <div className="lr-mobile-logo">🛡</div>
                        <h1 className="lr-title">Login to IT Helpdesk</h1>
                        <p className="lr-sub">Select your role to continue</p>
                    </div>

                    {/* Role selector */}
                    <div className="role-selector">
                        <p className="role-label">Select Login Type</p>
                        <div className="role-cards">
                            <button
                                type="button"
                                className={`role-card ${selectedRole === 'admin' ? 'role-active' : ''}`}
                                onClick={() => { setSelectedRole('admin'); setError(''); }}
                            >
                                <span className="role-card-icon">⚙️</span>
                                <span className="role-card-name">Admin</span>
                                <span className="role-card-desc">Manage documents & knowledge base</span>
                                <span className="role-check">{selectedRole === 'admin' ? '✓' : ''}</span>
                            </button>
                            <button
                                type="button"
                                className={`role-card ${selectedRole === 'user' ? 'role-active' : ''}`}
                                onClick={() => { setSelectedRole('user'); setError(''); }}
                            >
                                <span className="role-card-icon">💬</span>
                                <span className="role-card-name">User</span>
                                <span className="role-card-desc">Access the IT helpdesk chatbot</span>
                                <span className="role-check">{selectedRole === 'user' ? '✓' : ''}</span>
                            </button>
                        </div>
                    </div>

                    {/* Login form — appears after role selection */}
                    <div className={`lr-form-wrap ${selectedRole ? 'lr-form-visible' : ''}`}>
                        <div className="lr-form-divider">
                            <span>
                                Sign in as&nbsp;
                                <strong>{selectedRole === 'admin' ? 'Administrator' : 'Employee'}</strong>
                            </span>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="lr-field">
                                <label htmlFor="uname">
                                    <span className="field-icon">👤</span> Username
                                </label>
                                <input
                                    id="uname"
                                    type="text"
                                    placeholder={selectedRole === 'admin' ? 'admin' : 'user'}
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    autoComplete="username"
                                    required={!DEMO_MODE}
                                />
                            </div>

                            <div className="lr-field">
                                <label htmlFor="pw">
                                    <span className="field-icon">🔒</span> Password
                                </label>
                                <input
                                    id="pw"
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    required={!DEMO_MODE}
                                />
                            </div>

                            {error && <div className="lr-error">⚠ {error}</div>}

                            <button className="lr-submit" type="submit" disabled={loading || !selectedRole}>
                                {loading
                                    ? <><span className="spin" /> Signing in...</>
                                    : `Sign in as ${selectedRole === 'admin' ? 'Administrator' : 'Employee'} →`
                                }
                            </button>
                        </form>
                    </div>

                    {!selectedRole && (
                        <p className="lr-hint">↑ Please select a login type above to continue</p>
                    )}

                    {/* Demo credentials */}
                    {DEMO_MODE && (
                        <div className="lr-demo">
                            <p className="lr-demo-title">🔑 Demo Credentials</p>
                            <div className="lr-demo-row"><span>Admin:</span><code>admin / Admin@1234</code></div>
                            <div className="lr-demo-row"><span>User:</span><code>user / User@1234</code></div>
                        </div>
                    )}

                    <p className="lr-footer">🔒 ICICI Lombard — Internal System Only</p>
                </div>
            </div>
        </div>
    );
}
