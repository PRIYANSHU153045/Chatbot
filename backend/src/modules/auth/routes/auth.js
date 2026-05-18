import { Router } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const router = Router();

// Hardcoded user store (replace with DB in production)
const USERS = [
    {
        username: process.env.ADMIN_USERNAME || 'admin',
        password: process.env.ADMIN_PASSWORD || 'Admin@1234',
        role: 'admin',
        displayName: 'IT Administrator',
    },
    {
        username: process.env.USER_USERNAME || 'user',
        password: process.env.USER_PASSWORD || 'User@1234',
        role: 'user',
        displayName: 'Employee',
    },
];

/**
 * POST /api/auth/login
 * Body: { username, password }
 * Returns: { token, role, displayName }
 */
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = USERS.find(
        (u) => u.username === username && u.password === password
    );

    if (!user) {
        return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = jwt.sign(
        { username: user.username, role: user.role, displayName: user.displayName },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    console.log(`[Auth] Login: ${user.username} (${user.role})`);
    res.json({ token, role: user.role, displayName: user.displayName });
});

/**
 * GET /api/auth/verify
 * Validates token and returns user info
 */
router.get('/verify', (req, res) => {
    const header = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token.' });
    }
    try {
        const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
        res.json({ valid: true, user: decoded });
    } catch {
        res.status(401).json({ valid: false, error: 'Invalid token.' });
    }
});

/**
 * GET /api/auth/config
 * Returns feature flags — SAML and AD are disabled until production setup.
 * To enable: see backend/src/modules/auth/services/samlService.js
 *            and       backend/src/modules/auth/services/adService.js
 */
router.get('/config', (_req, res) => {
    res.json({
        samlEnabled: false,   // Enable in production: import from samlService.js
        adEnabled:   false,   // Enable in production: import from adService.js
        loginMethod: 'local',
    });
});

export default router;
