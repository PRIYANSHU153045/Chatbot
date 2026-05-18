import pool from '../../../common/database/db.js';
export { initTeamsTable } from '../database/schema.js';

// ── Read ──────────────────────────────────────────────────────────

/** Returns all teams with member counts */
export async function getAllTeams() {
    const { rows } = await pool.query(`
        SELECT t.id, t.name, t.description, t.is_default, t.created_at,
               COUNT(r.id)::int AS member_count
        FROM teams t
        LEFT JOIN roster r ON r.team = t.name
        GROUP BY t.id
        ORDER BY t.is_default DESC, t.name ASC
    `);
    return rows;
}

/** Returns single team + its members */
export async function getTeamWithMembers(id) {
    const { rows: teamRows } = await pool.query(
        'SELECT * FROM teams WHERE id = $1', [id]
    );
    if (!teamRows[0]) return null;

    const { rows: members } = await pool.query(
        'SELECT * FROM roster WHERE team = $1 ORDER BY name', [teamRows[0].name]
    );

    return { ...teamRows[0], members };
}

/** Get team names list (for dropdowns / validation) */
export async function getTeamNames() {
    const { rows } = await pool.query('SELECT name FROM teams ORDER BY name');
    return rows.map(r => r.name);
}

// ── Write ─────────────────────────────────────────────────────────

export async function createTeam(name, description = '') {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Team name is required.');

    const { rows } = await pool.query(`
        INSERT INTO teams (name, description, is_default)
        VALUES ($1, $2, FALSE)
        RETURNING *
    `, [trimmed, description.trim()]);

    console.log(`[Teams] Created: ${trimmed}`);
    return rows[0];
}

export async function updateTeam(id, { name, description }) {
    const { rows: existing } = await pool.query('SELECT * FROM teams WHERE id = $1', [id]);
    if (!existing[0]) throw new Error('Team not found.');

    const oldName    = existing[0].name;
    const newName    = (name || oldName).trim();
    const newDesc    = description !== undefined ? description.trim() : existing[0].description;

    // If name changed, update all roster members on that team too
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const { rows } = await client.query(`
            UPDATE teams SET name = $1, description = $2 WHERE id = $3 RETURNING *
        `, [newName, newDesc, id]);

        if (newName !== oldName) {
            await client.query(
                'UPDATE roster SET team = $1 WHERE team = $2',
                [newName, oldName]
            );
        }

        await client.query('COMMIT');
        console.log(`[Teams] Updated: ${oldName} → ${newName}`);
        return rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function deleteTeam(id) {
    const { rows: existing } = await pool.query('SELECT * FROM teams WHERE id = $1', [id]);
    if (!existing[0]) throw new Error('Team not found.');
    if (existing[0].is_default) throw new Error('Default teams cannot be deleted.');

    // Check if team has members
    const { rows: members } = await pool.query(
        'SELECT COUNT(*) AS cnt FROM roster WHERE team = $1', [existing[0].name]
    );
    if (parseInt(members[0].cnt) > 0) {
        throw new Error(`Cannot delete team "${existing[0].name}" — it still has ${members[0].cnt} member(s). Remove or reassign them first.`);
    }

    await pool.query('DELETE FROM teams WHERE id = $1', [id]);
    console.log(`[Teams] Deleted: ${existing[0].name}`);
    return true;
}
