import { useState } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/Automation.css';

const API = '';

const SERVICES = [
    {
        id: 's3',
        name: 'S3 Bucket',
        icon: '🪣',
        description: 'Create AWS S3 storage bucket',
        color: '#3b82f6',
        fields: [
            { key: 'bucketName', label: 'Bucket Name', required: true, placeholder: 'my-app-data' },
            { key: 'region', label: 'Region', type: 'select', options: ['ap-south-1', 'us-east-1', 'eu-west-1'] },
            { key: 'environment', label: 'Environment', type: 'select', options: ['DEV', 'UAT', 'PROD'] }
        ]
    },
    {
        id: 'ecr',
        name: 'ECR Repository',
        icon: '📦',
        description: 'Create Docker container registry',
        color: '#8b5cf6',
        fields: [
            { key: 'repoName', label: 'Repository Name', required: true, placeholder: 'my-service' },
            { key: 'environment', label: 'Environment', type: 'select', options: ['DEV', 'UAT', 'PROD'] }
        ]
    },
    {
        id: 'ec2',
        name: 'EC2 Instance',
        icon: '🖥',
        description: 'Provision virtual server',
        color: '#f59e0b',
        fields: [
            { key: 'instanceType', label: 'Instance Type', type: 'select', options: ['t3.micro', 't3.small', 't3.medium', 't3.large', 'm5.large', 'm5.xlarge'] },
            { key: 'os', label: 'Operating System', type: 'select', options: ['Amazon Linux 2', 'Ubuntu 22.04', 'Windows Server 2022', 'RHEL 9'] },
            { key: 'environment', label: 'Environment', type: 'select', options: ['DEV', 'UAT', 'PROD'] },
            { key: 'vpc', label: 'VPC', placeholder: 'vpc-default' }
        ]
    },
    {
        id: 'access',
        name: 'Access Management',
        icon: '🔐',
        description: 'Grant or revoke user access',
        color: '#10b981',
        fields: [
            { key: 'action', label: 'Action', type: 'select', options: ['grant', 'remove'] },
            { key: 'username', label: 'Username', required: true, placeholder: 'john.doe' },
            { key: 'service', label: 'Service/System', required: true, placeholder: 'e.g., JFrog, AWS Console, Jenkins' },
            { key: 'role', label: 'Role', type: 'select', options: ['ReadOnly', 'Developer', 'Admin', 'PowerUser'] }
        ]
    }
];

export default function AutomationPage() {
    const { token } = useAuth();
    const [activeService, setActiveService] = useState(null);
    const [formData, setFormData] = useState({});
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [requests, setRequests] = useState([]);

    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const handleSubmit = async (serviceId) => {
        setLoading(true);
        setResult(null);
        try {
            const res = await fetch(`${API}/api/automation/${serviceId}`, {
                method: 'POST',
                headers,
                body: JSON.stringify(formData)
            });
            const data = await res.json();
            setResult(data);
            loadRequests();
        } catch (err) {
            setResult({ error: err.message });
        } finally {
            setLoading(false);
        }
    };

    const loadRequests = async () => {
        try {
            const res = await fetch(`${API}/api/automation/requests`, { headers });
            const data = await res.json();
            setRequests(data.requests || []);
        } catch (err) {
            console.error('Failed to load requests:', err);
        }
    };

    const selectService = (id) => {
        setActiveService(id);
        setFormData({});
        setResult(null);
    };

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">⚡ AWS Automation</h1>
                    <p className="page-subtitle">Request infrastructure resources with automated provisioning</p>
                </div>
                <button className="btn-3d btn-ghost-3d" onClick={loadRequests}>
                    📋 My Requests
                </button>
            </div>

            {/* Service Cards Grid */}
            <div className="automation-grid">
                {SERVICES.map(svc => (
                    <div
                        key={svc.id}
                        className={`automation-card-3d ${activeService === svc.id ? 'automation-active' : ''}`}
                        onClick={() => selectService(svc.id)}
                        style={{ '--card-accent': svc.color }}
                    >
                        <div className="automation-card-icon">{svc.icon}</div>
                        <h3 className="automation-card-name">{svc.name}</h3>
                        <p className="automation-card-desc">{svc.description}</p>
                    </div>
                ))}
            </div>

            {/* Active Form */}
            {activeService && (
                <div className="card-3d automation-form-card">
                    <h3>
                        {SERVICES.find(s => s.id === activeService)?.icon}{' '}
                        {SERVICES.find(s => s.id === activeService)?.name} — Configuration
                    </h3>
                    <div className="form-grid">
                        {SERVICES.find(s => s.id === activeService)?.fields.map(field => (
                            <div key={field.key} className="form-group">
                                <label>{field.label} {field.required && '*'}</label>
                                {field.type === 'select' ? (
                                    <select
                                        className="input-3d"
                                        value={formData[field.key] || ''}
                                        onChange={e => setFormData({...formData, [field.key]: e.target.value})}
                                    >
                                        <option value="">Select...</option>
                                        {field.options.map(opt => (
                                            <option key={opt} value={opt}>{opt}</option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        className="input-3d"
                                        value={formData[field.key] || ''}
                                        onChange={e => setFormData({...formData, [field.key]: e.target.value})}
                                        placeholder={field.placeholder || ''}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                    <button
                        className="btn-3d btn-primary-3d"
                        onClick={() => handleSubmit(activeService)}
                        disabled={loading}
                    >
                        {loading ? '⏳ Processing...' : '🚀 Submit Request'}
                    </button>

                    {/* Result */}
                    {result && (
                        <div className={`automation-result ${result.error ? 'result-error' : 'result-success'}`}>
                            {result.error ? (
                                <p>❌ {result.error}</p>
                            ) : (
                                <div>
                                    <p className="result-status">✅ {result.status}</p>
                                    <p className="result-message">{result.message}</p>
                                    <div className="result-details">
                                        <span className="result-id">Request ID: {result.requestId}</span>
                                        {result.details && Object.entries(result.details).map(([k, v]) => (
                                            <div key={k} className="result-detail-row">
                                                <span className="detail-key">{k}:</span>
                                                <span className="detail-value">{String(v)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Recent Requests */}
            {requests.length > 0 && (
                <div className="card-3d">
                    <h3 className="card-3d-title">📋 Recent Requests</h3>
                    <div className="table-wrap-3d">
                        <table className="table-3d">
                            <thead>
                                <tr>
                                    <th>Request ID</th>
                                    <th>Service</th>
                                    <th>Action</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                </tr>
                            </thead>
                            <tbody>
                                {requests.map(r => (
                                    <tr key={r.requestId}>
                                        <td><span className="ticket-id-badge">{r.requestId}</span></td>
                                        <td>{r.service}</td>
                                        <td>{r.action}</td>
                                        <td>
                                            <span className={`status-badge-3d ${r.status === 'Provisioned' || r.status === 'Completed' ? 'status-success' : 'status-pending'}`}>
                                                {r.status}
                                            </span>
                                        </td>
                                        <td>{new Date(r.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
