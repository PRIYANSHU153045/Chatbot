import { useState, useEffect } from 'react';
import Header from '../../../common/components/Header';
import { useAuth } from '../../auth/contexts/AuthContext';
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
        <div className="page-content">
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">⚙ Admin Dashboard</h1>
                    <p className="page-subtitle">Configure chatbot knowledge and automated routing rules</p>
                </div>
                {activeTab === 'sop' && (
                    <button
                        className="btn-3d btn-primary-3d"
                        onClick={handleIngest}
                        disabled={ingesting}
                    >
                        {ingesting ? '⏳ Processing...' : '⚡ Run Ingestion Pipeline'}
                    </button>
                )}
            </div>

            <div className="card-3d mb-8 p-1.5 flex gap-2 w-fit bg-white/5 backdrop-blur-2xl rounded-2xl border border-white/5">
                <button 
                    className={`px-8 py-3 rounded-xl text-sm font-bold transition-all duration-300 flex items-center gap-2 ${activeTab === 'sop' ? 'bg-il-orange text-white shadow-[0_0_20px_rgba(240,90,40,0.4)]' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                    onClick={() => setActiveTab('sop')}
                >
                    <span className="text-base">📂</span> SOP Knowledge Management
                </button>
                <button 
                    className={`px-8 py-3 rounded-xl text-sm font-bold transition-all duration-300 flex items-center gap-2 ${activeTab === 'rules' ? 'bg-il-orange text-white shadow-[0_0_20px_rgba(240,90,40,0.4)]' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                    onClick={() => setActiveTab('rules')}
                >
                    <span className="text-base">🤖</span> Chatbot Rule Engine
                </button>
            </div>

            {message && (
                <div className={`toast-3d toast-${message.type} animate-bounce-in`}>{message.text}</div>
            )}

            {activeTab === 'sop' ? (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                        {/* Upload card */}
                        <div className="card-3d p-8">
                            <h3 className="text-lg font-bold mb-2">📤 SOP Knowledge Ingestion</h3>
                            <p className="text-sm text-white/50 mb-6">Drop your standard operating procedures here for AI indexing</p>

                            <form onSubmit={handleUpload}>
                                <div
                                    className={`upload-zone-3d group ${dragOver ? 'upload-zone-active' : ''}`}
                                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                                    onDragLeave={() => setDragOver(false)}
                                    onDrop={handleDrop}
                                    onClick={() => document.getElementById('file-input').click()}
                                >
                                    {file ? (
                                        <div className="flex flex-col items-center animate-in zoom-in duration-300">
                                            <span className="upload-icon-anim">📄</span>
                                            <p className="font-bold text-white/90 text-lg mt-2">{file.name}</p>
                                            <p className="text-xs text-il-orange font-bold uppercase tracking-widest">Ready to Ingest</p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center opacity-60 group-hover:opacity-100 transition-opacity">
                                            <span className="upload-icon-anim">☁️</span>
                                            <p className="font-bold text-white mt-4">Drag & drop SOP file</p>
                                            <p className="text-xs text-white/40 mt-1">or click to explore files</p>
                                        </div>
                                    )}
                                </div>

                                <input
                                    id="file-input"
                                    type="file"
                                    accept=".pdf,.docx,.txt,.md"
                                    style={{ display: 'none' }}
                                    onChange={(e) => setFile(e.target.files[0])}
                                />

                                <div className="flex justify-end gap-4 mt-8">
                                    {file && (
                                        <button type="button" className="btn-3d btn-ghost-3d px-6" onClick={() => setFile(null)}>
                                            ✕ Cancel
                                        </button>
                                    )}
                                    <button className="btn-upload-premium" type="submit" disabled={!file || uploading}>
                                        {uploading ? (
                                            <>⏳ Processing Fragments...</>
                                        ) : (
                                            <>
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>
                                                Start Ingestion
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>

                        {/* Stats card */}
                        <div className="card-3d p-8">
                            <h3 className="text-lg font-bold mb-6">📊 Knowledge Base</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                                    <span className="block text-2xl font-bold text-white mb-1">{docs.length}</span>
                                    <span className="text-xs font-bold text-white/30 uppercase tracking-wider">Documents</span>
                                </div>
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                                    <span className="block text-2xl font-bold text-success mb-1">{docs.filter(d => d.ingested).length}</span>
                                    <span className="text-xs font-bold text-white/30 uppercase tracking-wider">Indexed</span>
                                </div>
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                                    <span className="block text-2xl font-bold text-white mb-1">{docs.reduce((a, d) => a + Number(d.chunks), 0)}</span>
                                    <span className="text-xs font-bold text-white/30 uppercase tracking-wider">Total Chunks</span>
                                </div>
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                                    <span className="block text-2xl font-bold text-warning mb-1">{docs.filter(d => !d.ingested).length}</span>
                                    <span className="text-xs font-bold text-white/30 uppercase tracking-wider">Pending</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Documents table */}
                    <div className="card-3d p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold">📋 Uploaded Documents</h3>
                            <button className="btn-3d btn-ghost-3d px-4 py-2 text-xs" onClick={fetchDocs}>🔄 Refresh</button>
                        </div>

                        {loading ? (
                            <div className="py-12 text-center text-white/30 italic">Loading documents...</div>
                        ) : docs.length === 0 ? (
                            <div className="py-16 text-center bg-white/5 rounded-2xl border border-dashed border-white/10">
                                <span className="text-4xl mb-4 block">📭</span>
                                <p className="text-white/50">No documents uploaded yet. Upload your first SOP document above.</p>
                            </div>
                        ) : (
                            <div className="table-wrap-3d">
                                <table className="table-3d">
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
                                                <td className="font-semibold text-white/90">
                                                    <span className="mr-3">
                                                        {doc.filename.endsWith('.pdf') ? '📕' :
                                                            doc.filename.endsWith('.docx') ? '📘' :
                                                                doc.filename.endsWith('.md') ? '📗' : '📄'}
                                                    </span>
                                                    {doc.filename}
                                                </td>
                                                <td><StatusBadge ingested={doc.ingested} /></td>
                                                <td className="font-mono text-xs">{doc.chunks || '—'}</td>
                                                <td className="text-xs text-white/50">{formatDate(doc.ingestedAt)}</td>
                                                <td>
                                                    <button
                                                        className="btn-3d btn-danger-3d px-4 py-1.5 text-xs"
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
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <RulesManager token={token} showMsg={showMsg} />
                </div>
            )}
        </div>
    );
}
