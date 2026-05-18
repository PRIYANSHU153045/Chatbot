import pool from '../../../common/database/db.js';

/* ══════════════════════════════════════════════════════════════
   JIRA STRUCTURE SEED
   Seeds 6 projects, 13 issue types, and field sets.
   Runs only once (skips if projects table is non-empty).
   ══════════════════════════════════════════════════════════════ */
export async function seedJiraStructure() {
    const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM jira_projects');
    if (parseInt(rows[0].cnt) > 0) return;

    await pool.query(`
        INSERT INTO jira_projects (jira_key, name, description, project_type) VALUES
        ('INFRA',  'Infrastructure',    'Cloud infra, EC2, EKS, networking',        'software'),
        ('NETW',   'Network',           'VPN, DNS, firewall, load balancer',         'software'),
        ('DBO',    'Database Ops',      'RDS, Postgres, Oracle DB requests',         'software'),
        ('SEC',    'Security',          'IAM, certificates, compliance, GuardDuty',  'software'),
        ('ACCESS', 'Access Management', 'User access, LDAP, SSO, onboarding',        'software'),
        ('CLOUD',  'Cloud Operations',  'AWS cost, quotas, DR, multi-cloud',         'software')
        ON CONFLICT (jira_key) DO NOTHING;
    `);

    await pool.query(`
        INSERT INTO jira_issue_types (project_key, type_id, name, description) VALUES
        ('INFRA','infra-inc', 'Incident',         'Production infra incident needing immediate fix'),
        ('INFRA','infra-cr',  'Change Request',   'Planned infra change (server, config, deployment)'),
        ('INFRA','infra-sr',  'Service Request',  'New resource provisioning (EC2, S3, EKS node)'),
        ('NETW', 'netw-inc',  'Incident',         'Network outage or degradation'),
        ('NETW', 'netw-sr',   'Service Request',  'VPN / firewall / DNS configuration request'),
        ('DBO',  'db-inc',    'Incident',         'Database down, slow queries, connection failures'),
        ('DBO',  'db-cr',     'Change Request',   'Schema change, backup, migration'),
        ('DBO',  'db-sr',     'Service Request',  'New DB provisioning or access request'),
        ('SEC',  'sec-inc',   'Security Incident','Breach, suspicious activity, GuardDuty alert'),
        ('SEC',  'sec-sr',    'Service Request',  'Certificate renewal, IAM role, security scan'),
        ('ACCESS','acc-sr',   'Access Request',   'New user access, password reset, SSO issue'),
        ('CLOUD','cloud-cr',  'Change Request',   'Cloud config, cost optimisation, scaling policy'),
        ('CLOUD','cloud-sr',  'Service Request',  'New cloud resource, quota increase, DR setup')
        ON CONFLICT (project_key, type_id) DO NOTHING;
    `);

    const fields = [
        // INFRA — Incident
        ['INFRA','infra-inc','summary',            'Summary',          'string',   true,  '[]', 'Briefly describe the incident (e.g. "Production EC2 instance down"):', 1],
        ['INFRA','infra-inc','description',        'Description',      'textarea', false, '[]', 'Describe the issue in detail — what happened, when, and which systems are affected:', 2],
        ['INFRA','infra-inc','priority',           'Priority',         'select',   true,  '[{"id":"1","name":"Critical"},{"id":"2","name":"High"},{"id":"3","name":"Medium"},{"id":"4","name":"Low"}]', 'What is the severity of this incident?', 3],
        ['INFRA','infra-inc','customfield_app',    'Application',      'select',   false, '[{"id":"nysa","name":"NYSA"},{"id":"gems","name":"GEMS"},{"id":"payportal","name":"PayPortal"},{"id":"claimsapp","name":"ClaimsApp"},{"id":"general","name":"General / Other"}]', 'Which application or service is affected?', 4],
        ['INFRA','infra-inc','customfield_env',    'Environment',      'select',   true,  '[{"id":"prod","name":"Production"},{"id":"uat","name":"UAT"},{"id":"staging","name":"Staging"},{"id":"dev","name":"Development"}]', 'Which environment is impacted?', 5],
        ['INFRA','infra-inc','customfield_sys',    'Affected Systems', 'string',   false, '[]', 'List the affected servers, services or resource IDs (e.g. i-0abc123):', 6],

        // INFRA — Service Request
        ['INFRA','infra-sr','summary',             'Summary',          'string',   true,  '[]', 'What resource do you need? (e.g. "EC2 t3.large for staging"):', 1],
        ['INFRA','infra-sr','description',         'Description',      'textarea', false, '[]', 'Provide details — instance type, size, purpose, expected cost:', 2],
        ['INFRA','infra-sr','priority',            'Priority',         'select',   true,  '[{"id":"2","name":"High"},{"id":"3","name":"Medium"},{"id":"4","name":"Low"}]', 'What is the priority of this request?', 3],
        ['INFRA','infra-sr','customfield_app',     'Application',      'select',   true,  '[{"id":"nysa","name":"NYSA"},{"id":"gems","name":"GEMS"},{"id":"payportal","name":"PayPortal"},{"id":"claimsapp","name":"ClaimsApp"},{"id":"general","name":"General / Other"}]', 'Which application will use this resource?', 4],
        ['INFRA','infra-sr','customfield_env',     'Environment',      'select',   true,  '[{"id":"prod","name":"Production"},{"id":"uat","name":"UAT"},{"id":"staging","name":"Staging"},{"id":"dev","name":"Development"}]', 'Which environment is this for?', 5],

        // NETW — Incident
        ['NETW','netw-inc','summary',              'Summary',          'string',   true,  '[]', 'Describe the network issue briefly:', 1],
        ['NETW','netw-inc','description',          'Description',      'textarea', false, '[]', 'Which sites, IPs or services are affected? Any error messages?', 2],
        ['NETW','netw-inc','priority',             'Priority',         'select',   true,  '[{"id":"1","name":"Critical"},{"id":"2","name":"High"},{"id":"3","name":"Medium"},{"id":"4","name":"Low"}]', 'Severity of network impact?', 3],
        ['NETW','netw-inc','customfield_component','Component',        'select',   true,  '[{"id":"vpn","name":"VPN"},{"id":"dns","name":"DNS"},{"id":"fw","name":"Firewall"},{"id":"lb","name":"Load Balancer"},{"id":"wan","name":"WAN/Internet"},{"id":"other","name":"Other"}]', 'Which network component is affected?', 4],

        // DBO — Incident
        ['DBO','db-inc','summary',                 'Summary',          'string',   true,  '[]', 'Describe the database issue (e.g. "RDS postgres connection failures"):', 1],
        ['DBO','db-inc','description',             'Description',      'textarea', false, '[]', 'Provide error messages, affected queries, or connection counts:', 2],
        ['DBO','db-inc','priority',                'Priority',         'select',   true,  '[{"id":"1","name":"Critical"},{"id":"2","name":"High"},{"id":"3","name":"Medium"},{"id":"4","name":"Low"}]', 'What is the severity?', 3],
        ['DBO','db-inc','customfield_dbtype',      'DB Type',          'select',   true,  '[{"id":"postgres","name":"PostgreSQL"},{"id":"oracle","name":"Oracle"},{"id":"mysql","name":"MySQL"},{"id":"redis","name":"Redis"},{"id":"mongo","name":"MongoDB"}]', 'What type of database?', 4],
        ['DBO','db-inc','customfield_app',         'Application',      'select',   false, '[{"id":"nysa","name":"NYSA"},{"id":"gems","name":"GEMS"},{"id":"payportal","name":"PayPortal"},{"id":"claimsapp","name":"ClaimsApp"},{"id":"general","name":"General / Other"}]', 'Which application uses this database?', 5],

        // SEC — Incident
        ['SEC','sec-inc','summary',                'Summary',          'string',   true,  '[]', 'Describe the security incident briefly:', 1],
        ['SEC','sec-inc','description',            'Description',      'textarea', true,  '[]', 'Explain what was detected, when, and potential impact:', 2],
        ['SEC','sec-inc','priority',               'Priority',         'select',   true,  '[{"id":"1","name":"Critical"},{"id":"2","name":"High"},{"id":"3","name":"Medium"}]', 'Severity?', 3],
        ['SEC','sec-inc','customfield_type',       'Incident Type',    'select',   true,  '[{"id":"breach","name":"Data Breach"},{"id":"malware","name":"Malware/Ransomware"},{"id":"phishing","name":"Phishing"},{"id":"unauth","name":"Unauthorized Access"},{"id":"ddos","name":"DDoS"},{"id":"other","name":"Other"}]', 'Type of security incident?', 4],

        // ACCESS — Service Request
        ['ACCESS','acc-sr','summary',              'Summary',          'string',   true,  '[]', 'What access do you need? (e.g. "VPN access for new joiner Amit Joshi"):', 1],
        ['ACCESS','acc-sr','description',          'Description',      'textarea', false, '[]', 'Provide user details and what systems/apps access is needed for:', 2],
        ['ACCESS','acc-sr','priority',             'Priority',         'select',   true,  '[{"id":"3","name":"Medium"},{"id":"4","name":"Low"}]', 'Priority?', 3],
        ['ACCESS','acc-sr','customfield_accesstype','Access Type',     'select',   true,  '[{"id":"vpn","name":"VPN"},{"id":"sso","name":"SSO / Login"},{"id":"ldap","name":"LDAP Group"},{"id":"aws","name":"AWS Console"},{"id":"jira","name":"Jira"},{"id":"other","name":"Other"}]', 'What type of access is required?', 4],
    ];

    for (const f of fields) {
        await pool.query(`
            INSERT INTO jira_fields
                (project_key, issue_type_id, field_key, field_name, field_type, is_required, options, ai_question, display_order)
            VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)
            ON CONFLICT (project_key, issue_type_id, field_key) DO NOTHING
        `, f);
    }

    console.log('[Tickets] Jira structure seeded');
}

/* ══════════════════════════════════════════════════════════════
   DEFAULT RULES SEED
   Seeds 6 keyword-triggered rules. Runs only once.
   ══════════════════════════════════════════════════════════════ */
export async function seedDefaultRules() {
    const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM ticket_rules');
    if (parseInt(rows[0].cnt) > 0) return;

    const rules = [
        {
            name: 'Server / Instance Down',
            description: 'Triggered when a production server or EC2 instance is down or unreachable.',
            triggers: ['server down','instance down','ec2 down','not responding','unreachable','crashed','server crash','production down'],
            project_key: 'INFRA', issue_type_id: 'infra-inc', issue_type_name: 'Incident', priority: 'Critical',
            steps: [
                'Ping the instance: ping <IP or hostname>',
                'Check AWS Console → EC2 → Instance State',
                'Try SSHing: ssh -i ~/.ssh/key.pem ec2-user@<IP>',
                'Check CloudWatch for CPU/memory/disk alarms',
                'If unresponsive, stop and restart the instance from AWS Console',
                'Notify affected teams and update status page',
            ],
            recommendation_msg: 'This looks like a critical production incident. I will raise a Critical Incident under the INFRA project.',
        },
        {
            name: 'Database Connection Failure',
            description: 'Triggered for database connectivity issues, slow queries, or connection pool exhaustion.',
            triggers: ['database down','db connection','connection refused','too many connections','rds','postgres','query timeout','db slow','database error'],
            project_key: 'DBO', issue_type_id: 'db-inc', issue_type_name: 'Incident', priority: 'High',
            steps: [
                'Check RDS status in AWS Console',
                'Run: psql -h <host> -U <user> -c "SELECT count(*) FROM pg_stat_activity;"',
                'Check active connections — if maxed, terminate idle ones',
                'Review slow query logs in CloudWatch',
                'Restart connection pool if using PgBouncer or application pool',
                'Check storage — full disk causes connection refusals',
            ],
            recommendation_msg: 'This appears to be a database incident. I will raise a High priority DB Incident ticket.',
        },
        {
            name: 'VPN / Network Issue',
            description: 'Triggered when VPN connectivity or network access is reported as broken.',
            triggers: ['vpn','vpn not working','vpn down','cannot connect','network issue','dns failure','dns not resolving','no internet','connectivity issue','firewall'],
            project_key: 'NETW', issue_type_id: 'netw-inc', issue_type_name: 'Incident', priority: 'High',
            steps: [
                'Disconnect and reconnect VPN client',
                'Try a different VPN server/region if available',
                'Run: nslookup <domain> — check DNS resolution',
                'Run: traceroute <destination> — find where packets drop',
                'Check if the issue is network-wide or specific to one user',
                'Verify firewall rules have not changed recently',
            ],
            recommendation_msg: 'This looks like a network or VPN connectivity issue. I will raise a Network Incident ticket.',
        },
        {
            name: 'New Resource Request',
            description: 'Triggered when a user requests a new cloud resource like EC2, S3, or RDS.',
            triggers: ['need a server','provision','new ec2','new instance','s3 bucket','new database','create rds','need resources','allocate','new environment','staging server'],
            project_key: 'INFRA', issue_type_id: 'infra-sr', issue_type_name: 'Service Request', priority: 'Medium',
            steps: [
                'Identify the exact resource type and size required',
                'Confirm the environment (Production / Staging / Dev)',
                'Estimate monthly cost and get budget approval if needed',
                'Submit this ticket — Cloud Ops will provision within 24-48 hours',
                'You will receive resource details via email once provisioned',
            ],
            recommendation_msg: 'This looks like a resource provisioning request. I will raise a Service Request in the INFRA project.',
        },
        {
            name: 'Access / Permission Request',
            description: 'Triggered when users request access to systems, AWS console, VPN, or applications.',
            triggers: ['need access','grant access','access request','permission','onboarding','new joiner','aws access','console access','jira access','ldap','sso','password reset','account locked'],
            project_key: 'ACCESS', issue_type_id: 'acc-sr', issue_type_name: 'Access Request', priority: 'Medium',
            steps: [
                'Confirm the exact system / application access is needed for',
                'Get manager approval if required by your access policy',
                'Submit this ticket — IAM team will action within 4 working hours',
                'For urgent production access, escalate to your manager to expedite',
            ],
            recommendation_msg: 'This looks like an access or permission request. I will raise an Access Request ticket.',
        },
        {
            name: 'SSL / Certificate Issue',
            description: 'Triggered for expired or invalid SSL/TLS certificate issues.',
            triggers: ['ssl','certificate','cert expired','tls','https not working','invalid certificate','cert error','NET::ERR_CERT'],
            project_key: 'SEC', issue_type_id: 'sec-sr', issue_type_name: 'Service Request', priority: 'High',
            steps: [
                'Check expiry: echo | openssl s_client -connect <domain>:443 2>/dev/null | openssl x509 -noout -dates',
                'Check ACM auto-renewal status in AWS Console',
                'If expired — renew via ACM or your CA immediately',
                'Update load balancer listener with new certificate ARN',
                'Verify HTTPS is restored after update',
            ],
            recommendation_msg: 'This looks like a certificate or SSL issue. I will raise a Security Service Request.',
        },
    ];

    for (const [i, r] of rules.entries()) {
        await pool.query(`
            INSERT INTO ticket_rules
                (name, description, triggers, project_key, issue_type_id, issue_type_name,
                 priority, steps, recommendation_msg, is_active, display_order)
            VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8::jsonb,$9,true,$10)
        `, [
            r.name, r.description, JSON.stringify(r.triggers),
            r.project_key, r.issue_type_id, r.issue_type_name,
            r.priority, JSON.stringify(r.steps), r.recommendation_msg, i,
        ]);
    }
    console.log('[Tickets] Default rules seeded');
}
