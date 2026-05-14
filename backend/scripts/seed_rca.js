/**
 * seed_rca.js - Seeds one sample RCA record into the database
 * Run: node backend/scripts/seed_rca.js
 */

import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../.env') });

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false });

const sample = {
    incident_id:            'INC-2026-0042',
    title:                  'Production Database Outage - RDS Connection Exhaustion',
    priority:               'Critical',
    severity:               'Critical',
    category:               'Database',
    environment:            'Production',
    service_application:    'Claims Management Portal',
    incident_date:          '2026-05-07',
    detected_at:            '2026-05-07T14:22:00Z',
    resolved_at:            '2026-05-07T17:45:00Z',
    duration_mins:          203,
    affected_systems:       'RDS PostgreSQL (prod-db-01), Claims API, Payment Gateway',
    affected_users:         1420,
    what_happened:          'The RDS PostgreSQL instance hit its max_connections limit (500) causing all new connection attempts to fail. The Claims Management Portal became completely unavailable for ~3.5 hours affecting 1,420 active users and blocking 89 pending claims.',
    detection_method:       'Monitoring Alert',
    customer_impact:        'Users were unable to submit or check status of insurance claims. 89 in-flight transactions were temporarily suspended. Customer escalations via support were received within 8 minutes of outage start.',
    business_impact:        'Estimated Rs. 4.2 Lakhs in delayed claim processing. SLA breach triggered for 12 enterprise clients. Reputational risk due to social media complaints.',
    timeline_detection:     '14:22 IST - CloudWatch alarm fired for DatabaseConnections > 490',
    timeline_investigation: '14:28 IST - DBA team joined war room. Identified connection pool exhaustion via pg_stat_activity. Found 470 idle connections held by stale application threads.',
    timeline_mitigation:    '15:10 IST - Killed idle connections older than 5 minutes using pg_terminate_backend(). Temporarily reduced connection pool size on app servers from 50 to 10.',
    timeline_recovery:      '16:30 IST - Deployed RDS Proxy to pool connections. Restarted Claims API pods in EKS to flush stale pool.',
    timeline_closure:       '17:45 IST - Full service restored. Monitoring confirmed connections stable at ~120. Pending claims reprocessed. War room closed.',
    root_cause:             'Application connection pool misconfiguration — pool size set to 50 per pod with 11 pods = 550 max connections, exceeding RDS max_connections=500. A spike in claim submissions during the afternoon window triggered all pools to saturate simultaneously.',
    trigger_event:          'Promotional campaign email sent at 14:00 IST caused 3x normal traffic spike to the Claims Portal, exhausting all available DB connections within 22 minutes.',
    contributing_factors:   '1. No RDS Proxy configured to act as connection pool buffer.\n2. Connection limit not reviewed after recent EKS scale-out from 7 to 11 pods.\n3. Alerting threshold set at 490 leaving only 2% headroom.',
    dependency_failure:     'Claims API microservice did not implement connection retry/backoff logic. Failures cascaded to Payment Gateway which also uses the same DB.',
    monitoring_gap:         'No alert existed for idle connection count. Only total connections were monitored. pg_stat_activity analysis was done manually, not automated.',
    process_failure:        'Capacity planning checklist was not updated when EKS pod count increased. Change management review missed the cumulative connection impact.',
    methodology:            '5 Whys',
    five_whys:              JSON.stringify([
        'Why did the service go down? → RDS max_connections limit was reached.',
        'Why was the limit reached? → 11 EKS pods × 50 pool size = 550 connections > 500 limit.',
        'Why was pool size not reduced when pods scaled? → No process to recalculate DB capacity on pod changes.',
        'Why is there no such process? → Connection capacity is not part of the EKS scaling runbook.',
        'Why is it not in the runbook? → Runbook was created before EKS adoption; never updated for DB dependency impacts.'
    ]),
    immediate_actions:      'Killed stale idle DB connections using pg_terminate_backend(). Temporarily reduced per-pod connection pool from 50 to 10 to restore service.',
    temporary_workaround:   'Reduced EKS pod count from 11 to 7 to bring total max connections to 350, well within the 500 limit.',
    permanent_fix:          'Deployed AWS RDS Proxy in front of the RDS instance to handle connection pooling at infrastructure level. Increased RDS instance class to support 1000 connections. Updated max_connections parameter group.',
    recovery_actions:       'Reprocessed 89 suspended claims manually. Sent communication to affected enterprise clients. Published internal post-mortem report within 48 hours.',
    corrective_actions:     JSON.stringify([
        { task: 'Deploy RDS Proxy for Claims DB', owner: 'Cloud Operation', due_date: '2026-05-10', priority: 'Critical', status: 'Completed' },
        { task: 'Add idle connection count alert (threshold: >200)', owner: 'DBA', due_date: '2026-05-12', priority: 'High', status: 'In Progress' },
        { task: 'Update EKS scaling runbook to include DB capacity check', owner: 'DevSecOps', due_date: '2026-05-17', priority: 'High', status: 'Open' },
        { task: 'Implement connection retry/backoff in Claims API', owner: 'AWS Support', due_date: '2026-05-20', priority: 'Medium', status: 'Open' },
        { task: 'Conduct capacity planning review for all production DBs', owner: 'DBA', due_date: '2026-05-24', priority: 'Medium', status: 'Open' }
    ]),
    monitoring_improvements:    'Add CloudWatch alarms for: idle connections > 200, connection wait time > 100ms, and pg_stat_activity long-running queries > 30s.',
    alert_improvements:         'Reduce connection alert threshold from 490 to 400 (80% of limit). Create PagerDuty high-priority alert for DB connectivity failures.',
    automation_improvements:    'Automate connection pool recalculation whenever EKS HPA changes pod count. Script pg_terminate_backend for idle connections older than 10 minutes as a daily job.',
    sop_improvements:           'Update EKS Scaling SOP to mandate DB capacity impact review. Add DB connection budget to the service onboarding checklist.',
    architecture_improvements:  'Mandate RDS Proxy for all production databases. Evaluate PgBouncer as secondary connection pooler. Separate read/write DB endpoints to distribute load.',
    what_went_well:             'War room spun up quickly (within 6 minutes). DBA team diagnosed root cause efficiently using pg_stat_activity. Clear communication to stakeholders throughout the incident.',
    what_failed:                'Detection took 22 minutes after the actual threshold was crossed. No automated connection healing. Runbook did not cover this scenario. Customers found out via errors before internal alert.',
    improvement_areas:          'Proactive capacity planning tied to infrastructure changes. Automated healing runbooks for common DB issues. Better correlation of deployment/scaling events with capacity metrics.',
    recommendations:            '1. Implement Infrastructure-as-Code guardrails that block EKS scale-out if DB connection budget would be exceeded.\n2. Introduce chaos engineering tests for DB connection exhaustion quarterly.\n3. Evaluate service mesh (Istio) for circuit-breaking at the application layer.',
    reported_by:                'Priya Singh',
    assigned_team:              'DBA',
    rca_owner:                  'Rajesh Kumar',
    reviewer:                   'Arjun Reddy',
    approver:                   'Kavitha Menon',
    status:                     'Approved',
    submitted_by:               'Priya Singh'
};

async function seed() {
    try {
        // Ensure tables exist first
        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_reports (
                id SERIAL PRIMARY KEY,
                incident_id VARCHAR(50) NOT NULL DEFAULT '',
                title VARCHAR(500) NOT NULL DEFAULT '',
                priority VARCHAR(20) DEFAULT 'Medium',
                severity VARCHAR(20) NOT NULL DEFAULT 'Medium',
                status VARCHAR(30) NOT NULL DEFAULT 'Draft',
                category VARCHAR(100) NOT NULL DEFAULT 'Infrastructure',
                environment VARCHAR(50) DEFAULT 'Production',
                service_application TEXT DEFAULT '',
                incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
                detected_at TIMESTAMPTZ, resolved_at TIMESTAMPTZ,
                duration_mins INTEGER DEFAULT 0,
                affected_systems TEXT DEFAULT '', affected_users INTEGER DEFAULT 0,
                what_happened TEXT DEFAULT '', detection_method TEXT DEFAULT '',
                customer_impact TEXT DEFAULT '', business_impact TEXT DEFAULT '',
                timeline_detection TEXT DEFAULT '', timeline_investigation TEXT DEFAULT '',
                timeline_mitigation TEXT DEFAULT '', timeline_recovery TEXT DEFAULT '',
                timeline_closure TEXT DEFAULT '',
                root_cause TEXT DEFAULT '', trigger_event TEXT DEFAULT '',
                contributing_factors TEXT DEFAULT '', dependency_failure TEXT DEFAULT '',
                monitoring_gap TEXT DEFAULT '', process_failure TEXT DEFAULT '',
                methodology VARCHAR(50) DEFAULT 'Technical RCA',
                five_whys JSONB DEFAULT '["","","","",""]',
                immediate_actions TEXT DEFAULT '', temporary_workaround TEXT DEFAULT '',
                permanent_fix TEXT DEFAULT '', recovery_actions TEXT DEFAULT '',
                corrective_actions JSONB DEFAULT '[]',
                monitoring_improvements TEXT DEFAULT '', alert_improvements TEXT DEFAULT '',
                automation_improvements TEXT DEFAULT '', sop_improvements TEXT DEFAULT '',
                architecture_improvements TEXT DEFAULT '',
                what_went_well TEXT DEFAULT '', what_failed TEXT DEFAULT '',
                improvement_areas TEXT DEFAULT '', recommendations TEXT DEFAULT '',
                reported_by VARCHAR(255) DEFAULT '', assigned_team VARCHAR(100) DEFAULT '',
                rca_owner VARCHAR(255) DEFAULT '', reviewer VARCHAR(255) DEFAULT '',
                approver VARCHAR(255) DEFAULT '', submitted_by VARCHAR(255) DEFAULT '',
                submitted_at TIMESTAMPTZ, approved_by VARCHAR(255) DEFAULT '',
                approved_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS rca_comments (
                id SERIAL PRIMARY KEY,
                rca_id INTEGER NOT NULL REFERENCES rca_reports(id) ON DELETE CASCADE,
                author VARCHAR(255) NOT NULL,
                comment TEXT NOT NULL,
                type VARCHAR(20) DEFAULT 'comment',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        const cols = Object.keys(sample);
        const vals = Object.values(sample);
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');

        const { rows } = await pool.query(
            `INSERT INTO rca_reports (${cols.join(', ')}, submitted_at, approved_at)
             VALUES (${placeholders}, NOW(), NOW()) RETURNING id`,
            vals
        );
        const rcaId = rows[0].id;
        console.log(`✅ Sample RCA inserted with ID: ${rcaId}`);

        // Add some sample comments
        const comments = [
            { author: 'Priya Singh',   comment: 'RCA drafted and ready for review. All timeline events verified with CloudWatch logs.', type: 'comment' },
            { author: 'Arjun Reddy',   comment: 'Reviewed — root cause analysis is accurate. 5 Whys chain is solid. Corrective actions assigned to correct teams. Recommending approval.', type: 'comment' },
            { author: 'Kavitha Menon', comment: 'RCA has been approved. Excellent documentation. Please ensure all corrective actions are tracked to completion in Jira.', type: 'approval' }
        ];

        for (const c of comments) {
            await pool.query(
                'INSERT INTO rca_comments (rca_id, author, comment, type) VALUES ($1, $2, $3, $4)',
                [rcaId, c.author, c.comment, c.type]
            );
        }
        console.log(`✅ 3 sample comments added.`);
        console.log(`\n🎉 Done! Open the RCA & Runbooks page to view it on the dashboard.`);
    } catch (err) {
        console.error('❌ Seed failed:', err.message);
    } finally {
        await pool.end();
    }
}

seed();
