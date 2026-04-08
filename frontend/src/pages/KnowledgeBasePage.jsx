import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

const API = '';

export default function KnowledgeBasePage() {
    const { token } = useAuth();
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    const headers = { Authorization: `Bearer ${token}` };

    const fetchFiles = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/knowledge/files`, { headers });
            const data = await res.json();
            setFiles(data.files || []);
        } catch (err) {
            console.error('Failed to fetch files:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchFiles(); }, []);

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch(`${API}/api/knowledge/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });
            if (res.ok) {
                fetchFiles();
            }
        } catch (err) {
            console.error('Upload failed:', err);
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleDelete = async (filename) => {
        if (!confirm(`Delete "${filename}" and its vector data?`)) return;
        try {
            await fetch(`${API}/api/knowledge/${encodeURIComponent(filename)}`, {
                method: 'DELETE',
                headers
            });
            fetchFiles();
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };

    const filtered = files.filter(f => 
        f.filename.toLowerCase().includes(search.toLowerCase()) ||
        f.file_type.toLowerCase().includes(search.toLowerCase())
    );

    const formatSize = (bytes) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const mb = k * k;
        if (bytes >= mb) return (bytes / mb).toFixed(2) + ' MB';
        return (bytes / k).toFixed(2) + ' KB';
    };

    return (
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">📚 Knowledge Base (RAG)</h1>
                    <p className="page-subtitle">Manage organization SOPs, Runbooks, and Documentation for AI retrieval</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <div className="search-input-wrap" style={{ width: '250px' }}>
                        <span className="search-icon">🔍</span>
                        <input 
                            className="search-input-3d" 
                            placeholder="Search documents..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <button className="btn-3d btn-primary-3d" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                        {uploading ? '⏳ Ingesting...' : '📤 Upload Doc'}
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleUpload} style={{ display: 'none' }} />
                </div>
            </div>

            {/* Upload Zone / Hero */}
            <div className="card-3d upload-zone-3d" onClick={() => fileInputRef.current?.click()} style={{ padding: '60px', textAlign: 'center', marginBottom: 30, background: 'rgba(240, 90, 40, 0.03)', border: '2px dashed var(--card-border)', cursor: 'pointer', transition: '0.3s' }}>
                <div className="upload-icon-anim" style={{ fontSize: 50, marginBottom: 15 }}>📄✨</div>
                <h2 style={{ color: 'var(--text)', marginBottom: 10 }}>Drag & Drop Documents</h2>
                <p style={{ color: 'var(--text-3)' }}>Supports PDF, XLSX, CSV, and Images for AI training</p>
                {uploading && (
                    <div style={{ marginTop: 20 }}>
                        <div className="progress-bar-3d" style={{ width: '200px', height: '6px', background: 'var(--bg-3)', borderRadius: '10px', margin: '0 auto', overflow: 'hidden' }}>
                            <div className="progress-fill" style={{ width: '60%', height: '100%', background: 'var(--il-orange)', animation: 'pulse 1.5s infinite' }}></div>
                        </div>
                        <p style={{ fontSize: 12, marginTop: 10, color: 'var(--il-orange)' }}>Ingesting document fragments...</p>
                    </div>
                )}
            </div>

            {/* Stats Row */}
            <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: 30 }}>
                <div className="card-3d stat-card" style={{ padding: '20px' }}>
                    <div className="stat-label">Total Files</div>
                    <div className="stat-value">{files.length}</div>
                </div>
                <div className="card-3d stat-card" style={{ padding: '20px' }}>
                    <div className="stat-label">Ingested</div>
                    <div className="stat-value text-success">{files.filter(f => f.status === 'Ingested').length}</div>
                </div>
                <div className="card-3d stat-card" style={{ padding: '20px' }}>
                    <div className="stat-label">Pending</div>
                    <div className="stat-value text-warning">{files.filter(f => f.status !== 'Ingested').length}</div>
                </div>
                <div className="card-3d stat-card" style={{ padding: '20px' }}>
                    <div className="stat-label">Knowledge Size</div>
                    <div className="stat-value">{formatSize(files.reduce((acc, f) => acc + (parseInt(f.file_size) || 0), 0))}</div>
                </div>
            </div>

            {/* Ingestion Table */}
            <div className="card-3d">
                <h3 style={{ marginBottom: 20, color: 'var(--text)' }}>📂 Ingestion Management</h3>
                
                {loading ? (
                    <div className="loading-state">Loading documents...</div>
                ) : filtered.length === 0 ? (
                    <div className="empty-state-3d">
                        <span style={{ fontSize: 40 }}>📭</span>
                        <p>No documents found. Start by uploading an SOP or Runbook.</p>
                    </div>
                ) : (
                    <div className="table-wrap-3d">
                        <table className="table-3d">
                            <thead>
                                <tr>
                                    <th>File Name</th>
                                    <th>Type</th>
                                    <th>Size</th>
                                    <th>Status</th>
                                    <th>Uploaded At</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map(f => (
                                    <tr key={f.id}>
                                        <td style={{ fontWeight: 600 }}>{f.filename}</td>
                                        <td>
                                            <span className="tag-3d" style={{ background: 'var(--bg-3)', opacity: 0.8 }}>
                                                {f.file_type.split('/')[1]?.toUpperCase() || f.file_type}
                                            </span>
                                        </td>
                                        <td style={{ color: 'var(--text-3)' }}>{formatSize(f.file_size)}</td>
                                        <td>
                                            <span className={`status-badge ${f.status === 'Ingested' ? 'working-day' : 'off'}`} style={{ padding: '4px 10px', fontSize: '10px' }}>
                                                {f.status === 'Ingested' ? '✅ Ingested' : '⏳ ' + f.status}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: 13, color: 'var(--text-3)' }}>
                                            {new Date(f.created_at).toLocaleString()}
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button className="btn-3d btn-ghost-3d btn-sm" title="Re-ingest 🔄">🔄</button>
                                                <button className="btn-3d btn-danger-3d btn-sm" onClick={() => handleDelete(f.filename)} title="Remove 🗑">🗑</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
