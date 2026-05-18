import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/contexts/AuthContext';
import '../styles/KnowledgeBase.css';

const API = import.meta.env.VITE_API_URL || '';

const PdfIcon = () => (
    <svg viewBox="0 0 44 52" width="26" height="30" xmlns="http://www.w3.org/2000/svg">
        {/* Document shadow */}
        <rect x="3" y="3" width="38" height="48" rx="4" fill="rgba(0,0,0,0.15)" />
        {/* Document body */}
        <rect x="1" y="1" width="38" height="48" rx="4" fill="#fff7f7" />
        {/* Fold corner background */}
        <path d="M27 1 L39 13 L27 13 Z" fill="#fca5a5" />
        {/* Fold crease line */}
        <path d="M27 1 L39 13" stroke="#ef4444" strokeWidth="0.5" fill="none" />
        {/* Red bottom band */}
        <rect x="1" y="33" width="38" height="16" rx="0" fill="#ef4444" />
        <rect x="1" y="45" width="38" height="4" rx="4" fill="#ef4444" />
        {/* Decorative lines on document */}
        <line x1="8" y1="18" x2="26" y2="18" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="8" y1="23" x2="30" y2="23" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="8" y1="28" x2="22" y2="28" stroke="#fca5a5" strokeWidth="1.5" strokeLinecap="round" />
        {/* PDF text */}
        <text x="20" y="45" textAnchor="middle" fill="white" fontSize="9.5" fontWeight="900" fontFamily="Arial,sans-serif" letterSpacing="1">PDF</text>
        {/* Document border */}
        <path d="M1 5a4 4 0 0 1 4-4h22l12 12v32a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5z" fill="none" stroke="#fca5a5" strokeWidth="0.8" />
    </svg>
);

const FILE_ICON = (filename, type) => {
    if (filename.endsWith('.pdf'))  return { icon: <PdfIcon />, isSvg: true, color: '#ef4444', bg: 'rgba(239,68,68,0.12)' };
    if (filename.endsWith('.xlsx') || filename.endsWith('.xls') || filename.endsWith('.csv'))
        return { icon: '📗', color: '#22c55e', bg: 'rgba(34,197,94,0.12)' };
    if (filename.endsWith('.docx') || filename.endsWith('.doc'))
        return { icon: '📘', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' };
    if (filename.match(/\.(png|jpg|jpeg|gif|webp)$/i))
        return { icon: '🖼️', color: '#a855f7', bg: 'rgba(168,85,247,0.12)' };
    if (filename.endsWith('.md'))
        return { icon: '📝', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' };
    return { icon: '📄', color: '#9ba3b5', bg: 'rgba(155,163,181,0.12)' };
};

const formatSize = (bytes) => {
    if (!bytes) return '—';
    const mb = 1024 * 1024;
    if (bytes >= mb) return (bytes / mb).toFixed(1) + ' MB';
    return (bytes / 1024).toFixed(1) + ' KB';
};

export default function KnowledgeBasePage() {
    const { token } = useAuth();
    const [files, setFiles]       = useState([]);
    const [loading, setLoading]   = useState(true);
    const [search, setSearch]     = useState('');        // header search (upload area)
    const [tableSearch, setTableSearch] = useState(''); // table-level search
    const [showAll, setShowAll]   = useState(false);
    const [uploading, setUploading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [viewTarget, setViewTarget]     = useState(null);
    const [toast, setToast]       = useState(null);
    const fileInputRef = useRef(null);

    const headers = { Authorization: `Bearer ${token}` };

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchFiles = async () => {
        setLoading(true);
        try {
            const res  = await fetch(`${API}/api/knowledge/files`, { headers });
            const data = await res.json();
            setFiles(data.files || []);
        } catch {
            showToast('Failed to load documents', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchFiles(); }, []);

    const handleUpload = async (e) => {
        const selected = Array.from(e.target?.files || e);
        if (!selected.length) return;
        setUploading(true);
        try {
            for (const file of selected) {
                const fd = new FormData();
                fd.append('file', file);
                await fetch(`${API}/api/knowledge/upload`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                    body: fd,
                });
            }
            showToast(`${selected.length} document${selected.length > 1 ? 's' : ''} ingested successfully`);
            fetchFiles();
        } catch {
            showToast('Upload failed', 'error');
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            const res = await fetch(`${API}/api/knowledge/${encodeURIComponent(deleteTarget)}`, {
                method: 'DELETE', headers,
            });
            if (res.ok) {
                showToast(`"${deleteTarget}" removed from index`);
                fetchFiles();
            }
        } catch {
            showToast('Delete failed', 'error');
        } finally {
            setDeleteTarget(null);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = Array.from(e.dataTransfer.files);
        if (dropped.length) handleUpload(dropped);
    };

    // Header search filters by type too; table search filters by name only
    const filtered = files.filter(f => {
        const q = (tableSearch || search).toLowerCase();
        if (!q) return true;
        return f.filename.toLowerCase().includes(q) || f.file_type.toLowerCase().includes(q);
    });

    const PAGE_SIZE   = 5;
    const isSearching = !!(tableSearch || search);
    // When searching show all matches; otherwise show top 5 unless expanded
    const visible     = isSearching ? filtered : (showAll ? filtered : filtered.slice(0, PAGE_SIZE));
    const hiddenCount = filtered.length - PAGE_SIZE;

    const totalSize = files.reduce((a, b) => a + parseInt(b.file_size || 0), 0);

    return (
        <div className="kb-page">

            {/* ── Toast ──────────────────────────────────────── */}
            {toast && (
                <div className={`kb-toast kb-toast--${toast.type}`}>
                    <span>{toast.type === 'success' ? '✓' : '✕'}</span>
                    {toast.msg}
                </div>
            )}

            {/* ── Delete Confirmation Modal ───────────────────── */}
            {deleteTarget && (
                <div className="kb-modal-backdrop" onClick={() => setDeleteTarget(null)}>
                    <div className="kb-modal" onClick={e => e.stopPropagation()}>
                        <div className="kb-modal-icon">🗑️</div>
                        <h3>Remove document?</h3>
                        <p>
                            <strong>"{deleteTarget}"</strong> and all its vector fragments will be
                            permanently deleted from the knowledge index.
                        </p>
                        <div className="kb-modal-actions">
                            <button className="kb-btn kb-btn--ghost" onClick={() => setDeleteTarget(null)}>
                                Cancel
                            </button>
                            <button className="kb-btn kb-btn--danger" onClick={confirmDelete}>
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── View Document Modal ────────────────────────── */}
            {viewTarget && (() => {
                const fi = FILE_ICON(viewTarget.filename, viewTarget.file_type);
                const ext = (viewTarget.file_type.split('/')[1] || viewTarget.file_type).toUpperCase();
                return (
                    <div className="kb-modal-backdrop" onClick={() => setViewTarget(null)}>
                        <div className="kb-modal kb-modal--view" onClick={e => e.stopPropagation()}>
                            <button className="kb-modal-close" onClick={() => setViewTarget(null)}>✕</button>
                            <div className={`kb-view-icon${fi.isSvg ? ' kb-file-icon--svg' : ''}`} style={{ background: fi.bg, color: fi.color }}>
                                {fi.icon}
                            </div>
                            <h3 className="kb-view-filename">{viewTarget.filename}</h3>
                            <div className="kb-view-rows">
                                <div className="kb-view-row">
                                    <span className="kb-view-label">Document ID</span>
                                    <span className="kb-view-value">#{viewTarget.id}</span>
                                </div>
                                <div className="kb-view-row">
                                    <span className="kb-view-label">File Type</span>
                                    <span className="kb-view-value kb-type-badge" style={{ color: fi.color, borderColor: fi.bg, background: fi.bg }}>{ext}</span>
                                </div>
                                <div className="kb-view-row">
                                    <span className="kb-view-label">File Size</span>
                                    <span className="kb-view-value">{formatSize(viewTarget.file_size)}</span>
                                </div>
                                <div className="kb-view-row">
                                    <span className="kb-view-label">Status</span>
                                    <span className="kb-view-value kb-status">
                                        <span className="kb-status-dot" />Indexed
                                    </span>
                                </div>
                                <div className="kb-view-row">
                                    <span className="kb-view-label">Indexed On</span>
                                    <span className="kb-view-value">
                                        {new Date(viewTarget.created_at).toLocaleDateString('en-IN', {
                                            day: '2-digit', month: 'long', year: 'numeric'
                                        })}
                                    </span>
                                </div>
                                <div className="kb-view-row">
                                    <span className="kb-view-label">Vector Chunks</span>
                                    <span className="kb-view-value kb-stat-value--orange">~12 chunks</span>
                                </div>
                            </div>
                            <div className="kb-modal-actions">
                                <button className="kb-btn kb-btn--ghost" onClick={() => setViewTarget(null)}>Close</button>
                                <button
                                    className="kb-btn kb-btn--danger"
                                    onClick={() => { setViewTarget(null); setDeleteTarget(viewTarget.filename); }}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── Page Header ───────────────────────────────── */}
            <div className="kb-header">
                <div className="kb-header-left">
                    <div className="kb-header-eyebrow">
                        <span className="kb-live-dot" />
                        Neural RAG Engine · Active
                    </div>
                    <h1 className="kb-title">
                        Knowledge <span className="kb-title-accent">Base</span>
                    </h1>
                    <p className="kb-subtitle">
                        Manage documents indexed for AI-powered retrieval augmented generation
                    </p>
                </div>
                <div className="kb-header-right">
                    <button
                        className={`kb-btn kb-btn--primary ${uploading ? 'kb-btn--loading' : ''}`}
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                    >
                        {uploading
                            ? <><span className="kb-spinner" /> Ingesting…</>
                            : <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Upload Docs</>
                        }
                    </button>
                    <input
                        type="file" ref={fileInputRef} onChange={handleUpload} multiple
                        accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,.md,image/*"
                        style={{ display: 'none' }}
                    />
                </div>
            </div>

            {/* ── Stats Row ──────────────────────────────────── */}
            <div className="kb-stats">
                {[
                    { icon: '📚', label: 'Documents',     value: files.length,           sub: 'in index',    color: '#3b82f6', glow: 'rgba(59,130,246,0.25)' },
                    { icon: '🧬', label: 'Vector Chunks', value: `~${files.length * 12}`, sub: 'embedded',   color: '#f05a28', glow: 'rgba(240,90,40,0.3)' },
                    { icon: '💾', label: 'Total Storage', value: formatSize(totalSize),  sub: 'stored',      color: '#a855f7', glow: 'rgba(168,85,247,0.25)' },
                    { icon: '🛡', label: 'System Health', value: '100%',                 sub: 'operational', color: '#22c55e', glow: 'rgba(34,197,94,0.25)' },
                ].map((s, i) => (
                    <div
                        key={i}
                        className="kb-stat-card"
                        style={{ '--stat-color': s.color, '--stat-glow': s.glow }}
                    >
                        <div className="kb-stat-top">
                            <span className="kb-stat-icon">{s.icon}</span>
                            <span className="kb-stat-trend">↑</span>
                        </div>
                        <div className="kb-stat-value" style={{ color: s.color }}>{s.value}</div>
                        <div className="kb-stat-label">{s.label}</div>
                        <div className="kb-stat-sub">{s.sub}</div>
                    </div>
                ))}
            </div>

            {/* ── Upload Drop Zone ───────────────────────────── */}
            <div
                className={`kb-dropzone ${dragOver ? 'kb-dropzone--active' : ''} ${uploading ? 'kb-dropzone--uploading' : ''}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
            >
                <div className="kb-dropzone-inner">
                    <div className="kb-dropzone-orb">
                        {uploading ? <span className="kb-spinner kb-spinner--lg" /> : (
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="17 8 12 3 7 8"/>
                                <line x1="12" y1="3" x2="12" y2="15"/>
                            </svg>
                        )}
                    </div>
                    <h3 className="kb-dropzone-title">
                        {uploading ? 'Ingesting documents…' : dragOver ? 'Release to upload' : 'Drop documents to ingest'}
                    </h3>
                    <p className="kb-dropzone-sub">
                        {uploading ? 'Processing & vectorizing content' : 'or click anywhere in this area to browse'}
                    </p>
                    <div className="kb-dropzone-badges">
                        {['PDF', 'XLSX', 'CSV', 'DOCX', 'MD', 'IMG'].map(f => (
                            <span key={f} className="kb-badge">{f}</span>
                        ))}
                    </div>
                </div>
                {uploading && <div className="kb-dropzone-progress" />}
            </div>

            {/* ── Document Table ─────────────────────────────── */}
            <div className="kb-table-card">
                <div className="kb-table-head">
                    <div className="kb-table-head-left">
                        <span className="kb-pulse-dot" />
                        <h3>Indexed Documents</h3>
                        <span className="kb-results-badge">
                            {isSearching ? `${filtered.length} result${filtered.length !== 1 ? 's' : ''}` : `${files.length} total`}
                        </span>
                    </div>
                    <div className="kb-table-head-right">
                        {/* Table-level search */}
                        <div className="kb-table-search">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                            </svg>
                            <input
                                type="text"
                                placeholder="Search by name…"
                                value={tableSearch}
                                onChange={e => { setTableSearch(e.target.value); setShowAll(false); }}
                            />
                            {tableSearch && (
                                <button onClick={() => setTableSearch('')} className="kb-search-clear">✕</button>
                            )}
                        </div>
                        <button className="kb-btn kb-btn--icon" onClick={fetchFiles} title="Refresh">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="15" height="15">
                                <polyline points="23 4 23 10 17 10"/>
                                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                            </svg>
                        </button>
                    </div>
                </div>

                <div className="kb-table-scroll">
                    <table className="kb-table">
                        <thead>
                            <tr>
                                <th style={{ paddingLeft: '24px' }}>Document</th>
                                <th>Type</th>
                                <th>Size</th>
                                <th>Status</th>
                                <th>Date Added</th>
                                <th style={{ textAlign: 'right', paddingRight: '24px' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="kb-table-empty">
                                        <div className="kb-loading-state">
                                            <span className="kb-spinner kb-spinner--lg" />
                                            <span>Scanning vector database…</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="kb-table-empty">
                                        <div className="kb-empty-state">
                                            <div className="kb-empty-icon">📭</div>
                                            <p>No documents match your search</p>
                                            <button className="kb-btn kb-btn--ghost" onClick={() => setSearch('')}>
                                                Clear filter
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                visible.map(f => {
                                    const fi = FILE_ICON(f.filename, f.file_type);
                                    const ext = (f.file_type.split('/')[1] || f.file_type).toUpperCase().slice(0, 6);
                                    return (
                                        <tr key={f.id} className="kb-row">
                                            <td className="kb-row-name" style={{ paddingLeft: '24px' }}>
                                                <div className="kb-file-cell">
                                                    <span
                                                        className={`kb-file-icon${fi.isSvg ? ' kb-file-icon--svg' : ''}`}
                                                        style={{ background: fi.bg, color: fi.color }}
                                                    >
                                                        {fi.icon}
                                                    </span>
                                                    <div className="kb-file-meta">
                                                        <span className="kb-file-name">{f.filename}</span>
                                                        <span className="kb-file-id">ID #{f.id}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="kb-type-badge" style={{ color: fi.color, borderColor: fi.bg, background: fi.bg }}>
                                                    {ext}
                                                </span>
                                            </td>
                                            <td className="kb-size">{formatSize(f.file_size)}</td>
                                            <td>
                                                <div className="kb-status">
                                                    <span className="kb-status-dot" />
                                                    Indexed
                                                </div>
                                            </td>
                                            <td className="kb-date">
                                                {new Date(f.created_at).toLocaleDateString('en-IN', {
                                                    day: '2-digit', month: 'short', year: 'numeric'
                                                })}
                                            </td>
                                            <td style={{ textAlign: 'right', paddingRight: '24px' }}>
                                                <div className="kb-row-actions">
                                                    <button
                                                        className="kb-action-btn"
                                                        title="View details"
                                                        onClick={() => setViewTarget(f)}
                                                    >
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                                                            <circle cx="12" cy="12" r="3"/>
                                                        </svg>
                                                    </button>
                                                    <button
                                                        className="kb-action-btn kb-action-btn--delete"
                                                        title="Remove from index"
                                                        onClick={() => setDeleteTarget(f.filename)}
                                                    >
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                                                            <polyline points="3 6 5 6 21 6"/>
                                                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                                            <path d="M10 11v6M14 11v6"/>
                                                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                                                        </svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {!loading && filtered.length > 0 && (
                    <div className="kb-table-footer">
                        <span>
                            Showing {visible.length} of {filtered.length} documents · {formatSize(totalSize)} total
                        </span>
                        {!isSearching && filtered.length > PAGE_SIZE && (
                            <button
                                className="kb-show-more-btn"
                                onClick={() => setShowAll(prev => !prev)}
                            >
                                {showAll
                                    ? '↑ Show less'
                                    : `↓ Show ${hiddenCount} more document${hiddenCount !== 1 ? 's' : ''}`
                                }
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
