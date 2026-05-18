import pool from '../../../common/database/db.js';
import crypto from 'crypto';

function hashPassword(pw) {
    return crypto.createHash('sha256').update(pw + 'il_salt_2025').digest('hex');
}

export async function initUserTables() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS portal_users (
                id            SERIAL PRIMARY KEY,
                username      VARCHAR(100) UNIQUE NOT NULL,
                email         VARCHAR(255) UNIQUE NOT NULL,
                full_name     VARCHAR(255) NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role          VARCHAR(50)  NOT NULL DEFAULT 'viewer',
                department    VARCHAR(100) DEFAULT '',
                is_active     BOOLEAN      DEFAULT true,
                created_by    VARCHAR(100) DEFAULT 'system',
                created_at    TIMESTAMPTZ  DEFAULT NOW(),
                updated_at    TIMESTAMPTZ  DEFAULT NOW(),
                last_login    TIMESTAMPTZ
            )
        `);

        await pool.query(`
            ALTER TABLE portal_users ADD COLUMN IF NOT EXISTS department VARCHAR(100) DEFAULT ''
        `);

        /* Seed default admin if no users exist */
        const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM portal_users');
        if (parseInt(rows[0].cnt) === 0) {
            const defaultUsers = [
                { username: 'admin',   email: 'admin@icicilombard.com',   full_name: 'IT Administrator', role: 'admin',    department: 'IT Ops',     password: 'Admin@1234'    },
                { username: 'manager', email: 'manager@icicilombard.com', full_name: 'IT Manager',       role: 'manager',  department: 'IT Ops',     password: 'Manager@1234'  },
                { username: 'user',    email: 'user@icicilombard.com',    full_name: 'IT Engineer',      role: 'engineer', department: 'Cloud Ops',  password: 'User@1234'     },
            ];
            for (const u of defaultUsers) {
                await pool.query(`
                    INSERT INTO portal_users (username, email, full_name, password_hash, role, department, created_by)
                    VALUES ($1,$2,$3,$4,$5,$6,'system')
                    ON CONFLICT (username) DO NOTHING
                `, [u.username, u.email, u.full_name, hashPassword(u.password), u.role, u.department]);
            }
            console.log('[Users] Default users seeded');
        }
        console.log('[Users] Table ready');
    } catch (err) {
        console.error('[Users] Failed to init:', err.message);
    }
}

export { hashPassword };
