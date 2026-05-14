import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Verifies JWT from Authorization: Bearer <token>
 * Attaches { username, role } to req.user
 */
export function requireAuth(req, res, next) {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized — token missing.' });
    }

    const token = header.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch {
        return res.status(401).json({ error: 'Unauthorized — invalid or expired token.' });
    }
}

/**
 * Allows only users with role === 'admin'
 * Must be used AFTER requireAuth
 */
export function requireAdmin(req, res, next) {
    if (req.user?.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden — admin access only.' });
    }
    next();
}
