import pool from '../../../common/database/db.js';
import { ROSTER_SEED_DATA, DEFAULT_TEAMS } from './seed.js';

/* ══════════════════════════════════════════════════════════════
   ROSTER TABLE
   ══════════════════════════════════════════════════════════════ */
export async function initRosterTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS roster (
                id         SERIAL PRIMARY KEY,
                name       VARCHAR(255) NOT NULL,
                team       VARCHAR(100) NOT NULL,
                phone      VARCHAR(50)  DEFAULT '',
                shift      VARCHAR(50)  DEFAULT 'Day (9:15AM-6:15PM)',
                schedule   JSONB        DEFAULT '[]',
                created_at TIMESTAMPTZ  DEFAULT NOW()
            )
        `);

        await pool.query(`
            ALTER TABLE roster ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]'
        `);

        const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM roster');
        if (parseInt(rows[0].cnt) === 0) {
            for (const m of ROSTER_SEED_DATA) {
                await pool.query(
                    'INSERT INTO roster (name, team, phone, shift) VALUES ($1, $2, $3, $4)',
                    [m.name, m.team, m.phone, m.shift]
                );
            }
            console.log(`[Roster] Seeded ${ROSTER_SEED_DATA.length} members`);
        }
        console.log('[Roster] Table ready');
    } catch (err) {
        console.error('[Roster] Failed to init table:', err.message);
    }
}

/* ══════════════════════════════════════════════════════════════
   TEAMS TABLE
   ══════════════════════════════════════════════════════════════ */
export async function initTeamsTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS teams (
                id          SERIAL PRIMARY KEY,
                name        VARCHAR(100) UNIQUE NOT NULL,
                description VARCHAR(255) DEFAULT '',
                is_default  BOOLEAN DEFAULT FALSE,
                created_at  TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        await pool.query(`
            ALTER TABLE teams ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT FALSE
        `);

        for (const name of DEFAULT_TEAMS) {
            await pool.query(
                'INSERT INTO teams (name, is_default) VALUES ($1, TRUE) ON CONFLICT (name) DO NOTHING',
                [name]
            );
        }

        console.log('[Teams] Table ready');
    } catch (err) {
        console.error('[Teams] Failed to init table:', err.message);
    }
}
