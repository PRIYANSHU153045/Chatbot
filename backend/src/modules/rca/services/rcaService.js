/**
 * rcaService.js - PostgreSQL-backed RCA management with full industry-standard schema
 */
import pool from '../../../common/database/db.js';

const ALL_FIELDS = [
    'incident_id','title','priority','severity','category','environment','service_application',
    'incident_date','detected_at','resolved_at','duration_mins','affected_systems','affected_users',
    'what_happened','detection_method','customer_impact','business_impact',
    'timeline_detection','timeline_investigation','timeline_mitigation','timeline_recovery','timeline_closure',
    'root_cause','trigger_event','contributing_factors','dependency_failure','monitoring_gap','process_failure',
    'methodology','five_whys','immediate_actions','temporary_workaround','permanent_fix','recovery_actions',
    'corrective_actions','monitoring_improvements','alert_improvements','automation_improvements',
    'sop_improvements','architecture_improvements',
    'what_went_well','what_failed','improvement_areas','recommendations',
    'reported_by','assigned_team','rca_owner','reviewer','approver','status'
];

const JSONB_FIELDS = new Set(['five_whys','corrective_actions']);

export async function initRcaTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_reports (
                id                      SERIAL PRIMARY KEY,
                incident_id             VARCHAR(50)  NOT NULL DEFAULT '',
                title                   VARCHAR(500) NOT NULL DEFAULT '',
                priority                VARCHAR(20)  DEFAULT 'Medium',
                severity                VARCHAR(20)  NOT NULL DEFAULT 'Medium',
                status                  VARCHAR(30)  NOT NULL DEFAULT 'Draft',
                category                VARCHAR(100) NOT NULL DEFAULT 'Infrastructure',
                environment             VARCHAR(50)  DEFAULT 'Production',
                service_application     TEXT DEFAULT '',
                incident_date           DATE NOT NULL DEFAULT CURRENT_DATE,
                detected_at             TIMESTAMPTZ,
                resolved_at             TIMESTAMPTZ,
                duration_mins           INTEGER DEFAULT 0,
                affected_systems        TEXT DEFAULT '',
                affected_users          INTEGER DEFAULT 0,
                what_happened           TEXT DEFAULT '',
                detection_method        TEXT DEFAULT '',
                customer_impact         TEXT DEFAULT '',
                business_impact         TEXT DEFAULT '',
                timeline_detection      TEXT DEFAULT '',
                timeline_investigation  TEXT DEFAULT '',
                timeline_mitigation     TEXT DEFAULT '',
                timeline_recovery       TEXT DEFAULT '',
                timeline_closure        TEXT DEFAULT '',
                root_cause              TEXT DEFAULT '',
                trigger_event           TEXT DEFAULT '',
                contributing_factors    TEXT DEFAULT '',
                dependency_failure      TEXT DEFAULT '',
                monitoring_gap          TEXT DEFAULT '',
                process_failure         TEXT DEFAULT '',
                methodology             VARCHAR(50)  DEFAULT 'Technical RCA',
                five_whys               JSONB        DEFAULT '["","","","",""]',
                immediate_actions       TEXT DEFAULT '',
                temporary_workaround    TEXT DEFAULT '',
                permanent_fix           TEXT DEFAULT '',
                recovery_actions        TEXT DEFAULT '',
                corrective_actions      JSONB        DEFAULT '[]',
                monitoring_improvements TEXT DEFAULT '',
                alert_improvements      TEXT DEFAULT '',
                automation_improvements TEXT DEFAULT '',
                sop_improvements        TEXT DEFAULT '',
                architecture_improvements TEXT DEFAULT '',
                what_went_well          TEXT DEFAULT '',
                what_failed             TEXT DEFAULT '',
                improvement_areas       TEXT DEFAULT '',
                recommendations         TEXT DEFAULT '',
                reported_by             VARCHAR(255) DEFAULT '',
                assigned_team           VARCHAR(100) DEFAULT '',
                rca_owner               VARCHAR(255) DEFAULT '',
                reviewer                VARCHAR(255) DEFAULT '',
                approver                VARCHAR(255) DEFAULT '',
                submitted_by            VARCHAR(255) DEFAULT '',
                submitted_at            TIMESTAMPTZ,
                approved_by             VARCHAR(255) DEFAULT '',
                approved_at             TIMESTAMPTZ,
                created_at              TIMESTAMPTZ  DEFAULT NOW(),
                updated_at              TIMESTAMPTZ  DEFAULT NOW()
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_comments (
                id          SERIAL PRIMARY KEY,
                rca_id      INTEGER NOT NULL REFERENCES rca_reports(id) ON DELETE CASCADE,
                author      VARCHAR(255) NOT NULL,
                comment     TEXT NOT NULL,
                type        VARCHAR(20) DEFAULT 'comment',
                created_at  TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        console.log('[RCA] Tables ready.');
    } catch (err) {
        console.error('[RCA] Failed to init tables:', err.message);
    }
}

export async function getDashboardMetrics() {
    const { rows } = await pool.query(`
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN status NOT IN ('Closed','Rejected') THEN 1 ELSE 0 END) as open_count,
            SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) as closed_count,
            SUM(CASE WHEN severity = 'Critical' THEN 1 ELSE 0 END) as critical_count,
            SUM(CASE WHEN status = 'Pending Approval' THEN 1 ELSE 0 END) as pending_approval,
            AVG(duration_mins) as mttr_mins
        FROM rca_reports
    `);
    const s = rows[0];
    return {
        total: parseInt(s.total) || 0,
        open: parseInt(s.open_count) || 0,
        closed: parseInt(s.closed_count) || 0,
        critical: parseInt(s.critical_count) || 0,
        pendingApproval: parseInt(s.pending_approval) || 0,
        mttrMins: Math.round(parseFloat(s.mttr_mins)) || 0,
        recurring: 0
    };
}

export async function getAllRca({ status, category, severity } = {}) {
    let q = `SELECT r.*, (SELECT COUNT(*) FROM rca_comments c WHERE c.rca_id = r.id) AS comment_count FROM rca_reports r WHERE 1=1`;
    const p = [];
    let i = 1;
    if (status && status !== 'All') { q += ` AND r.status = $${i++}`; p.push(status); }
    if (category && category !== 'All') { q += ` AND r.category = $${i++}`; p.push(category); }
    if (severity && severity !== 'All') { q += ` AND r.severity = $${i++}`; p.push(severity); }
    q += ' ORDER BY r.created_at DESC';
    const { rows } = await pool.query(q, p);
    return rows;
}

export async function getRcaById(id) {
    const { rows } = await pool.query('SELECT * FROM rca_reports WHERE id = $1', [id]);
    return rows[0] || null;
}

export async function createRca(data) {
    const cols = ALL_FIELDS.filter(f => data[f] !== undefined);
    if (!cols.includes('incident_date')) cols.push('incident_date');
    const vals = cols.map(f => JSONB_FIELDS.has(f) ? JSON.stringify(data[f] || (f === 'five_whys' ? ['','','','',''] : [])) : (data[f] ?? ''));
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const { rows } = await pool.query(
        `INSERT INTO rca_reports (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
        vals
    );
    return rows[0];
}

export async function updateRca(id, data) {
    const existing = await getRcaById(id);
    if (!existing) return null;
    const setClauses = [];
    const params = [];
    let idx = 1;
    for (const field of ALL_FIELDS) {
        if (data[field] !== undefined) {
            setClauses.push(`${field} = $${idx++}`);
            params.push(JSONB_FIELDS.has(field) ? JSON.stringify(data[field]) : data[field]);
        }
    }
    if (data.status) { setClauses.push(`status = $${idx++}`); params.push(data.status); }
    setClauses.push(`updated_at = $${idx++}`);
    params.push(new Date());
    params.push(id);
    const { rows } = await pool.query(
        `UPDATE rca_reports SET ${[...new Set(setClauses)].join(', ')} WHERE id = $${idx} RETURNING *`,
        params
    );
    return rows[0];
}

export async function submitRca(id) {
    const { rows } = await pool.query(
        `UPDATE rca_reports SET status='Pending Approval', submitted_at=NOW(), updated_at=NOW() WHERE id=$1 RETURNING *`, [id]);
    return rows[0];
}

export async function approveRca(id, approvedBy) {
    const { rows } = await pool.query(
        `UPDATE rca_reports SET status='Approved', approved_by=$1, approved_at=NOW(), updated_at=NOW() WHERE id=$2 RETURNING *`, [approvedBy, id]);
    return rows[0];
}

export async function rejectRca(id, rejectedBy) {
    const { rows } = await pool.query(
        `UPDATE rca_reports SET status='Rejected', approved_by=$1, updated_at=NOW() WHERE id=$2 RETURNING *`, [rejectedBy, id]);
    return rows[0];
}

export async function deleteRca(id) {
    const result = await pool.query('DELETE FROM rca_reports WHERE id=$1', [id]);
    return result.rowCount > 0;
}

export async function getComments(rcaId) {
    const { rows } = await pool.query('SELECT * FROM rca_comments WHERE rca_id=$1 ORDER BY created_at ASC', [rcaId]);
    return rows;
}

export async function addComment(rcaId, author, comment, type = 'comment') {
    const { rows } = await pool.query(
        'INSERT INTO rca_comments (rca_id, author, comment, type) VALUES ($1,$2,$3,$4) RETURNING *',
        [rcaId, author, comment, type]);
    return rows[0];
}
