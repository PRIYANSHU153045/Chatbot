import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../../../common/contexts/ThemeContext';
import '../styles/Login.css';

const API       = import.meta.env.VITE_API_URL || '';
const DEMO_MODE = false;

function IllustrationSVG() {
    return (
        <svg
            className="lp-hero-svg"
            viewBox="0 0 360 300"
            width="340"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <rect x="55" y="62" width="250" height="162" rx="14"
                fill="#0d1e35" stroke="rgba(240,90,40,0.5)" strokeWidth="1.5"/>
            <rect x="66" y="72" width="228" height="138" rx="8"
                fill="#081420"/>
            <rect x="34" y="224" width="292" height="11" rx="5"
                fill="#0d1e35" stroke="rgba(240,90,40,0.3)" strokeWidth="1.2"/>
            <rect x="152" y="222" width="56" height="4" rx="2"
                fill="#091628" stroke="rgba(240,90,40,0.2)" strokeWidth="0.8"/>

            <rect x="66" y="72" width="228" height="26" rx="8"
                fill="rgba(240,90,40,0.1)"/>
            <rect x="66" y="86" width="228" height="12" rx="0"
                fill="rgba(240,90,40,0.06)"/>
            <circle cx="83" cy="85" r="4"
                fill="#f05a28" opacity="0.8"/>
            <rect x="96" y="81" width="70" height="5" rx="2.5"
                fill="rgba(255,255,255,0.5)"/>
            <rect x="96" y="89" width="46" height="3.5" rx="1.75"
                fill="rgba(255,255,255,0.18)"/>
            <rect x="258" y="80" width="28" height="10" rx="5"
                fill="rgba(34,197,94,0.18)" stroke="rgba(34,197,94,0.4)" strokeWidth="0.6"/>
            <circle cx="263" cy="85" r="2" fill="#22c55e"/>
            <rect x="267" y="82.5" width="14" height="4" rx="2"
                fill="rgba(255,255,255,0.3)"/>

            <rect x="76" y="106" width="118" height="26" rx="9"
                fill="rgba(240,90,40,0.13)" stroke="rgba(240,90,40,0.28)" strokeWidth="0.8"/>
            <rect x="86" y="113" width="72" height="4" rx="2"
                fill="rgba(255,255,255,0.45)"/>
            <rect x="86" y="120" width="52" height="3.5" rx="1.75"
                fill="rgba(255,255,255,0.22)"/>

            <rect x="166" y="140" width="118" height="26" rx="9"
                fill="rgba(59,130,246,0.15)" stroke="rgba(59,130,246,0.3)" strokeWidth="0.8"/>
            <rect x="176" y="147" width="80" height="4" rx="2"
                fill="rgba(255,255,255,0.4)"/>
            <rect x="176" y="154" width="58" height="3.5" rx="1.75"
                fill="rgba(255,255,255,0.2)"/>

            <rect x="76" y="174" width="66" height="24" rx="9"
                fill="rgba(240,90,40,0.1)" stroke="rgba(240,90,40,0.2)" strokeWidth="0.8"/>
            <circle cx="94"  cy="186" r="3" fill="rgba(240,90,40,0.55)">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin="0s"    repeatCount="indefinite"/>
            </circle>
            <circle cx="104" cy="186" r="3" fill="rgba(240,90,40,0.55)">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin="0.2s"  repeatCount="indefinite"/>
            </circle>
            <circle cx="114" cy="186" r="3" fill="rgba(240,90,40,0.55)">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin="0.4s"  repeatCount="indefinite"/>
            </circle>

            <rect x="76" y="200" width="208" height="18" rx="6"
                fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.09)" strokeWidth="0.8"/>
            <rect x="86" y="207" width="90" height="3.5" rx="1.75"
                fill="rgba(255,255,255,0.1)"/>
            <path d="M272 209l-8 4.5 8 4.5V209z" fill="rgba(240,90,40,0.5)"/>

            <g transform="translate(143, 18)">
                <path d="M37 3L68 16V40C68 56 52 67 37 71C22 67 6 56 6 40V16L37 3Z"
                    fill="rgba(240,90,40,0.12)" stroke="rgba(240,90,40,0.65)" strokeWidth="1.5"/>
                <path d="M37 11L60 22V40C60 52 48 61 37 64C26 61 14 52 14 40V22L37 11Z"
                    fill="rgba(240,90,40,0.07)"/>
                <path d="M26 40L34 48L50 32"
                    stroke="#f05a28" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
                <animateTransform attributeName="transform" type="translate"
                    values="0 0; 0 -5; 0 0" dur="4s" repeatCount="indefinite" additive="sum"/>
            </g>

            <g transform="translate(4, 136)">
                <rect width="42" height="38" rx="8"
                    fill="rgba(59,130,246,0.1)" stroke="rgba(59,130,246,0.3)" strokeWidth="0.8"/>
                <rect x="7"  y="9"  width="28" height="4"   rx="2" fill="rgba(59,130,246,0.4)"/>
                <rect x="7"  y="16" width="20" height="3.5" rx="1.75" fill="rgba(255,255,255,0.18)"/>
                <rect x="7"  y="22" width="24" height="3.5" rx="1.75" fill="rgba(255,255,255,0.12)"/>
                <rect x="7"  y="28" width="16" height="3.5" rx="1.75" fill="rgba(255,255,255,0.1)"/>
                <animateTransform attributeName="transform" type="translate"
                    values="4 136; 4 128; 4 136" dur="5.5s" repeatCount="indefinite"/>
            </g>

            <g transform="translate(314, 130)">
                <rect width="42" height="38" rx="8"
                    fill="rgba(34,197,94,0.08)" stroke="rgba(34,197,94,0.25)" strokeWidth="0.8"/>
                <rect x="6" y="7"  width="30" height="7" rx="3" fill="rgba(34,197,94,0.12)" stroke="rgba(34,197,94,0.2)" strokeWidth="0.6"/>
                <rect x="6" y="17" width="30" height="7" rx="3" fill="rgba(34,197,94,0.08)" stroke="rgba(34,197,94,0.14)" strokeWidth="0.6"/>
                <rect x="6" y="27" width="30" height="7" rx="3" fill="rgba(34,197,94,0.06)" stroke="rgba(34,197,94,0.1)"  strokeWidth="0.6"/>
                <circle cx="31" cy="10.5" r="2" fill="#22c55e" opacity="0.8">
                    <animate attributeName="opacity" values="0.4;1;0.4" dur="2s" repeatCount="indefinite"/>
                </circle>
                <circle cx="31" cy="20.5" r="2" fill="#22c55e" opacity="0.4"/>
                <circle cx="31" cy="30.5" r="2" fill="rgba(255,255,255,0.2)"/>
                <animateTransform attributeName="transform" type="translate"
                    values="314 130; 314 138; 314 130" dur="6.5s" repeatCount="indefinite"/>
            </g>

            <line x1="46" y1="155" x2="66" y2="155"
                stroke="rgba(59,130,246,0.25)" strokeWidth="0.8" strokeDasharray="3 3"/>
            <line x1="294" y1="149" x2="314" y2="149"
                stroke="rgba(34,197,94,0.25)" strokeWidth="0.8" strokeDasharray="3 3"/>
            <line x1="180" y1="62" x2="180" y2="89"
                stroke="rgba(240,90,40,0.25)" strokeWidth="0.8" strokeDasharray="3 3"/>
        </svg>
    );
}

export default function LoginPage() {
    const [selectedRole, setSelectedRole] = useState(null);
    const [username,     setUsername]     = useState('');
    const [password,     setPassword]     = useState('');
    const [loading,      setLoading]      = useState(false);
    const [error,        setError]        = useState('');
    const [imgFailed,    setImgFailed]    = useState(false);
    const { login }              = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate               = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedRole) return;
        setError(''); setLoading(true);
        if (DEMO_MODE) {
            await new Promise(r => setTimeout(r, 800));
            login({ token: 'demo-token', role: selectedRole, displayName: selectedRole === 'admin' ? 'Demo Admin' : 'Demo User' });
            navigate('/chat', { replace: true });
            setLoading(false);
            return;
        }
        try {
            const res  = await fetch(`${API}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Login failed.');
            login(data);
            navigate('/chat', { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="lp-root" data-theme={theme}>

            {/* ══════ LEFT ══════ */}
            <div className="lp-left">
                <div className="lp-orb lp-orb--1" />
                <div className="lp-orb lp-orb--2" />

                <div className="lp-brand">
                    <div className="lp-brand-orb">🛡</div>
                    <div className="lp-brand-text">
                        <span className="lp-brand-name">ICICI Lombard</span>
                        <span className="lp-brand-sub">IT Infrastructure Command</span>
                    </div>
                </div>

                <div className="lp-hero">
                    <div className="lp-hero-glow" />
                    <div className="lp-hero-ring lp-hero-ring--1" />
                    <div className="lp-hero-ring lp-hero-ring--2" />
                    {!imgFailed ? (
                        <img
                            src="/ai_illustration.png"
                            alt="ICICI Lombard AI Helpdesk"
                            className="lp-hero-img"
                            onError={() => setImgFailed(true)}
                        />
                    ) : (
                        <IllustrationSVG />
                    )}
                </div>

                <p className="lp-tagline">
                    <span>Protecting India's</span> Digital Infrastructure
                </p>

                <p className="lp-left-footer">
                    © 2025 ICICI Lombard General Insurance Co. Ltd.
                </p>
            </div>

            {/* ══════ RIGHT ══════ */}
            <div className="lp-right">
                <button className="lp-theme-btn" onClick={toggleTheme} title="Toggle theme">
                    {theme === 'dark' ? '☀️' : '🌙'}
                </button>

                <div className="lp-card">
                    <div className="lp-card-inner">

                        <div className="lp-card-header">
                            <div className="lp-card-logo">🛡</div>
                            <div>
                                <span className="lp-card-title">IT Helpdesk Login</span>
                                <span className="lp-card-subtitle">ICICI Lombard Infrastructure Portal</span>
                            </div>
                        </div>

                        <p className="lp-role-label">Select Login Type</p>
                        <div className="lp-role-grid">
                            {[
                                { key: 'admin', icon: '⚙️', name: 'Admin',    desc: 'Manage documents & knowledge base' },
                                { key: 'user',  icon: '💬', name: 'Employee', desc: 'Access the IT helpdesk chatbot' },
                            ].map(r => (
                                <button
                                    key={r.key}
                                    type="button"
                                    className={`lp-role-card ${selectedRole === r.key ? 'lp-role-card--active' : ''}`}
                                    onClick={() => { setSelectedRole(r.key); setError(''); }}
                                >
                                    <div className="lp-role-icon-wrap">{r.icon}</div>
                                    <span className="lp-role-name">{r.name}</span>
                                    <span className="lp-role-desc">{r.desc}</span>
                                    <span className="lp-role-check">✓</span>
                                </button>
                            ))}
                        </div>

                        <div className={`lp-form-wrap ${selectedRole ? 'lp-form-wrap--visible' : ''}`}>
                            <div className="lp-divider">
                                Sign in as&nbsp;
                                <strong style={{ color: 'rgba(255,255,255,.65)' }}>
                                    {selectedRole === 'admin' ? 'Administrator' : 'Employee'}
                                </strong>
                            </div>
                            <form onSubmit={handleSubmit}>
                                <div className="lp-field">
                                    <label htmlFor="lp-u">
                                        <span className="lp-field-icon">👤</span> Username
                                    </label>
                                    <input
                                        id="lp-u" type="text"
                                        placeholder={selectedRole === 'admin' ? 'admin' : 'your.username'}
                                        value={username}
                                        onChange={e => setUsername(e.target.value)}
                                        autoComplete="username"
                                        required={!DEMO_MODE}
                                    />
                                </div>
                                <div className="lp-field">
                                    <label htmlFor="lp-p">
                                        <span className="lp-field-icon">🔒</span> Password
                                    </label>
                                    <input
                                        id="lp-p" type="password"
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        autoComplete="current-password"
                                        required={!DEMO_MODE}
                                    />
                                </div>
                                {error && <div className="lp-error"><span>⚠</span> {error}</div>}
                                <button className="lp-submit" type="submit" disabled={loading || !selectedRole}>
                                    {loading
                                        ? <><span className="lp-spin" /> Signing in…</>
                                        : `Sign in as ${selectedRole === 'admin' ? 'Administrator' : 'Employee'} →`
                                    }
                                </button>
                            </form>
                        </div>

                        {!selectedRole && (
                            <p className="lp-hint">↑ Select a login type above to continue</p>
                        )}

                        {DEMO_MODE && (
                            <div className="lp-demo">
                                <p className="lp-demo-title">🔑 Demo Credentials</p>
                                <div className="lp-demo-row"><span>Admin:</span><code>admin / Admin@1234</code></div>
                                <div className="lp-demo-row"><span>User:</span><code>user / User@1234</code></div>
                            </div>
                        )}

                        <div className="lp-card-footer">
                            <div className="lp-card-footer-dot" />
                            🔒 Authorised Access Only
                            <div className="lp-card-footer-dot" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
