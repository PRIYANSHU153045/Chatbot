import pool from '../../../common/database/db.js';
export { initTicketTables } from '../database/schema.js';

/* ══════════════════════════════════════════════════════════════
   DRAFT CRUD
   ══════════════════════════════════════════════════════════════ */

export async function createDraft(sessionId) {
    const { rows } = await pool.query(`
        INSERT INTO ticket_drafts (session_id, status, conversation, collected_fields, pending_field_keys)
        VALUES ($1, 'selecting_project', '[]', '{}', '[]')
        ON CONFLICT (session_id)
        DO UPDATE SET status='selecting_project', collected_fields='{}',
                      pending_field_keys='[]', current_field_key=null,
                      project_key=null, issue_type_id=null, issue_type_name=null,
                      jira_ticket_key=null, jira_ticket_url=null,
                      conversation='[]', updated_at=NOW()
        RETURNING *
    `, [sessionId]);
    return rows[0];
}

export async function getDraft(sessionId) {
    const { rows } = await pool.query(
        'SELECT * FROM ticket_drafts WHERE session_id=$1',
        [sessionId]
    );
    return rows[0] || null;
}

export async function updateDraft(sessionId, fields) {
    const sets   = [];
    const values = [];
    let   idx    = 1;
    for (const [k, v] of Object.entries(fields)) {
        sets.push(`${k} = $${idx++}`);
        values.push(typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
    }
    sets.push(`updated_at = NOW()`);
    values.push(sessionId);
    await pool.query(
        `UPDATE ticket_drafts SET ${sets.join(', ')} WHERE session_id = $${idx}`,
        values
    );
}

/* ── Project / type / field queries ──────────────────────────── */

export async function getProjects() {
    const { rows } = await pool.query('SELECT * FROM jira_projects ORDER BY name');
    return rows;
}

export async function getIssueTypes(projectKey) {
    const { rows } = await pool.query(
        'SELECT * FROM jira_issue_types WHERE project_key=$1 ORDER BY name',
        [projectKey]
    );
    return rows;
}

export async function getFields(projectKey, issueTypeId) {
    const { rows } = await pool.query(
        `SELECT * FROM jira_fields
         WHERE project_key=$1 AND issue_type_id=$2
         ORDER BY is_required DESC, display_order ASC`,
        [projectKey, issueTypeId]
    );
    return rows;
}

export async function getFieldByKey(projectKey, issueTypeId, fieldKey) {
    const { rows } = await pool.query(
        `SELECT * FROM jira_fields
         WHERE project_key=$1 AND issue_type_id=$2 AND field_key=$3`,
        [projectKey, issueTypeId, fieldKey]
    );
    return rows[0] || null;
}

/* ── Ticket log ──────────────────────────────────────────────── */

export async function logTicket({ ticketKey, projectKey, issueType, summary, priority, fields, jiraUrl, draftId, createdBy }) {
    await pool.query(`
        INSERT INTO jira_tickets_log
            (ticket_key, project_key, issue_type, summary, priority, fields_json, jira_url, draft_id, created_by)
        VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)
    `, [ticketKey, projectKey, issueType, summary, priority, JSON.stringify(fields), jiraUrl, draftId, createdBy || 'bot']);
}

export async function getTicketStats() {
    const { rows } = await pool.query(`
        SELECT
            COUNT(*)                                                     AS total,
            COUNT(*) FILTER (WHERE status='Open')                        AS open,
            COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)      AS today,
            COUNT(*) FILTER (WHERE created_by='bot')                     AS by_bot,
            MODE() WITHIN GROUP (ORDER BY project_key)                   AS top_project
        FROM jira_tickets_log
    `);
    return rows[0];
}

export async function listTicketLog(limit = 50) {
    const { rows } = await pool.query(
        'SELECT * FROM jira_tickets_log ORDER BY created_at DESC LIMIT $1',
        [limit]
    );
    return rows;
}

/* ══════════════════════════════════════════════════════════════
   RULES ENGINE — CRUD + MATCHING
   ══════════════════════════════════════════════════════════════ */
export async function getRules() {
    const { rows } = await pool.query('SELECT * FROM ticket_rules ORDER BY display_order, id');
    return rows;
}

export async function getRuleById(id) {
    const { rows } = await pool.query(
        'SELECT * FROM ticket_rules WHERE id=$1', [parseInt(id)]
    );
    return rows[0] || null;
}

export async function createRule(data) {
    const { rows } = await pool.query(`
        INSERT INTO ticket_rules
            (name, description, triggers, project_key, issue_type_id, issue_type_name,
             priority, pre_filled_fields, steps, recommendation_msg, is_active, display_order)
        VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12)
        RETURNING *
    `, [
        data.name, data.description || '',
        JSON.stringify(data.triggers || []),
        data.project_key || '', data.issue_type_id || '', data.issue_type_name || '',
        data.priority || 'Medium',
        JSON.stringify(data.pre_filled_fields || {}),
        JSON.stringify(data.steps || []),
        data.recommendation_msg || '',
        data.is_active !== false,
        data.display_order || 0,
    ]);
    return rows[0];
}

export async function updateRule(id, data) {
    const { rows } = await pool.query(`
        UPDATE ticket_rules SET
            name=$1, description=$2, triggers=$3::jsonb, project_key=$4,
            issue_type_id=$5, issue_type_name=$6, priority=$7,
            pre_filled_fields=$8::jsonb, steps=$9::jsonb,
            recommendation_msg=$10, is_active=$11, display_order=$12,
            updated_at=NOW()
        WHERE id=$13
        RETURNING *
    `, [
        data.name, data.description || '',
        JSON.stringify(data.triggers || []),
        data.project_key || '', data.issue_type_id || '', data.issue_type_name || '',
        data.priority || 'Medium',
        JSON.stringify(data.pre_filled_fields || {}),
        JSON.stringify(data.steps || []),
        data.recommendation_msg || '',
        data.is_active !== false,
        data.display_order || 0,
        id,
    ]);
    return rows[0];
}

export async function deleteRule(id) {
    await pool.query('DELETE FROM ticket_rules WHERE id=$1', [id]);
}

export async function toggleRule(id, isActive) {
    const { rows } = await pool.query(
        'UPDATE ticket_rules SET is_active=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
        [isActive, id]
    );
    return rows[0];
}

/**
 * Match user message against active rules.
 * Returns the first matching rule, or null.
 */
export async function matchRule(text) {
    if (!text) return null;
    const lower    = text.toLowerCase();
    const { rows } = await pool.query(
        'SELECT * FROM ticket_rules WHERE is_active=true ORDER BY display_order, id'
    );
    for (const rule of rows) {
        const triggers = Array.isArray(rule.triggers) ? rule.triggers : [];
        if (triggers.some(t => lower.includes(t.toLowerCase()))) {
            return rule;
        }
    }
    return null;
}

