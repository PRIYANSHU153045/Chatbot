import { useState, useEffect } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import RcaForm from './RcaForm';
import '../styles/Rca.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function RcaDashboard() {
    const { token } = useAuth();
    const [rcas, setRcas] = useState([]);
    const [metrics, setMetrics] = useState({ total: 0, open: 0, closed: 0, critical: 0, pendingApproval: 0, mttrMins: 0, recurring: 0 });
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    
    // View state: 'dashboard' | 'new' | 'edit'
    const [view, setView] = useState('dashboard');
    const [selectedRcaId, setSelectedRcaId] = useState(null);

    const headers = { Authorization: `Bearer ${token}` };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [rcaRes, metricRes] = await Promise.all([
                fetch(`${API}/api/rca`, { headers }),
                fetch(`${API}/api/rca/dashboard`, { headers })
            ]);
            
            if (rcaRes.ok) {
                const data = await rcaRes.json();
                setRcas(data.rcas || []);
            }
            if (metricRes.ok) {
                const mData = await metricRes.json();
                setMetrics(mData);
            }
        } catch (err) {
            console.error('Failed to load RCA data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (view === 'dashboard') {
            fetchData();
        }
    }, [view]);

    const handleCreateNew = () => {
        setSelectedRcaId(null);
        setView('new');
    };

    const handleEdit = (id) => {
        setSelectedRcaId(id);
        setView('edit');
    };

    const handleBack = () => {
        setView('dashboard');
    };

    const getStatusClass = (status) => {
        const map = {
            'Draft': 'status-draft',
            'Pending Approval': 'status-pending',
            'Approved': 'status-approved',
            'Closed': 'status-closed',
            'Rejected': 'status-rejected'
        };
        return map[status] || '';
    };


    const filtered = rcas.filter(r => {
        const matchesSearch = r.title.toLowerCase().includes(search.toLowerCase()) ||
            r.incident_id.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    if (view === 'new' || view === 'edit') {
        return <RcaForm rcaId={selectedRcaId} onBack={handleBack} />;
    }

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">🔍 Root Cause Analysis (RCA)</h1>
                    <p className="page-subtitle">Track, analyze, and prevent incident recurrence</p>
                </div>
                <button className="btn-3d btn-primary-3d" onClick={handleCreateNew}>➕ Create New RCA</button>
            </div>

            {/* Dashboard KPIs */}
            <div className="kb-stats-grid">
                <div className="card-3d stat-card">
                    <div className="stat-value">{metrics.total}</div>
                    <div className="stat-label">Total RCAs</div>
                </div>
                <div className="card-3d stat-card">
                    <div className="stat-value" style={{ color: 'var(--danger)' }}>{metrics.critical}</div>
                    <div className="stat-label">Critical Priority</div>
                </div>
                <div className="card-3d stat-card">
                    <div className="stat-value" style={{ color: 'var(--il-orange)' }}>{metrics.pendingApproval}</div>
                    <div className="stat-label">Pending Approval</div>
                </div>
                <div className="card-3d stat-card">
                    <div className="stat-value" style={{ color: 'var(--success)' }}>{metrics.closed}</div>
                    <div className="stat-label">Resolved / Closed</div>
                </div>
            </div>

            {/* List Section */}
            <div className="card-3d" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px', alignItems: 'center' }}>
                    <h3 style={{ margin: 0 }}>RCA Registry</h3>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <select className="input-3d visible-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ width: '150px' }}>
                            <option value="All">All Statuses</option>
                            <option value="Draft">Draft</option>
                            <option value="Pending Approval">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Closed">Closed</option>
                        </select>
                        <div className="search-input-wrap" style={{ width: '250px' }}>
                            <span className="search-icon">🔍</span>
                            <input className="search-input-3d" placeholder="Search RCA or Incident ID..." value={search} onChange={e => setSearch(e.target.value)} />
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>Loading RCA registry...</div>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table className="rca-registry-table">
                            <thead>
                                <tr>
                                    <th>Incident ID</th>
                                    <th>Title</th>
                                    <th>Category</th>
                                    <th>Severity</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th style={{ textAlign: 'center' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.length === 0 ? (
                                    <tr><td colSpan="7" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)' }}>No RCA records found.</td></tr>
                                ) : (
                                    filtered.map((r, idx) => (
                                        <tr key={r.id}>
                                            <td style={{ fontWeight: 700, color: 'var(--il-orange)', whiteSpace: 'nowrap', fontSize: 13 }}>{r.incident_id}</td>
                                            <td style={{ maxWidth: '280px' }}>
                                                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }} title={r.title}>{r.title}</div>
                                                {r.service_application && <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{r.service_application}</div>}
                                            </td>
                                            <td>
                                                <span className="tag-3d">{r.category}</span>
                                            </td>
                                            <td>
                                                <span className={`tag-3d ${r.severity === 'Critical' ? 'sev-critical' : r.severity === 'High' ? 'sev-high' : 'sev-medium'}`}>{r.severity}</span>
                                            </td>
                                            <td>
                                                <span className={`status-badge-3d ${getStatusClass(r.status)}`}>{r.status}</span>
                                            </td>
                                            <td style={{ whiteSpace: 'nowrap', color: 'var(--text-2)', fontSize: 13 }}>{new Date(r.incident_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                                            <td style={{ textAlign: 'center' }}>
                                                <button className="btn-3d btn-sm" onClick={() => handleEdit(r.id)}>🔍 View</button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
