import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/KnowledgeBase.css';

const API = '';

export default function KnowledgeBasePage() {
    const { token } = useAuth();
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [uploading, setUploading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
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

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file && fileInputRef.current) {
            const dt = new DataTransfer();
            dt.items.add(file);
            fileInputRef.current.files = dt.files;
            fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }));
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

    const statCards = [
        { label: 'Total Files', value: files.length, icon: '📁', colorClass: '' },
        { label: 'Ingested', value: files.filter(f => f.status === 'Ingested').length, icon: '✅', colorClass: 'text-success' },
        { label: 'Pending', value: files.filter(f => f.status !== 'Ingested').length, icon: '⏳', colorClass: 'text-warning' },
        { label: 'Knowledge Size', value: formatSize(files.reduce((acc, f) => acc + (parseInt(f.file_size) || 0), 0)), icon: '💾', colorClass: '' },
    ];

    return (
        <div className="page-content">
            {/* ── Header ──────────────────────────────────── */}
            <div className="page-header-3d">
                <div>
                    <h1 className="page-title">📚 Knowledge Base (RAG)</h1>
                    <p className="page-subtitle">Manage organization SOPs, Runbooks, and Documentation for AI retrieval</p>
                </div>
                <div className="kb-header-actions">
                    <div className="search-input-wrap">
                        <span className="search-icon">🔍</span>
                        <input 
                            className="search-input-3d" 
                            placeholder="Search documents..." 
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <button className="btn-upload-premium" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                        {uploading ? (
                            <>⏳ Ingesting...</>
                        ) : (
                            <>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>
                                Upload Doc
                            </>
                        )}
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleUpload} style={{ display: 'none' }} />
                </div>
            </div>

            {/* ── Upload Drop Zone ─────────────────────────── */}
            <div 
                className={`upload-zone-3d group ${dragOver ? 'upload-zone-active' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
            >
                <div className="upload-icon-anim">📄✨</div>
                <h2 className="text-xl font-bold mt-4">Multi-source Knowledge Ingestion</h2>
                <p className="text-sm text-white/40 max-w-md text-center mt-2">
                    Drag & drop files or technical manuals. Our RAG engine will fragment and index them for sub-second retrieval.
                </p>
                <div className="flex gap-3 mt-6">
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold text-white/40 tracking-wider">PDF</span>
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold text-white/40 tracking-wider">XLSX</span>
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold text-white/40 tracking-wider">DOCX</span>
                </div>
                {uploading && (
                    <div className="absolute inset-x-0 bottom-0 p-1">
                        <div className="h-1 bg-il-orange animate-pulse rounded-full shadow-[0_0_10px_var(--il-orange)]"></div>
                    </div>
                )}
            </div>

            {/* ── Stats Row ────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {statCards.map((s, i) => (
                    <div className="card-3d p-6 flex flex-col gap-2 relative overflow-hidden group" key={i}>
                        <div className="absolute -right-4 -top-4 text-6xl opacity-[0.03] group-hover:scale-110 transition-transform duration-500">{s.icon}</div>
                        <span className="text-xs font-bold text-white/30 uppercase tracking-widest">{s.label}</span>
                        <span className={`text-2xl font-bold ${s.colorClass}`}>{s.value}</span>
                    </div>
                ))}
            </div>

            {/* ── Ingestion Table ──────────────────────────── */}
            <div className="card-3d p-6">
                <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                    <span className="p-2 bg-il-orange/10 rounded-lg text-il-orange">📂</span>
                    Ingestion Management
                </h3>
                
                {loading ? (
                    <div className="py-12 text-center text-white/20 italic">Loading indexed fragments...</div>
                ) : filtered.length === 0 ? (
                    <div className="py-20 text-center bg-white/5 rounded-3xl border border-dashed border-white/10">
                        <span className="text-4xl block mb-4">📭</span>
                        <p className="text-white/30 font-medium">No documents indexed in this workspace.</p>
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
                                        <td className="kb-filename">{f.filename}</td>
                                        <td>
                                            <span className="tag-3d">
                                                {f.file_type.split('/')[1]?.toUpperCase() || f.file_type}
                                            </span>
                                        </td>
                                        <td className="kb-filesize">{formatSize(f.file_size)}</td>
                                        <td>
                                            <span className={`status-badge ${f.status === 'Ingested' ? 'working-day' : 'off'}`}>
                                                {f.status === 'Ingested' ? '✅ Ingested' : '⏳ ' + f.status}
                                            </span>
                                        </td>
                                        <td className="kb-date">
                                            {new Date(f.created_at).toLocaleString()}
                                        </td>
                                        <td>
                                            <div className="kb-actions">
                                                <button className="btn-3d btn-ghost-3d btn-sm" title="Re-ingest">🔄</button>
                                                <button className="btn-3d btn-danger-3d btn-sm" onClick={() => handleDelete(f.filename)} title="Remove">🗑</button>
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
