import pool from '../../../common/database/db.js';

export async function initRcaTable() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_reports (
                id                        SERIAL PRIMARY KEY,
                incident_id               VARCHAR(50)  NOT NULL DEFAULT '',
                title                     VARCHAR(500) NOT NULL DEFAULT '',
                priority                  VARCHAR(20)  DEFAULT 'Medium',
                severity                  VARCHAR(20)  NOT NULL DEFAULT 'Medium',
                status                    VARCHAR(30)  NOT NULL DEFAULT 'Draft',
                category                  VARCHAR(100) NOT NULL DEFAULT 'Infrastructure',
                environment               VARCHAR(50)  DEFAULT 'Production',
                service_application       TEXT DEFAULT '',
                incident_date             DATE NOT NULL DEFAULT CURRENT_DATE,
                detected_at               TIMESTAMPTZ,
                resolved_at               TIMESTAMPTZ,
                duration_mins             INTEGER DEFAULT 0,
                affected_systems          TEXT DEFAULT '',
                affected_users            INTEGER DEFAULT 0,
                what_happened             TEXT DEFAULT '',
                detection_method          TEXT DEFAULT '',
                customer_impact           TEXT DEFAULT '',
                business_impact           TEXT DEFAULT '',
                timeline_detection        TEXT DEFAULT '',
                timeline_investigation    TEXT DEFAULT '',
                timeline_mitigation       TEXT DEFAULT '',
                timeline_recovery         TEXT DEFAULT '',
                timeline_closure          TEXT DEFAULT '',
                root_cause                TEXT DEFAULT '',
                trigger_event             TEXT DEFAULT '',
                contributing_factors      TEXT DEFAULT '',
                dependency_failure        TEXT DEFAULT '',
                monitoring_gap            TEXT DEFAULT '',
                process_failure           TEXT DEFAULT '',
                methodology               VARCHAR(50)  DEFAULT 'Technical RCA',
                five_whys                 JSONB        DEFAULT '["","","","",""]',
                immediate_actions         TEXT DEFAULT '',
                temporary_workaround      TEXT DEFAULT '',
                permanent_fix             TEXT DEFAULT '',
                recovery_actions          TEXT DEFAULT '',
                corrective_actions        JSONB        DEFAULT '[]',
                monitoring_improvements   TEXT DEFAULT '',
                alert_improvements        TEXT DEFAULT '',
                automation_improvements   TEXT DEFAULT '',
                sop_improvements          TEXT DEFAULT '',
                architecture_improvements TEXT DEFAULT '',
                what_went_well            TEXT DEFAULT '',
                what_failed               TEXT DEFAULT '',
                improvement_areas         TEXT DEFAULT '',
                recommendations           TEXT DEFAULT '',
                reported_by               VARCHAR(255) DEFAULT '',
                assigned_team             VARCHAR(100) DEFAULT '',
                rca_owner                 VARCHAR(255) DEFAULT '',
                reviewer                  VARCHAR(255) DEFAULT '',
                approver                  VARCHAR(255) DEFAULT '',
                submitted_by              VARCHAR(255) DEFAULT '',
                submitted_at              TIMESTAMPTZ,
                approved_by               VARCHAR(255) DEFAULT '',
                approved_at               TIMESTAMPTZ,
                created_at                TIMESTAMPTZ  DEFAULT NOW(),
                updated_at                TIMESTAMPTZ  DEFAULT NOW()
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_comments (
                id         SERIAL PRIMARY KEY,
                rca_id     INTEGER NOT NULL REFERENCES rca_reports(id) ON DELETE CASCADE,
                author     VARCHAR(255) NOT NULL,
                comment    TEXT NOT NULL,
                type       VARCHAR(20) DEFAULT 'comment',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        console.log('[RCA] Tables ready');
    } catch (err) {
        console.error('[RCA] Failed to init tables:', err.message);
    }
}
