import { useState } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Runbooks.css';

const API = '';

const RUNBOOK_DATA = [
    {
        id: 'rb-001',
        title: 'High CPU Usage on EC2',
        category: 'Compute',
        severity: 'High',
        symptoms: ['CPU > 90%', 'Application slow', 'Timeouts'],
        steps: [
            'Check CloudWatch metrics for CPU utilization',
            'SSH into the instance: ssh -i key.pem ec2-user@<IP>',
            'Run: top -c to identify the process consuming CPU',
            'Check for memory leaks or zombie processes',
            'If application issue → restart service: sudo systemctl restart <service>',
            'If infrastructure issue → consider scaling up instance type',
            'Monitor for 15 minutes post-fix'
        ],
        dashboard: 'https://grafana.company.com/d/ec2-cpu',
        lastUpdated: '2026-03-15'
    },
    {
        id: 'rb-002',
        title: 'Pod CrashLoopBackOff in EKS',
        category: 'Kubernetes',
        severity: 'Critical',
        symptoms: ['Pod restarting', 'CrashLoopBackOff status', 'OOMKilled'],
        steps: [
            'Check pod status: kubectl get pods -n <namespace>',
            'View logs: kubectl logs <pod-name> -n <namespace> --previous',
            'Describe pod: kubectl describe pod <pod-name> -n <namespace>',
            'Check if OOMKilled → increase memory limits in deployment',
            'Check if config error → verify configmaps and secrets',
            'Rollback if recent deployment caused it: kubectl rollout undo deployment/<name>',
            'Verify fix: kubectl get pods -w'
        ],
        dashboard: 'https://grafana.company.com/d/eks-pods',
        lastUpdated: '2026-03-20'
    },
    {
        id: 'rb-003',
        title: 'RDS Database Connection Failures',
        category: 'Database',
        severity: 'High',
        symptoms: ['Connection timeout', 'Too many connections', 'Authentication failure'],
        steps: [
            'Check RDS instance status in AWS Console',
            'Verify security group allows traffic from application subnet',
            'Check current connections: SELECT count(*) FROM pg_stat_activity;',
            'Kill idle connections if needed: SELECT pg_terminate_backend(pid)',
            'Check parameter group for max_connections setting',
            'Verify credentials in application config/secrets',
            'If instance is unresponsive → check for storage full',
            'Consider enabling RDS Proxy for connection pooling'
        ],
        dashboard: 'https://grafana.company.com/d/rds-metrics',
        lastUpdated: '2026-03-10'
    },
    {
        id: 'rb-004',
        title: 'S3 Access Denied Errors',
        category: 'Storage',
        severity: 'Medium',
        symptoms: ['403 Forbidden', 'Access Denied', 'Bucket policy error'],
        steps: [
            'Check bucket policy: aws s3api get-bucket-policy --bucket <name>',
            'Verify IAM role/user permissions',
            'Check if bucket is public or private',
            'Verify KMS key access if bucket uses encryption',
            'Check VPC endpoint policies if accessing from VPC',
            'Test with: aws s3 ls s3://<bucket-name>/ --profile <profile>'
        ],
        dashboard: 'https://console.aws.amazon.com/s3',
        lastUpdated: '2026-02-28'
    },
    {
        id: 'rb-005',
        title: 'DNS Resolution Failure',
        category: 'Networking',
        severity: 'Critical',
        symptoms: ['Name resolution failed', 'NXDOMAIN', 'Service unreachable by name'],
        steps: [
            'Verify DNS record exists: nslookup <domain>',
            'Check Route 53 hosted zone for the record',
            'Verify record type (A/CNAME) and target',
            'Check TTL — recent changes may take time to propagate',
            'Test from different DNS resolver: dig @8.8.8.8 <domain>',
            'If internal DNS → check VPC DHCP options set',
            'Raise networking ticket if DNS infrastructure issue'
        ],
        dashboard: 'https://console.aws.amazon.com/route53',
        lastUpdated: '2026-03-05'
    },
    {
        id: 'rb-006',
        title: 'SSL/TLS Certificate Expiry',
        category: 'Security',
        severity: 'High',
        symptoms: ['Certificate expired', 'NET::ERR_CERT_DATE_INVALID', 'HTTPS not working'],
        steps: [
            'Check certificate expiry: echo | openssl s_client -servername <domain> -connect <domain>:443 | openssl x509 -noout -dates',
            'If using ACM → check auto-renewal status in AWS Certificate Manager',
            'If manual cert → download new cert from CA',
            'Update load balancer / CloudFront with new certificate',
            'Verify renewal: curl -vI https://<domain>',
            'Set up monitoring alert for 30-day pre-expiry notification'
        ],
        dashboard: 'https://console.aws.amazon.com/acm',
        lastUpdated: '2026-03-18'
    }
];

export default function RunbooksPage() {
    const [search, setSearch] = useState('');
    const [selectedRunbook, setSelectedRunbook] = useState(null);
    const [categoryFilter, setCategoryFilter] = useState('All');

    const categories = ['All', ...new Set(RUNBOOK_DATA.map(r => r.category))];

    const filtered = RUNBOOK_DATA.filter(r => {
        const matchesSearch = r.title.toLowerCase().includes(search.toLowerCase()) ||
            r.symptoms.some(s => s.toLowerCase().includes(search.toLowerCase()));
        const matchesCategory = categoryFilter === 'All' || r.category === categoryFilter;
        return matchesSearch && matchesCategory;
    });

    const getSeverityClass = (severity) => {
        const map = { 'Critical': 'severity-critical', 'High': 'severity-high', 'Medium': 'severity-medium', 'Low': 'severity-low' };
        return map[severity] || '';
    };

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">📋 RCA & Runbooks</h1>
                    <p className="page-subtitle">Search incident runbooks and troubleshooting guides</p>
                </div>
            </div>

            {/* Search & Filter */}
            <div className="search-container-3d">
                <div className="search-input-wrap">
                    <span className="search-icon">🔍</span>
                    <input className="search-input-3d" placeholder="Search runbooks by title or symptoms..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
            </div>

            <div className="filter-chips">
                {categories.map(cat => (
                    <button
                        key={cat}
                        className={`filter-chip ${categoryFilter === cat ? 'filter-active' : ''}`}
                        onClick={() => setCategoryFilter(cat)}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Runbook Grid */}
            <div className="runbook-grid">
                {filtered.map(rb => (
                    <div key={rb.id} className={`runbook-card-3d ${selectedRunbook === rb.id ? 'runbook-expanded' : ''}`} onClick={() => setSelectedRunbook(selectedRunbook === rb.id ? null : rb.id)}>
                        <div className="runbook-card-header">
                            <h3 className="runbook-title">{rb.title}</h3>
                            <div className="runbook-badges">
                                <span className={`severity-badge ${getSeverityClass(rb.severity)}`}>{rb.severity}</span>
                                <span className="category-badge">{rb.category}</span>
                            </div>
                        </div>

                        <div className="runbook-symptoms">
                            {rb.symptoms.map((s, i) => (
                                <span key={i} className="symptom-tag">{s}</span>
                            ))}
                        </div>

                        {selectedRunbook === rb.id && (
                            <div className="runbook-expanded-content">
                                <h4>🔧 Resolution Steps</h4>
                                <ol className="runbook-steps">
                                    {rb.steps.map((step, i) => (
                                        <li key={i}>{step}</li>
                                    ))}
                                </ol>
                                <div className="runbook-footer">
                                    <a href={rb.dashboard} target="_blank" rel="noopener noreferrer" className="btn-3d btn-primary-3d btn-sm">
                                        📊 Open Dashboard
                                    </a>
                                    <span className="runbook-updated">Updated: {rb.lastUpdated}</span>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
