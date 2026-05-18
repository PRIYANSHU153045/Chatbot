import pool from '../../../common/database/db.js';
import { DEFAULT_TEAMS as VALID_TEAMS } from '../database/seed.js';
export { initRosterTable } from '../database/schema.js';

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
        [name, team, phone || '', shift || 'Day (9:15AM-6:15PM)', JSON.stringify(schedule || [])]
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
                    (m.shift || 'Day (9:15AM-6:15PM)').trim(),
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
