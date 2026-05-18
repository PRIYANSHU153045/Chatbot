import { useState, useRef, useEffect } from 'react';
import '../styles/Runbooks.css';

/* ── Shared app list (localStorage, shared with RCA page) ─── */
const APPS_KEY = 'il_known_apps';
const loadKnownApps = () => {
    try { return JSON.parse(localStorage.getItem(APPS_KEY) || '[]'); } catch { return []; }
};
const saveKnownApps = (list) => localStorage.setItem(APPS_KEY, JSON.stringify(list));

/* ── Category config ─────────────────────────────────────── */
const CATEGORIES = {
    Compute:    { icon: '🖥️',  color: '#3b82f6', glow: 'rgba(59,130,246,0.18)' },
    Kubernetes: { icon: '⚓',   color: '#f59e0b', glow: 'rgba(245,158,11,0.18)' },
    Database:   { icon: '🗄️',  color: '#22c55e', glow: 'rgba(34,197,94,0.18)' },
    Storage:    { icon: '💾',   color: '#a855f7', glow: 'rgba(168,85,247,0.18)' },
    Networking: { icon: '🌐',   color: '#06b6d4', glow: 'rgba(6,182,212,0.18)' },
    Security:   { icon: '🔒',   color: '#ef4444', glow: 'rgba(239,68,68,0.18)' },
    Custom:     { icon: '✏️',   color: '#f05a28', glow: 'rgba(240,90,40,0.18)' },
};

const SEVERITY_CFG = {
    Critical: { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: '🔴', order: 0 },
    High:     { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: '🟠', order: 1 },
    Medium:   { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', icon: '🔵', order: 2 },
    Low:      { color: '#22c55e', bg: 'rgba(34,197,94,0.12)',  icon: '🟢', order: 3 },
};

/* app colour palette — cycles for user-defined apps */
const APP_PALETTE = [
    { color: '#8b5cf6', bg: 'rgba(139,92,246,0.13)'  },
    { color: '#06b6d4', bg: 'rgba(6,182,212,0.13)'   },
    { color: '#f59e0b', bg: 'rgba(245,158,11,0.13)'  },
    { color: '#22c55e', bg: 'rgba(34,197,94,0.13)'   },
    { color: '#ef4444', bg: 'rgba(239,68,68,0.13)'   },
    { color: '#ec4899', bg: 'rgba(236,72,153,0.13)'  },
    { color: '#3b82f6', bg: 'rgba(59,130,246,0.13)'  },
];
const getAppCfg = (app, index = 0) => {
    if (!app || app === 'General' || app === 'All') return { color: '#6b7280', bg: 'rgba(107,114,128,0.13)' };
    const n = APP_PALETTE.length;
    const i = ((index % n) + n) % n; // safe modulo for negative indices
    return APP_PALETTE[i];
};

/* ── Built-in runbook data ───────────────────────────────── */
const BUILTIN_RUNBOOKS = [
    {
        id: 'rb-001', title: 'High CPU Usage on EC2',
        category: 'Compute', severity: 'High', eta: '15–30 min',
        symptoms: ['CPU > 90%', 'Application slow', 'Request timeouts', 'High load average'],
        steps: [
            { text: 'Check CloudWatch CPU metrics over last 1h', cmd: 'aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUUtilization ...' },
            { text: 'SSH into the instance', cmd: 'ssh -i ~/.ssh/key.pem ec2-user@<INSTANCE_IP>' },
            { text: 'Identify top CPU-consuming process', cmd: 'top -c -b -n 1 | head -30' },
            { text: 'Check for zombie processes', cmd: "ps aux | awk '$8==\"Z\"'" },
            { text: 'Restart the offending service', cmd: 'sudo systemctl restart <service-name>' },
            { text: 'Monitor CPU for 15 minutes after fix', cmd: 'watch -n 5 "uptime && top -bn1 | grep Cpu"' },
        ],
        dashboard: 'https://grafana.company.com/d/ec2-cpu',
        application: 'General', lastUpdated: '2026-03-15',
        tags: ['ec2', 'cpu', 'performance', 'scaling'],
    },
    {
        id: 'rb-002', title: 'Pod CrashLoopBackOff in EKS',
        category: 'Kubernetes', severity: 'Critical', eta: '20–45 min',
        symptoms: ['Pod restarting repeatedly', 'CrashLoopBackOff status', 'OOMKilled event'],
        steps: [
            { text: 'List all pods and note crashing ones', cmd: 'kubectl get pods -n <namespace> -o wide' },
            { text: 'View logs from the crashed container', cmd: 'kubectl logs <pod-name> -n <namespace> --previous --tail=100' },
            { text: 'Describe pod for events and resource limits', cmd: 'kubectl describe pod <pod-name> -n <namespace>' },
            { text: 'If OOMKilled — increase memory limits', cmd: 'kubectl edit deployment <name> -n <namespace>' },
            { text: 'Rollback if recent deployment caused issue', cmd: 'kubectl rollout undo deployment/<name> -n <namespace>' },
            { text: 'Watch pods stabilise', cmd: 'kubectl get pods -n <namespace> -w' },
        ],
        dashboard: 'https://grafana.company.com/d/eks-pods',
        application: 'General', lastUpdated: '2026-03-20',
        tags: ['kubernetes', 'eks', 'pods', 'oom'],
    },
    {
        id: 'rb-003', title: 'RDS Database Connection Failures',
        category: 'Database', severity: 'High', eta: '10–25 min',
        symptoms: ['Connection timeout', 'Too many connections', 'Authentication failure'],
        steps: [
            { text: 'Check RDS instance status', cmd: 'aws rds describe-db-instances --db-instance-identifier <name> --query DBInstances[0].DBInstanceStatus' },
            { text: 'Check active connection count', cmd: "psql -h <host> -U <user> -c \"SELECT count(*) FROM pg_stat_activity;\"" },
            { text: 'Terminate idle connections', cmd: "psql -h <host> -U <user> -c \"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state='idle';\"" },
            { text: 'Verify credentials in Secrets Manager', cmd: 'aws secretsmanager get-secret-value --secret-id <secret-name>' },
        ],
        dashboard: 'https://grafana.company.com/d/rds-metrics',
        application: 'General', lastUpdated: '2026-03-10',
        tags: ['rds', 'database', 'connections'],
    },
    {
        id: 'rb-004', title: 'S3 Access Denied Errors',
        category: 'Storage', severity: 'Medium', eta: '10–20 min',
        symptoms: ['403 Forbidden', 'Access Denied', 'Bucket policy error'],
        steps: [
            { text: 'Check the bucket policy', cmd: 'aws s3api get-bucket-policy --bucket <bucket-name> | python3 -m json.tool' },
            { text: 'Simulate IAM permissions', cmd: 'aws iam simulate-principal-policy --policy-source-arn <role-arn> --action-names s3:GetObject ...' },
            { text: 'Test access manually', cmd: 'aws s3 ls s3://<bucket-name>/ --profile <profile>' },
        ],
        dashboard: 'https://console.aws.amazon.com/s3',
        application: 'General', lastUpdated: '2026-02-28',
        tags: ['s3', 'iam', 'permissions'],
    },
    {
        id: 'rb-005', title: 'DNS Resolution Failure',
        category: 'Networking', severity: 'Critical', eta: '15–30 min',
        symptoms: ['Name resolution failed', 'NXDOMAIN', 'Service unreachable by hostname'],
        steps: [
            { text: 'Verify DNS record in Route 53', cmd: 'nslookup <domain>' },
            { text: 'Test against public DNS', cmd: 'dig @8.8.8.8 <domain>' },
            { text: 'Check VPC DHCP options', cmd: 'aws ec2 describe-dhcp-options --dhcp-options-ids <id>' },
            { text: 'Flush local DNS cache', cmd: 'ipconfig /flushdns  # Windows\nsudo dscacheutil -flushcache  # Mac' },
        ],
        dashboard: 'https://console.aws.amazon.com/route53',
        application: 'General', lastUpdated: '2026-03-05',
        tags: ['dns', 'route53', 'networking'],
    },
    {
        id: 'rb-006', title: 'SSL/TLS Certificate Expiry',
        category: 'Security', severity: 'High', eta: '15–40 min',
        symptoms: ['Certificate expired', 'NET::ERR_CERT_DATE_INVALID', 'HTTPS not working'],
        steps: [
            { text: 'Check certificate expiry date', cmd: 'echo | openssl s_client -servername <domain> -connect <domain>:443 2>/dev/null | openssl x509 -noout -dates' },
            { text: 'Check ACM auto-renewal status', cmd: 'aws acm describe-certificate --certificate-arn <arn> --query Certificate.RenewalSummary' },
            { text: 'Update load balancer with new certificate', cmd: 'aws elbv2 modify-listener --listener-arn <arn> --certificates CertificateArn=<new-arn>' },
            { text: 'Verify the new certificate is active', cmd: 'curl -vI https://<domain> 2>&1 | grep -E "expire|issuer"' },
        ],
        dashboard: 'https://console.aws.amazon.com/acm',
        application: 'General', lastUpdated: '2026-03-18',
        tags: ['ssl', 'tls', 'certificate', 'https'],
    },
    {
        id: 'rb-007', title: 'EKS Node Not Ready',
        category: 'Kubernetes', severity: 'Critical', eta: '20–50 min',
        symptoms: ['Node in NotReady state', 'Pods pending on node', 'kubelet not responding'],
        steps: [
            { text: 'List nodes and identify NotReady', cmd: 'kubectl get nodes -o wide' },
            { text: 'Describe the node for events', cmd: 'kubectl describe node <node-name>' },
            { text: 'Check kubelet status on the node', cmd: 'sudo systemctl status kubelet' },
            { text: 'Cordon the node', cmd: 'kubectl cordon <node-name>' },
            { text: 'Drain existing pods', cmd: 'kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data' },
            { text: 'Terminate node via ASG for self-healing', cmd: 'aws ec2 terminate-instances --instance-ids <instance-id>' },
        ],
        dashboard: 'https://grafana.company.com/d/eks-nodes',
        application: 'General', lastUpdated: '2026-03-22',
        tags: ['kubernetes', 'eks', 'node', 'kubelet'],
    },
    {
        id: 'rb-008', title: 'Unauthorized IAM Access Detected',
        category: 'Security', severity: 'Critical', eta: '30–60 min',
        symptoms: ['Unexpected IAM activity', 'Unknown API calls', 'GuardDuty alert'],
        steps: [
            { text: 'Identify the compromised credential via CloudTrail', cmd: 'aws cloudtrail lookup-events --lookup-attributes AttributeKey=Username,AttributeValue=<user>' },
            { text: 'Immediately deactivate the compromised key', cmd: 'aws iam update-access-key --access-key-id <key-id> --status Inactive --user-name <user>' },
            { text: 'Attach emergency Deny policy', cmd: "aws iam put-user-policy --user-name <user> --policy-name EmergencyDeny --policy-document '{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Deny\",\"Action\":\"*\",\"Resource\":\"*\"}]}'" },
            { text: 'Rotate all access keys', cmd: 'aws iam create-access-key --user-name <user>' },
            { text: 'Notify Security team and open SIRT ticket', cmd: '' },
        ],
        dashboard: 'https://console.aws.amazon.com/guardduty',
        application: 'General', lastUpdated: '2026-03-25',
        tags: ['iam', 'security', 'incident', 'guardduty'],
    },
];

/* ── localStorage helpers ────────────────────────────────── */
const STORAGE_KEY = 'il_custom_runbooks';
const loadCustomRunbooks = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
};
const saveCustomRunbooks = (list) => localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

/* ── Blank form ───────────────────────────────────────────── */
const BLANK_RB = {
    title: '', category: 'Compute', severity: 'High', eta: '',
    application: 'General',
    symptoms: [''], steps: [{ text: '', cmd: '' }], tags: '',
};

const isCmd = (step) => step.cmd && step.cmd.trim().length > 0;

/* ── Manage Apps Modal ───────────────────────────────────── */
function ManageAppsModal({ apps, onAdd, onDelete, onClose }) {
    const [input, setInput] = useState('');
    const [error, setError] = useState('');
    const ref = useRef(null);

    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, []);

    const handleAdd = () => {
        const name = input.trim();
        if (!name) { setError('Please enter an application name'); return; }
        if (name.toLowerCase() === 'general') { setError('"General" is a built-in app'); return; }
        if (apps.map(a => a.toLowerCase()).includes(name.toLowerCase())) {
            setError('This application already exists'); return;
        }
        onAdd(name);
        setInput('');
        setError('');
    };

    return (
        <div className="rb-backdrop" style={{ zIndex: 1200 }}>
            <div className="rb-modal" style={{ maxWidth: 480 }} ref={ref} onClick={e => e.stopPropagation()}>
                <div className="rb-modal-header" style={{ borderBottomColor: 'var(--il-orange)' }}>
                    <div className="rb-modal-title-row">
                        <span className="rb-modal-cat-icon">🏢</span>
                        <div>
                            <h2 className="rb-modal-title">Manage Applications</h2>
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-3)' }}>
                                Add or remove apps — they appear in RCA &amp; Runbook forms and filters
                            </p>
                        </div>
                    </div>
                    <button className="rb-modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="rb-modal-body">
                    <div className="ma-app-list">
                        {/* General is always built-in */}
                        <div className="ma-app-item ma-app-item--builtin">
                            <div className="ma-app-left">
                                <span className="ma-app-dot" style={{ background: '#6b7280' }} />
                                <span className="ma-app-name">General</span>
                            </div>
                            <span className="ma-builtin-tag">Built-in · Cannot remove</span>
                        </div>

                        {apps.length === 0 && (
                            <div className="ma-empty-hint">
                                No custom apps yet — add your first one below
                            </div>
                        )}

                        {apps.map((app, i) => {
                            const cfg = getAppCfg(app, i);
                            return (
                                <div key={app} className="ma-app-item">
                                    <div className="ma-app-left">
                                        <span className="ma-app-dot" style={{ background: cfg.color }} />
                                        <span className="ma-app-name">{app}</span>
                                    </div>
                                    <button className="ma-delete-btn" onClick={() => onDelete(app)}>
                                        ✕ Remove
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    {error && <div className="rb-error-banner">⚠️ {error}</div>}

                    <div className="ma-add-row">
                        <input
                            className="rb-input"
                            autoFocus
                            placeholder="New application name, e.g. NYSA, GEMS, PayPortal…"
                            value={input}
                            onChange={e => { setInput(e.target.value); setError(''); }}
                            onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
                        />
                        <button className="rb-btn rb-btn--primary" onClick={handleAdd}>
                            + Add
                        </button>
                    </div>
                </div>

                <div className="rb-modal-footer">
                    <button className="rb-btn rb-btn--ghost" onClick={onClose}>Done</button>
                </div>
            </div>
        </div>
    );
}

/* ── RunbookCard ─────────────────────────────────────────── */
function RunbookCard({ rb, appList, onClick }) {
    const cat    = CATEGORIES[rb.category] || CATEGORIES.Custom;
    const sev    = SEVERITY_CFG[rb.severity] || SEVERITY_CFG.Medium;
    const appIdx = appList.indexOf(rb.application);
    const appCfg = getAppCfg(rb.application, appIdx);
    return (
        <div
            className="rb-card"
            style={{ '--cat-color': cat.color, '--cat-glow': cat.glow }}
            onClick={onClick}
        >
            <div className="rb-card-strip" style={{ background: `linear-gradient(90deg, ${cat.color}, ${cat.color}aa)` }} />
            <div className="rb-card-body">
                <div className="rb-card-top">
                    <div className="rb-card-icon" style={{ background: cat.glow, border: `1px solid ${cat.color}30` }}>
                        {cat.icon}
                    </div>
                    <div className="rb-card-badges">
                        {rb.isCustom && <span className="rb-custom-tag">Mine</span>}
                        {rb.application && rb.application !== 'General' && (
                            <span className="rb-app-badge" style={{ color: appCfg.color, background: appCfg.bg }}>
                                {rb.application}
                            </span>
                        )}
                        <span className="rb-severity" style={{ color: sev.color, background: sev.bg }}>{sev.icon} {rb.severity}</span>
                    </div>
                </div>
                <div className="rb-card-cat" style={{ color: cat.color }}>{cat.icon} {rb.category}</div>
                <h3 className="rb-card-title">{rb.title}</h3>
                <div className="rb-symptoms">
                    {rb.symptoms.filter(Boolean).slice(0, 2).map((s, i) => (
                        <span key={i} className="rb-symptom">{s}</span>
                    ))}
                    {rb.symptoms.filter(Boolean).length > 2 && (
                        <span className="rb-symptom rb-symptom--more">+{rb.symptoms.filter(Boolean).length - 2}</span>
                    )}
                </div>
                <div className="rb-card-footer">
                    <div className="rb-meta">
                        {rb.eta && <><span>⏱ {rb.eta}</span><span>·</span></>}
                        <span>{rb.steps.filter(s => s.text).length} steps</span>
                    </div>
                    <span className="rb-open-hint">View guide →</span>
                </div>
            </div>
        </div>
    );
}

/* ── Detail modal ────────────────────────────────────────── */
function RunbookModal({ rb, onClose, onDelete }) {
    const [copiedIdx, setCopiedIdx] = useState(null);
    const modalRef = useRef(null);
    const cat = CATEGORIES[rb.category] || CATEGORIES.Custom;
    const sev = SEVERITY_CFG[rb.severity] || SEVERITY_CFG.Medium;

    useEffect(() => {
        const h = (e) => { if (modalRef.current && !modalRef.current.contains(e.target)) onClose(); };
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('mousedown', h);
        document.addEventListener('keydown', k);
        return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
    }, []);

    const copy = (cmd, idx) => {
        navigator.clipboard.writeText(cmd).then(() => {
            setCopiedIdx(idx);
            setTimeout(() => setCopiedIdx(null), 2000);
        });
    };

    return (
        <div className="rb-backdrop">
            <div className="rb-modal" ref={modalRef}>
                <div className="rb-modal-header" style={{ borderBottomColor: cat.color }}>
                    <div className="rb-modal-title-row">
                        <span className="rb-modal-cat-icon">{cat.icon}</span>
                        <div>
                            <h2 className="rb-modal-title">{rb.title}</h2>
                            <div className="rb-modal-meta">
                                {rb.isCustom && <span className="rb-custom-tag">My Runbook</span>}
                                <span className="rb-severity" style={{ color: sev.color, background: sev.bg }}>{sev.icon} {rb.severity}</span>
                                <span className="rb-category-badge" style={{ color: cat.color, background: cat.glow }}>{rb.category}</span>
                                {rb.eta && <span className="rb-modal-eta">⏱ {rb.eta}</span>}
                                {rb.lastUpdated && <span className="rb-modal-updated">Updated {rb.lastUpdated}</span>}
                            </div>
                        </div>
                    </div>
                    <button className="rb-modal-close" onClick={onClose}>✕</button>
                </div>
                <div className="rb-modal-body">
                    <div className="rb-modal-section">
                        <h4 className="rb-section-label">⚠️ Symptoms</h4>
                        <div className="rb-symptoms rb-symptoms--modal">
                            {rb.symptoms.filter(Boolean).map((s, i) => <span key={i} className="rb-symptom">{s}</span>)}
                        </div>
                    </div>
                    <div className="rb-modal-section">
                        <h4 className="rb-section-label">🔧 Resolution Steps</h4>
                        <ol className="rb-steps">
                            {rb.steps.filter(s => s.text).map((step, i) => (
                                <li key={i} className="rb-step">
                                    <div className="rb-step-num" style={{ background: cat.glow, color: cat.color }}>{i + 1}</div>
                                    <div className="rb-step-content">
                                        <p className="rb-step-text">{step.text}</p>
                                        {isCmd(step) && (
                                            <div className="rb-cmd-block">
                                                <pre className="rb-cmd">{step.cmd}</pre>
                                                <button
                                                    className={`rb-copy-btn ${copiedIdx === i ? 'rb-copy-btn--done' : ''}`}
                                                    onClick={e => { e.stopPropagation(); copy(step.cmd, i); }}
                                                >
                                                    {copiedIdx === i
                                                        ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12"><polyline points="20 6 9 17 4 12"/></svg>
                                                        : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                                                    }
                                                    {copiedIdx === i ? 'Copied!' : 'Copy'}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                    {rb.tags?.length > 0 && (
                        <div className="rb-modal-section">
                            <h4 className="rb-section-label">🏷️ Tags</h4>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {(typeof rb.tags === 'string' ? rb.tags.split(',').map(t => t.trim()) : rb.tags)
                                    .filter(Boolean)
                                    .map(t => <span key={t} className="rb-tag">#{t}</span>)
                                }
                            </div>
                        </div>
                    )}
                </div>
                <div className="rb-modal-footer">
                    {rb.isCustom && onDelete && (
                        <button className="rb-btn rb-btn--danger" onClick={() => { onDelete(rb.id); onClose(); }}>
                            🗑 Delete Runbook
                        </button>
                    )}
                    <button className="rb-btn rb-btn--ghost" onClick={onClose}>Close</button>
                    {rb.dashboard && (
                        <a className="rb-btn rb-btn--primary" href={rb.dashboard} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                            Open Dashboard
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
}

/* ── Create Runbook Modal ─────────────────────────────────── */
function CreateRunbookModal({ onSave, onClose, appOptions }) {
    const [form, setForm] = useState(BLANK_RB);
    const [error, setError] = useState('');
    const modalRef = useRef(null);

    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, []);

    const setSymptom   = (i, val) => { const s = [...form.symptoms]; s[i] = val; setForm({ ...form, symptoms: s }); };
    const addSymptom   = () => setForm({ ...form, symptoms: [...form.symptoms, ''] });
    const removeSymptom = (i) => setForm({ ...form, symptoms: form.symptoms.filter((_, idx) => idx !== i) });

    const setStep    = (i, key, val) => { const s = [...form.steps]; s[i] = { ...s[i], [key]: val }; setForm({ ...form, steps: s }); };
    const addStep    = () => setForm({ ...form, steps: [...form.steps, { text: '', cmd: '' }] });
    const removeStep = (i) => setForm({ ...form, steps: form.steps.filter((_, idx) => idx !== i) });

    const handleSave = () => {
        if (!form.title.trim()) { setError('Title is required'); return; }
        if (!form.symptoms.some(s => s.trim())) { setError('Add at least one symptom'); return; }
        if (!form.steps.some(s => s.text.trim())) { setError('Add at least one step'); return; }
        const rb = {
            ...form,
            id: `custom-${Date.now()}`,
            isCustom: true,
            lastUpdated: new Date().toISOString().split('T')[0],
            tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        };
        onSave(rb);
        onClose();
    };

    return (
        <div className="rb-backdrop" style={{ zIndex: 1100 }}>
            <div className="rb-modal rb-modal--create" ref={modalRef} onClick={e => e.stopPropagation()}>
                <div className="rb-modal-header" style={{ borderBottomColor: 'var(--il-orange)' }}>
                    <div className="rb-modal-title-row">
                        <span className="rb-modal-cat-icon">✏️</span>
                        <div>
                            <h2 className="rb-modal-title">Write a Runbook</h2>
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-3)' }}>Create a custom incident resolution guide</p>
                        </div>
                    </div>
                    <button className="rb-modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="rb-modal-body">
                    {error && <div className="rb-error-banner">⚠️ {error}</div>}

                    <div className="rb-modal-section">
                        <h4 className="rb-section-label">📋 Basic Info</h4>
                        <div className="rb-create-grid">
                            <div className="rb-field rb-field--full">
                                <label className="rb-label">Title *</label>
                                <input className="rb-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. High Memory Usage on App Server" autoFocus />
                            </div>
                            {/* Application — select from managed list */}
                            <div className="rb-field">
                                <label className="rb-label">Application</label>
                                <select
                                    className="rb-input rb-select"
                                    value={form.application}
                                    onChange={e => setForm({ ...form, application: e.target.value })}
                                >
                                    {appOptions.map(a => <option key={a} value={a}>{a}</option>)}
                                </select>
                            </div>
                            <div className="rb-field">
                                <label className="rb-label">Category</label>
                                <select className="rb-input rb-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                                    {Object.keys(CATEGORIES).filter(c => c !== 'Custom').map(c => <option key={c} value={c}>{CATEGORIES[c].icon} {c}</option>)}
                                </select>
                            </div>
                            <div className="rb-field">
                                <label className="rb-label">Severity</label>
                                <select className="rb-input rb-select" value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>
                                    {Object.keys(SEVERITY_CFG).map(s => <option key={s} value={s}>{SEVERITY_CFG[s].icon} {s}</option>)}
                                </select>
                            </div>
                            <div className="rb-field">
                                <label className="rb-label">Estimated Resolution Time</label>
                                <input className="rb-input" value={form.eta} onChange={e => setForm({ ...form, eta: e.target.value })} placeholder="e.g. 10–20 min" />
                            </div>
                        </div>
                    </div>

                    <div className="rb-modal-section">
                        <div className="rb-section-header">
                            <h4 className="rb-section-label">⚠️ Symptoms *</h4>
                            <button className="rb-add-btn" onClick={addSymptom}>+ Add</button>
                        </div>
                        <div className="rb-list-fields">
                            {form.symptoms.map((s, i) => (
                                <div key={i} className="rb-list-row">
                                    <input className="rb-input" value={s} onChange={e => setSymptom(i, e.target.value)} placeholder={`Symptom ${i + 1}`} />
                                    {form.symptoms.length > 1 && (
                                        <button className="rb-remove-btn" onClick={() => removeSymptom(i)}>✕</button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rb-modal-section">
                        <div className="rb-section-header">
                            <h4 className="rb-section-label">🔧 Resolution Steps *</h4>
                            <button className="rb-add-btn" onClick={addStep}>+ Add Step</button>
                        </div>
                        <div className="rb-steps-create">
                            {form.steps.map((step, i) => (
                                <div key={i} className="rb-step-create">
                                    <div className="rb-step-create-num">{i + 1}</div>
                                    <div className="rb-step-create-fields">
                                        <input className="rb-input" value={step.text} onChange={e => setStep(i, 'text', e.target.value)} placeholder="Step description" />
                                        <input className="rb-input rb-cmd-input" value={step.cmd} onChange={e => setStep(i, 'cmd', e.target.value)} placeholder="Command (optional)" />
                                    </div>
                                    {form.steps.length > 1 && (
                                        <button className="rb-remove-btn" onClick={() => removeStep(i)}>✕</button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="rb-modal-section">
                        <h4 className="rb-section-label">🏷️ Tags</h4>
                        <input className="rb-input" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} placeholder="Comma-separated tags" />
                    </div>
                </div>

                <div className="rb-modal-footer">
                    <button className="rb-btn rb-btn--ghost" onClick={onClose}>Cancel</button>
                    <button className="rb-btn rb-btn--primary" onClick={handleSave}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                        Save Runbook
                    </button>
                </div>
            </div>
        </div>
    );
}

/* ── Main page ───────────────────────────────────────────── */
export default function RunbooksPage() {
    const [search,         setSearch]         = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [appFilter,      setAppFilter]      = useState('All');
    const [selectedRb,     setSelectedRb]     = useState(null);
    const [showCreate,     setShowCreate]     = useState(false);
    const [showManageApps, setShowManageApps] = useState(false);
    const [customRbs,      setCustomRbs]      = useState(loadCustomRunbooks);
    const [persistedApps,  setPersistedApps]  = useState(loadKnownApps);

    const categories  = ['All', ...Object.keys(CATEGORIES).filter(c => c !== 'Custom')];
    const allRunbooks = [...BUILTIN_RUNBOOKS, ...customRbs];

    // Filter chips: All + General + user-defined apps
    const filterApps = ['All', 'General', ...persistedApps];

    // Options for form selects: General + user-defined apps
    const appOptions = ['General', ...persistedApps];

    const filtered = allRunbooks.filter(r => {
        const q    = search.toLowerCase();
        const tags = typeof r.tags === 'string' ? r.tags.split(',') : (r.tags || []);
        const app  = r.application || 'General';

        const matchSearch = !q ||
            r.title.toLowerCase().includes(q) ||
            r.symptoms.some(s => s.toLowerCase().includes(q)) ||
            tags.some(t => t.toLowerCase().includes(q)) ||
            r.category.toLowerCase().includes(q);
        const matchCat = categoryFilter === 'All' || r.category === categoryFilter;
        // Selecting a specific app shows that app's runbooks + General shared ones
        const matchApp = appFilter === 'All'
            || app === appFilter
            || (appFilter !== 'All' && appFilter !== 'General' && app === 'General');
        return matchSearch && matchCat && matchApp;
    }).sort((a, b) => SEVERITY_CFG[a.severity].order - SEVERITY_CFG[b.severity].order);

    const clearFilters = () => { setSearch(''); setCategoryFilter('All'); setAppFilter('All'); };

    const saveCustom = (rb) => {
        const updated = [...customRbs, rb];
        setCustomRbs(updated);
        saveCustomRunbooks(updated);
    };

    const deleteCustom = (id) => {
        const updated = customRbs.filter(r => r.id !== id);
        setCustomRbs(updated);
        saveCustomRunbooks(updated);
    };

    const handleAddApp = (name) => {
        const updated = [...persistedApps, name];
        setPersistedApps(updated);
        saveKnownApps(updated);
    };

    const handleDeleteApp = (name) => {
        const updated = persistedApps.filter(a => a !== name);
        setPersistedApps(updated);
        saveKnownApps(updated);
        if (appFilter === name) setAppFilter('All');
    };

    const critCount = BUILTIN_RUNBOOKS.filter(r => r.severity === 'Critical').length;
    const highCount  = BUILTIN_RUNBOOKS.filter(r => r.severity === 'High').length;

    return (
        <div className="rb-page">
            {/* Header */}
            <div className="rb-header">
                <div className="rb-header-left">
                    <div className="rb-eyebrow"><span className="rb-live-dot" />Incident Response · {allRunbooks.length} Guides</div>
                    <h1 className="rb-title">Incident <span className="rb-accent">Runbooks</span></h1>
                    <p className="rb-subtitle">Step-by-step incident resolution guides with copy-ready commands</p>
                </div>
                <div className="rb-header-right">
                    <div className="rb-stat-pill rb-stat-pill--red"><span>🔴</span> {critCount} Critical</div>
                    <div className="rb-stat-pill rb-stat-pill--orange"><span>🟠</span> {highCount} High</div>
                    <button className="rb-btn rb-btn--ghost rb-btn--manage" onClick={() => setShowManageApps(true)}>
                        🏢 Manage Apps
                    </button>
                    <button className="rb-btn rb-btn--primary" onClick={() => setShowCreate(true)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Write Runbook
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="rb-search-wrap">
                <div className="rb-search">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    <input type="text" placeholder="Search by title, symptom, tag…" value={search} onChange={e => setSearch(e.target.value)} autoComplete="off" />
                    {search && <button className="rb-search-clear" onClick={() => setSearch('')}>✕</button>}
                </div>
                <span className="rb-results-label">
                    {search ? `${filtered.length} result${filtered.length !== 1 ? 's' : ''}` : `${allRunbooks.length} runbooks`}
                </span>
            </div>

            {/* ── App filter bar ───────────────────────── */}
            <div className="rb-app-bar">
                <span className="rb-app-bar-label">App Scope</span>
                {filterApps.map((app, i) => {
                    const cfg    = getAppCfg(app, i);
                    const count  = app === 'All'
                        ? allRunbooks.length
                        : allRunbooks.filter(r => (r.application || 'General') === app).length;
                    const active = appFilter === app;
                    return (
                        <button
                            key={app}
                            className={`rb-app-chip ${active ? 'rb-app-chip--active' : ''}`}
                            style={active ? { borderColor: cfg.color, color: cfg.color, background: cfg.bg } : {}}
                            onClick={() => setAppFilter(app)}
                        >
                            <span className="rb-app-chip-dot" style={{ background: active ? cfg.color : 'rgba(255,255,255,0.2)' }} />
                            {app}
                            <span className="rb-app-chip-count">{count}</span>
                        </button>
                    );
                })}
            </div>

            {/* Category filters */}
            <div className="rb-filters">
                {categories.map(cat => {
                    const cfg  = CATEGORIES[cat];
                    const cnt  = cat === 'All' ? allRunbooks.length : allRunbooks.filter(r => r.category === cat).length;
                    const active = categoryFilter === cat;
                    return (
                        <button
                            key={cat}
                            className={`rb-filter-chip ${active ? 'rb-filter-chip--active' : ''}`}
                            style={active && cfg ? { borderColor: cfg.color, color: cfg.color, background: cfg.glow } : {}}
                            onClick={() => setCategoryFilter(cat)}
                        >
                            {cfg && <span>{cfg.icon}</span>}
                            {cat}
                            <span className="rb-filter-count">{cnt}</span>
                        </button>
                    );
                })}
                {customRbs.length > 0 && (
                    <button
                        className={`rb-filter-chip ${categoryFilter === 'My Runbooks' ? 'rb-filter-chip--active' : ''}`}
                        style={categoryFilter === 'My Runbooks' ? { borderColor: '#f05a28', color: '#f05a28', background: 'rgba(240,90,40,0.12)' } : {}}
                        onClick={() => setCategoryFilter(categoryFilter === 'My Runbooks' ? 'All' : 'My Runbooks')}
                    >
                        ✏️ My Runbooks
                        <span className="rb-filter-count">{customRbs.length}</span>
                    </button>
                )}
            </div>

            {/* Grid */}
            {filtered.length === 0 ? (
                <div className="rb-empty">
                    <div className="rb-empty-icon">🔍</div>
                    <p>No runbooks match your search</p>
                    <button className="rb-btn rb-btn--ghost" onClick={clearFilters}>Clear filters</button>
                </div>
            ) : (
                <div className="rb-grid">
                    {(categoryFilter === 'My Runbooks' ? customRbs : filtered).map(rb => (
                        <RunbookCard
                            key={rb.id}
                            rb={rb}
                            appList={persistedApps}
                            onClick={() => setSelectedRb(rb)}
                        />
                    ))}
                </div>
            )}

            {categoryFilter === 'All' && !search && customRbs.length > 0 && (
                <div className="rb-my-section">
                    <div className="rb-my-header">
                        <div>
                            <h3 className="rb-my-title">✏️ My Runbooks</h3>
                            <p className="rb-my-sub">Custom guides you've written — saved locally</p>
                        </div>
                    </div>
                    <div className="rb-grid">
                        {customRbs.map(rb => (
                            <RunbookCard key={rb.id} rb={rb} appList={persistedApps} onClick={() => setSelectedRb(rb)} />
                        ))}
                    </div>
                </div>
            )}

            {/* Modals */}
            {selectedRb && (
                <RunbookModal
                    rb={selectedRb}
                    onClose={() => setSelectedRb(null)}
                    onDelete={selectedRb.isCustom ? deleteCustom : null}
                />
            )}
            {showCreate && (
                <CreateRunbookModal
                    onSave={saveCustom}
                    onClose={() => setShowCreate(false)}
                    appOptions={appOptions}
                />
            )}
            {showManageApps && (
                <ManageAppsModal
                    apps={persistedApps}
                    onAdd={handleAddApp}
                    onDelete={handleDeleteApp}
                    onClose={() => setShowManageApps(false)}
                />
            )}
        </div>
    );
}
