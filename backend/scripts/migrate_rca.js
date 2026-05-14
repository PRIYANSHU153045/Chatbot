import pool from '../src/common/database/db.js';
import dotenv from 'dotenv';
dotenv.config();

const NEW_COLS = [
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'Medium'`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS environment VARCHAR(50) DEFAULT 'Production'`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS service_application TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS corrective_actions JSONB DEFAULT '[]'`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS what_happened TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS detection_method TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS customer_impact TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS business_impact TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS timeline_detection TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS timeline_investigation TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS timeline_mitigation TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS timeline_recovery TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS timeline_closure TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS trigger_event TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS dependency_failure TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS monitoring_gap TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS process_failure TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS methodology VARCHAR(50) DEFAULT 'Technical RCA'`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS five_whys JSONB DEFAULT '["","","","",""]'`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS temporary_workaround TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS recovery_actions TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS monitoring_improvements TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS alert_improvements TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS automation_improvements TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS sop_improvements TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS architecture_improvements TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS what_went_well TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS what_failed TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS improvement_areas TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS recommendations TEXT DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS reported_by VARCHAR(255) DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS assigned_team VARCHAR(100) DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS rca_owner VARCHAR(255) DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS reviewer VARCHAR(255) DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS approver VARCHAR(255) DEFAULT ''`,
    `ALTER TABLE rca_reports ADD COLUMN IF NOT EXISTS submitted_by VARCHAR(255) DEFAULT ''`,
];

async function migrate() {
    for (const sql of NEW_COLS) {
        try {
            await pool.query(sql);
            const col = sql.match(/COLUMN IF NOT EXISTS (\w+)/)[1];
            console.log(`  ✅ ${col}`);
        } catch (e) {
            console.log(`  ⚠️  skip: ${e.message}`);
        }
    }
    console.log('\n✅ Migration complete!');
    process.exit(0);
}
migrate();
