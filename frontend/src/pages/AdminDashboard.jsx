import { useState, useEffect } from 'react';
import Header from '../components/Header';
import { useAuth } from '../contexts/AuthContext';
import RulesManager from '../components/RulesManager';

const API = ''; // Uses Vite proxy → /api/* goes to localhost:5000

function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function StatusBadge({ ingested }) {
    return (
        <span className={`status-badge ${ingested ? 'status-ingested' : 'status-pending'}`}>
            {ingested ? '✅ Indexed' : '⏳ Pending'}
        </span>
    );
}

export default function AdminDashboard() {
    const { token } = useAuth();
    const [docs, setDocs] = useState([]);
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [ingesting, setIngesting] = useState(false);
    const [message, setMessage] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dragOver, setDragOver] = useState(false);
    const [activeTab, setActiveTab] = useState('sop'); // 'sop' or 'rules'

    const headers = { Authorization: `Bearer ${token}` };

    const fetchDocs = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/documents`, { headers });
            const data = await res.json();
            setDocs(data.documents || []);
        } catch {
            showMsg('Failed to load documents.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchDocs(); }, []);

    const showMsg = (text, type = 'success') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 4000);
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) return;
        const form = new FormData();
        form.append('file', file);
        setUploading(true);
        try {
            const res = await fetch(`${API}/api/documents/upload`, { method: 'POST', headers, body: form });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            showMsg(`✅ "${file.name}" uploaded successfully!`);
            setFile(null);
            fetchDocs();
        } catch (err) {
            showMsg(err.message, 'error');
        } finally {
            setUploading(false);
        }
    };

    const handleIngest = async () => {
        setIngesting(true);
        showMsg('⚙ Running ingestion pipeline... this may take a minute.', 'info');
        try {
            const res = await fetch(`${API}/api/documents/ingest`, { method: 'POST', headers });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            showMsg(`✅ Ingestion complete! ${data.processedFiles} files, ${data.totalChunks} chunks indexed.`);
            fetchDocs();
        } catch (err) {
            showMsg(err.message, 'error');
        } finally {
            setIngesting(false);
        }
    };

    const handleDelete = async (filename) => {
        if (!window.confirm(`Delete "${filename}" and remove all its embeddings?`)) return;
        try {
            const res = await fetch(`${API}/api/documents/${encodeURIComponent(filename)}`, { method: 'DELETE', headers });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            showMsg(`🗑 "${filename}" deleted.`);
            fetchDocs();
        } catch (err) {
            showMsg(err.message, 'error');
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files[0];
        if (dropped) setFile(dropped);
    };

    return (
        <div className="page-layout">
            <Header />
            <main className="admin-main">
                {/* Page title & Tab Switcher */}
                <div className="admin-page-header-container">
                    <div className="admin-page-header">
                        <div>
                            <h2 className="admin-page-title">⚙ Admin Dashboard</h2>
                            <p className="admin-page-sub">Configure chatbot knowledge and automated routing rules</p>
                        </div>
                        {activeTab === 'sop' && (
                            <button
                                className="btn btn-primary btn-ingest"
                                onClick={handleIngest}
                                disabled={ingesting}
                            >
                                {ingesting ? <><span className="btn-spinner-sm" /> Processing...</> : '⚡ Run Ingestion Pipeline'}
                            </button>
                        )}
                    </div>

                    <div className="admin-tabs">
                        <button 
                            className={`tab-btn ${activeTab === 'sop' ? 'active' : ''}`}
                            onClick={() => setActiveTab('sop')}
                        >
                            📂 SOP Knowledge Management
                        </button>
                        <button 
                            className={`tab-btn ${activeTab === 'rules' ? 'active' : ''}`}
                            onClick={() => setActiveTab('rules')}
                        >
                            🤖 Chatbot Rule Engine
                        </button>
                    </div>
                </div>

                {/* Toast */}
                {message && (
                    <div className={`toast toast-${message.type}`}>{message.text}</div>
                )}

                {activeTab === 'sop' ? (
                    <div className="tab-content-fade">
                        <div className="admin-grid">
                            {/* Upload card */}
                            <div className="card upload-card">
                                <h3 className="card-title">📤 Upload SOP Document</h3>
                                <p className="card-sub">Supported: PDF, DOCX, TXT, Markdown (max 20 MB)</p>

                                <form onSubmit={handleUpload}>
                                    <div
                                        className={`drop-zone ${dragOver ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
                                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                                        onDragLeave={() => setDragOver(false)}
                                        onDrop={handleDrop}
                                        onClick={() => document.getElementById('file-input').click()}
                                    >
                                        {file ? (
                                            <>
                                                <span className="drop-icon">📄</span>
                                                <p className="drop-filename">{file.name}</p>
                                                <p className="drop-size">{(file.size / 1024).toFixed(1)} KB</p>
                                            </>
                                        ) : (
                                            <>
                                                <span className="drop-icon">☁</span>
                                                <p className="drop-text">Drag & drop a file here</p>
                                                <p className="drop-or">or click to browse</p>
                                            </>
                                        )}
                                    </div>

                                    <input
                                        id="file-input"
                                        type="file"
                                        accept=".pdf,.docx,.txt,.md"
                                        style={{ display: 'none' }}
                                        onChange={(e) => setFile(e.target.files[0])}
                                    />

                                    <div className="upload-actions">
                                        {file && (
                                            <button type="button" className="btn btn-ghost" onClick={() => setFile(null)}>
                                                ✕ Clear
                                            </button>
                                        )}
                                        <button className="btn btn-primary" type="submit" disabled={!file || uploading}>
                                            {uploading ? <><span className="btn-spinner-sm" /> Uploading...</> : '⬆ Upload File'}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* Stats card */}
                            <div className="card stats-card">
                                <h3 className="card-title">📊 Knowledge Base</h3>
                                <div className="stats-grid">
                                    <div className="stat-item">
                                        <span className="stat-value">{docs.length}</span>
                                        <span className="stat-label">Documents</span>
                                    </div>
                                    <div className="stat-item">
                                        <span className="stat-value">{docs.filter(d => d.ingested).length}</span>
                                        <span className="stat-label">Indexed</span>
                                    </div>
                                    <div className="stat-item">
                                        <span className="stat-value">{docs.reduce((a, d) => a + Number(d.chunks), 0)}</span>
                                        <span className="stat-label">Total Chunks</span>
                                    </div>
                                    <div className="stat-item">
                                        <span className="stat-value">{docs.filter(d => !d.ingested).length}</span>
                                        <span className="stat-label">Pending</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Documents table */}
                        <div className="card docs-card">
                            <div className="docs-header">
                                <h3 className="card-title">📋 Uploaded Documents</h3>
                                <button className="btn btn-ghost btn-sm" onClick={fetchDocs}>🔄 Refresh</button>
                            </div>

                            {loading ? (
                                <div className="table-loading">Loading documents...</div>
                            ) : docs.length === 0 ? (
                                <div className="table-empty">
                                    <span>📭</span>
                                    <p>No documents uploaded yet. Upload your first SOP document above.</p>
                                </div>
                            ) : (
                                <div className="table-wrap">
                                    <table className="docs-table">
                                        <thead>
                                            <tr>
                                                <th>Filename</th>
                                                <th>Status</th>
                                                <th>Chunks</th>
                                                <th>Last Indexed</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {docs.map((doc) => (
                                                <tr key={doc.filename}>
                                                    <td>
                                                        <span className="doc-icon">
                                                            {doc.filename.endsWith('.pdf') ? '📕' :
                                                                doc.filename.endsWith('.docx') ? '📘' :
                                                                    doc.filename.endsWith('.md') ? '📗' : '📄'}
                                                        </span>
                                                        {doc.filename}
                                                    </td>
                                                    <td><StatusBadge ingested={doc.ingested} /></td>
                                                    <td>{doc.chunks || '—'}</td>
                                                    <td>{formatDate(doc.ingestedAt)}</td>
                                                    <td>
                                                        <button
                                                            className="btn btn-danger btn-sm"
                                                            onClick={() => handleDelete(doc.filename)}
                                                        >
                                                            🗑 Delete
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="tab-content-fade">
                        <RulesManager token={token} showMsg={showMsg} />
                    </div>
                )}
            </main>
        </div>
    );
}
