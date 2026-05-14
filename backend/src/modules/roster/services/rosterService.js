/**
 * rosterService.js
 * PostgreSQL-backed roster management service.
 * Auto-creates table + seeds demo data on first run.
 */

import pool from '../../../common/database/db.js';

const VALID_TEAMS = [
    'DBA', 'Cloud Network', 'AWS Support', 'Cloud Operation',
    'EKS Support', 'DevSecOps', 'Azure Support', 'Floor Manager',
    'Dynatrace Team'
];

const SEED_DATA = [
    { name: 'Rajesh Kumar',  team: 'DBA',              phone: '+91 98765 43210', shift: 'Day (9AM-6PM)' },
    { name: 'Priya Singh',   team: 'Cloud Network',    phone: '+91 98765 43211', shift: 'Day (9AM-6PM)' },
    { name: 'Amit Shah',     team: 'Cloud Operation',  phone: '+91 98765 43212', shift: 'Day (9AM-6PM)' },
    { name: 'Sneha Patel',   team: 'AWS Support',      phone: '+91 98765 43213', shift: 'Night (10PM-7AM)' },
    { name: 'Vikram Nair',   team: 'EKS Support',      phone: '+91 98765 43214', shift: 'Day (9AM-6PM)' },
    { name: 'Meera Joshi',   team: 'DBA',              phone: '+91 98765 43215', shift: 'Rotational' },
    { name: 'Arjun Reddy',   team: 'DevSecOps',        phone: '+91 98765 43216', shift: 'Day (9AM-6PM)' },
    { name: 'Kavitha Menon', team: 'Azure Support',    phone: '+91 98765 43217', shift: 'Night (10PM-7AM)' },
];

// ── Auto-initialize Table ────────────────────────────────────────
export async function initRosterTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS roster (
                id          SERIAL PRIMARY KEY,
                name        VARCHAR(255) NOT NULL,
                team        VARCHAR(100) NOT NULL,
                phone       VARCHAR(50)  DEFAULT '',
                shift       VARCHAR(50)  DEFAULT 'Day (9AM-6PM)',
                schedule    JSONB        DEFAULT '[]',
                created_at  TIMESTAMPTZ  DEFAULT NOW()
            )
        `);

        // Force column existence for existing tables
        await pool.query("ALTER TABLE roster ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]';");

        const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM roster');
        if (parseInt(rows[0].cnt) === 0) {
            console.log('[Roster] Seeding demo data...');
            for (const m of SEED_DATA) {
                await pool.query(
                    'INSERT INTO roster (name, team, phone, shift) VALUES ($1, $2, $3, $4)',
                    [m.name, m.team, m.phone, m.shift]
                );
            }
            console.log(`[Roster] Seeded ${SEED_DATA.length} members.`);
        }
        console.log('[Roster] Table ready.');
    } catch (err) {
        console.error('[Roster] Failed to init table:', err.message);
    }
}

// ── CRUD Methods ─────────────────────────────────────────────────

export async function getAll() {
    const { rows } = await pool.query('SELECT * FROM roster ORDER BY team, name');
    return rows;
}

export async function getById(id) {
    const { rows } = await pool.query('SELECT * FROM roster WHERE id = $1', [id]);
    return rows[0] || null;
}

export async function add({ name, team, phone, shift, schedule }) {
    const { rows } = await pool.query(
        'INSERT INTO roster (name, team, phone, shift, schedule) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [name, team, phone || '', shift || 'Day (9AM-6PM)', JSON.stringify(schedule || [])]
    );
    console.log(`[Roster] Added: ${name} (${team})`);
    return rows[0];
}

export async function upsertWithSchedule(name, team, schedule) {
    // Check if exists
    const { rows: existing } = await pool.query(
        'SELECT id, schedule FROM roster WHERE name = $1 AND team = $2',
        [name, team]
    );

    if (existing.length > 0) {
        // Merge or replace? For AI generation, we usually replace the weekly/monthly block.
        // For manual edits, we use updateDateShift.
        // For bulk apply, we'll replace the schedule object for now or merge if needed.
        const { rows } = await pool.query(
            'UPDATE roster SET schedule = $1 WHERE id = $2 RETURNING *',
            [JSON.stringify(schedule), existing[0].id]
        );
        return rows[0];
    } else {
        return await add({ name, team, schedule });
    }
}

/**
 * Update a specific date's shift/leave status
 */
export async function updateDateShift(id, date, data) {
    const existing = await getById(id);
    if (!existing) return null;

    const schedule = existing.schedule || {};
    schedule[date] = { 
        ...schedule[date],
        ...data 
    };

    const { rows } = await pool.query(
        'UPDATE roster SET schedule = $1 WHERE id = $2 RETURNING *',
        [JSON.stringify(schedule), id]
    );
    return rows[0];
}

export async function update(id, data) {
    const existing = await getById(id);
    if (!existing) return null;

    const name     = data.name     ?? existing.name;
    const team     = data.team     ?? existing.team;
    const phone    = data.phone    ?? existing.phone;
    const shift    = data.shift    ?? existing.shift;
    const schedule = data.schedule ?? existing.schedule;

    const { rows } = await pool.query(
        'UPDATE roster SET name=$1, team=$2, phone=$3, shift=$4, schedule=$5 WHERE id=$6 RETURNING *',
        [name, team, phone, shift, JSON.stringify(schedule), id]
    );
    console.log(`[Roster] Updated: ${name}`);
    return rows[0];
}

export async function remove(id) {
    const result = await pool.query('DELETE FROM roster WHERE id = $1', [id]);
    if (result.rowCount === 0) return false;
    console.log(`[Roster] Deleted ID: ${id}`);
    return true;
}

// ── Bulk Import (from Excel parsing) ─────────────────────────────

/**
 * Validate and bulk-insert an array of roster rows.
 * Returns { inserted, errors }.
 */
export async function importBulk(members) {
    const results = { inserted: 0, errors: [] };

    for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const row = i + 2; // Excel row (1-indexed + header)

        // Validate required fields
        if (!m.name || !m.name.trim()) {
            results.errors.push({ row, field: 'Name', message: 'Name is required' });
            continue;
        }
        if (!m.team || !m.team.trim()) {
            results.errors.push({ row, field: 'Team', message: 'Team is required' });
            continue;
        }

        // Validate team against predefined list (case-insensitive)
        const matchedTeam = VALID_TEAMS.find(t => t.toLowerCase() === m.team.trim().toLowerCase());
        if (!matchedTeam) {
            results.errors.push({ row, field: 'Team', message: `Invalid team: "${m.team}". Must be one of: ${VALID_TEAMS.join(', ')}` });
            continue;
        }

        // Validate phone format (optional but if present, basic check)
        if (m.phone && m.phone.trim() && !/^[\d\s\+\-\(\)]+$/.test(m.phone.trim())) {
            results.errors.push({ row, field: 'Phone', message: `Invalid phone format: "${m.phone}"` });
            continue;
        }

        try {
            await pool.query(
                'INSERT INTO roster (name, team, phone, shift, schedule) VALUES ($1, $2, $3, $4, $5)',
                [
                    m.name.trim(),
                    matchedTeam,
                    (m.phone || '').trim(),
                    (m.shift || 'Day (9AM-6PM)').trim(),
                    JSON.stringify(m.schedule || [])
                ]
            );
            results.inserted++;
        } catch (err) {
            results.errors.push({ row, field: 'DB', message: err.message });
        }
    }

    console.log(`[Roster] Bulk import: ${results.inserted} inserted, ${results.errors.length} errors`);
    return results;
}

export { VALID_TEAMS };
