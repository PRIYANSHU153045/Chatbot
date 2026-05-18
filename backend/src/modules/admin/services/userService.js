import pool from '../../../common/database/db.js';
import { hashPassword } from '../database/userSchema.js';

const VALID_ROLES = ['admin', 'manager', 'engineer', 'viewer'];

export async function listUsers({ role, search, active } = {}) {
    let q = `SELECT id, username, email, full_name, role, department, is_active, created_by, created_at, last_login FROM portal_users WHERE 1=1`;
    const p = [];
    let i = 1;
    if (role && role !== 'all')           { q += ` AND role = $${i++}`;                      p.push(role); }
    if (active !== undefined)             { q += ` AND is_active = $${i++}`;                 p.push(active); }
    if (search)                           { q += ` AND (username ILIKE $${i} OR email ILIKE $${i} OR full_name ILIKE $${i})`; i++; p.push(`%${search}%`); }
    q += ' ORDER BY role, full_name';
    const { rows } = await pool.query(q, p);
    return rows;
}

export async function getUser(id) {
    const { rows } = await pool.query(
        'SELECT id, username, email, full_name, role, department, is_active, created_at, last_login FROM portal_users WHERE id=$1',
        [id]
    );
    return rows[0] || null;
}

export async function createUser({ username, email, full_name, password, role, department, created_by }) {
    if (!VALID_ROLES.includes(role)) throw new Error(`Invalid role. Must be: ${VALID_ROLES.join(', ')}`);
    if (!password || password.length < 8) throw new Error('Password must be at least 8 characters.');

    const { rows } = await pool.query(`
        INSERT INTO portal_users (username, email, full_name, password_hash, role, department, created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING id, username, email, full_name, role, department, is_active, created_at
    `, [username.trim(), email.trim().toLowerCase(), full_name.trim(), hashPassword(password), role, department || '', created_by || 'admin']);
    return rows[0];
}

export async function updateUser(id, { email, full_name, role, department, is_active }) {
    const existing = await getUser(id);
    if (!existing) throw new Error('User not found.');
    if (role && !VALID_ROLES.includes(role)) throw new Error(`Invalid role.`);

    const { rows } = await pool.query(`
        UPDATE portal_users SET
            email       = COALESCE($1, email),
            full_name   = COALESCE($2, full_name),
            role        = COALESCE($3, role),
            department  = COALESCE($4, department),
            is_active   = COALESCE($5, is_active),
            updated_at  = NOW()
        WHERE id = $6
        RETURNING id, username, email, full_name, role, department, is_active, created_at, last_login
    `, [email || null, full_name || null, role || null, department ?? null, is_active ?? null, id]);
    return rows[0];
}

export async function resetPassword(id, newPassword) {
    if (!newPassword || newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
    await pool.query('UPDATE portal_users SET password_hash=$1, updated_at=NOW() WHERE id=$2', [hashPassword(newPassword), id]);
}

export async function toggleUser(id, is_active) {
    const { rows } = await pool.query(
        'UPDATE portal_users SET is_active=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
        [is_active, id]
    );
    return rows[0];
}

export async function deleteUser(id) {
    const existing = await getUser(id);
    if (!existing) throw new Error('User not found.');
    if (existing.username === 'admin') throw new Error('Cannot delete the default admin user.');
    await pool.query('DELETE FROM portal_users WHERE id=$1', [id]);
}

export async function getUserStats() {
    const { rows } = await pool.query(`
        SELECT
            COUNT(*)                                           AS total,
            COUNT(*) FILTER (WHERE is_active = true)          AS active,
            COUNT(*) FILTER (WHERE role = 'admin')            AS admins,
            COUNT(*) FILTER (WHERE role = 'manager')          AS managers,
            COUNT(*) FILTER (WHERE role = 'engineer')         AS engineers,
            COUNT(*) FILTER (WHERE role = 'viewer')           AS viewers,
            COUNT(*) FILTER (WHERE last_login > NOW() - INTERVAL '7 days') AS active_week
        FROM portal_users
    `);
    return rows[0];
}

export async function verifyCredentials(username, password) {
    const { rows } = await pool.query(
        'SELECT id, username, email, full_name, role, is_active FROM portal_users WHERE username=$1 AND password_hash=$2',
        [username, hashPassword(password)]
    );
    const user = rows[0];
    if (!user) return null;
    if (!user.is_active) throw new Error('Account is deactivated. Contact your administrator.');
    await pool.query('UPDATE portal_users SET last_login=NOW() WHERE id=$1', [user.id]);
    return user;
}
