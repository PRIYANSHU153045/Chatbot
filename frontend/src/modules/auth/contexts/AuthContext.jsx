import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

// ── DEMO MODE ─────────────────────────────────────────────────────────────────
// Set DEMO_MODE = false once your backend + DB are ready.
const DEMO_MODE = false;
const DEMO_USER = { token: 'demo-token', role: 'admin', displayName: 'Demo Admin' };
// ─────────────────────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => DEMO_MODE ? DEMO_USER.token : sessionStorage.getItem('il_token'));
    const [role, setRole] = useState(() => DEMO_MODE ? DEMO_USER.role : sessionStorage.getItem('il_role'));
    const [displayName, setDisplayName] = useState(() => DEMO_MODE ? DEMO_USER.displayName : sessionStorage.getItem('il_name'));

    const login = (data) => {
        sessionStorage.setItem('il_token', data.token);
        sessionStorage.setItem('il_role', data.role);
        sessionStorage.setItem('il_name', data.displayName);
        setToken(data.token);
        setRole(data.role);
        setDisplayName(data.displayName);
    };

    const logout = () => {
        sessionStorage.clear();
        setToken(null);
        setRole(null);
        setDisplayName(null);
    };

    return (
        <AuthContext.Provider value={{ token, role, displayName, login, logout, isAuthenticated: !!token }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
