import { useState, useEffect } from 'react';

const API = ''; // Vite proxy handling

export default function RulesManager({ token, showMsg }) {
    const [rules, setRules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingIdx, setEditingIdx] = useState(null);
    const [editData, setEditData] = useState(null);

    const headers = { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };

    const fetchRules = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/api/admin/rules`, { headers });
            const data = await res.json();
            setRules(Array.isArray(data) ? data : []);
        } catch (err) {
            showMsg('Failed to load rules.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchRules(); }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            let rulesToSave = rules;
            if (editingIdx !== null && editData) {
                const updated = [...rules];
                updated[editingIdx] = {
                    ...editData,
                    keywords: editData.keywords.split(',').map(s => s.trim()).filter(Boolean),
                    options: editData.options || []
                };
                rulesToSave = updated;
                setRules(updated);
                setEditingIdx(null);
                setEditData(null);
            }

            const res = await fetch(`${API}/api/admin/rules`, {
                method: 'POST',
                headers,
                body: JSON.stringify(rulesToSave)
            });
            if (!res.ok) throw new Error('Failed to save rules');
            showMsg('✅ Rules updated successfully!');
            fetchRules();
        } catch (err) {
            showMsg(err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (idx) => {
        setEditingIdx(idx);
        setEditData({ 
            ...rules[idx], 
            keywords: rules[idx].keywords.join(', '),
            options: rules[idx].options ? [...rules[idx].options] : []
        });
    };

    const cancelEdit = () => {
        setEditingIdx(null);
        setEditData(null);
    };

    const saveEdit = () => {
        const updated = [...rules];
        updated[editingIdx] = {
            ...editData,
            keywords: editData.keywords.split(',').map(s => s.trim()).filter(Boolean),
            options: editData.options || []
        };
        setRules(updated);
        setEditingIdx(null);
        setEditData(null);
    };

    // Helper functions for visual options editor
    const updateOption = (optIdx, field, value) => {
        const newOptions = [...editData.options];
        newOptions[optIdx] = { ...newOptions[optIdx], [field]: value };
        setEditData({ ...editData, options: newOptions });
    };

    const addOption = () => {
        setEditData({ 
            ...editData, 
            options: [...editData.options, { text: '', answer: '', ticket_url: '' }] 
        });
    };

    const removeOption = (optIdx) => {
        setEditData({ 
            ...editData, 
            options: editData.options.filter((_, i) => i !== optIdx) 
        });
    };

    const addRule = () => {
        const newRule = {
            intent: 'new_intent',
            keywords: ['keyword1', 'keyword2'],
            type: 'ticket_link',
            ticket_url: 'https://spice.company.com/request',
            response: 'Please provide details for the request...',
            options: []
        };
        setRules([newRule, ...rules]);
        startEdit(0);
    };

    const deleteRule = (idx) => {
        if (!window.confirm('Are you sure you want to delete this rule?')) return;
        const updated = rules.filter((_, i) => i !== idx);
        setRules(updated);
    };

    if (loading) return <div className="rules-loading">Loading rules configuration...</div>;    return (
        <div className="card-3d p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="text-xl font-bold text-white">🤖 Chatbot Rule Engine</h3>
                    <p className="text-sm text-white/40">Manage intent detection keywords and branching ticket guidance</p>
                </div>
                <div className="flex gap-3">
                    <button className="btn-3d btn-ghost-3d px-4 py-2 text-sm" onClick={addRule}>➕ Add Rule</button>
                    <button className="btn-3d btn-primary-3d px-6 py-2 text-sm" onClick={handleSave} disabled={saving}>
                        {saving ? '⏳ Saving...' : '💾 Save Changes'}
                    </button>
                </div>
            </div>

            <div className="rules-list">
                {rules.length === 0 ? (
                    <div className="py-20 text-center bg-white/5 rounded-2xl border border-dashed border-white/10">
                        <span className="text-4xl mb-4 block">🤖</span>
                        <p className="text-white/40">No rules defined yet. Click "Add Rule" to begin.</p>
                    </div>
                ) : (
                    <div className="table-wrap-3d">
                        <table className="table-3d">
                            <thead>
                                <tr>
                                    <th>Intent / Keywords</th>
                                    <th>Ticket URL / Type</th>
                                    <th>Response & Branching</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rules.map((rule, idx) => (
                                    <tr key={idx} className={`${editingIdx === idx ? 'bg-il-orange/5 ring-1 ring-il-orange/20' : ''}`}>
                                        {editingIdx === idx ? (
                                            <>
                                                <td className="w-1/4 align-top">
                                                    <div className="space-y-4 p-2">
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-1.5">Intent Name</label>
                                                            <input 
                                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-il-orange outline-none transition-all" 
                                                                value={editData.intent} 
                                                                onChange={e => setEditData({...editData, intent: e.target.value})} 
                                                                placeholder="Intent name"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-1.5">Trigger Keywords</label>
                                                            <textarea 
                                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-il-orange outline-none transition-all min-h-[80px]" 
                                                                value={editData.keywords} 
                                                                onChange={e => setEditData({...editData, keywords: e.target.value})} 
                                                                placeholder="Keywords (comma separated)..."
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="w-1/4 align-top">
                                                    <div className="space-y-4 p-2">
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-1.5">Default Ticket URL</label>
                                                            <input 
                                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-il-orange outline-none transition-all" 
                                                                value={editData.ticket_url} 
                                                                onChange={e => setEditData({...editData, ticket_url: e.target.value})} 
                                                                placeholder="https://..."
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-1.5">Type</label>
                                                            <select 
                                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-il-orange outline-none transition-all"
                                                                value={editData.type}
                                                                onChange={e => setEditData({...editData, type: e.target.value})}
                                                            >
                                                                <option value="ticket_link">Ticket Link</option>
                                                                <option value="guidance">Direct Guidance</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="align-top">
                                                    <div className="space-y-4 p-2">
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-1.5">Initial Response Text</label>
                                                            <textarea 
                                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-il-orange outline-none transition-all min-h-[60px]" 
                                                                value={editData.response} 
                                                                onChange={e => setEditData({...editData, response: e.target.value})} 
                                                                placeholder="Response text..."
                                                            />
                                                        </div>
                                                        
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-white/30 uppercase mb-2">Interactive Branching Buttons</label>
                                                            <div className="grid grid-cols-1 gap-3 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                                                                {editData.options.map((opt, optIdx) => (
                                                                    <div key={optIdx} className="p-3 bg-white/5 border border-white/5 rounded-xl relative group">
                                                                        <button 
                                                                            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity shadow-lg" 
                                                                            onClick={() => removeOption(optIdx)}
                                                                        >✕</button>
                                                                        <div className="grid grid-cols-2 gap-2 mb-2">
                                                                            <input 
                                                                                className="bg-black/20 border border-white/5 rounded px-2 py-1 text-xs text-white outline-none"
                                                                                value={opt.text}
                                                                                onChange={e => updateOption(optIdx, 'text', e.target.value)}
                                                                                placeholder="Label (e.g. Yes)"
                                                                            />
                                                                            <input 
                                                                                className="bg-black/20 border border-white/5 rounded px-2 py-1 text-xs text-white outline-none"
                                                                                value={opt.ticket_url}
                                                                                onChange={e => updateOption(optIdx, 'ticket_url', e.target.value)}
                                                                                placeholder="Ticket URL (opt)"
                                                                            />
                                                                        </div>
                                                                        <textarea 
                                                                            className="w-full bg-black/20 border border-white/5 rounded px-2 py-1 text-xs text-white outline-none min-h-[40px]"
                                                                            value={opt.answer}
                                                                            onChange={e => updateOption(optIdx, 'answer', e.target.value)}
                                                                            placeholder="Follow-up answer..."
                                                                        />
                                                                    </div>
                                                                ))}
                                                                <button className="w-full py-2 border border-dashed border-white/10 rounded-xl text-xs text-white/40 hover:text-white hover:border-white/30 transition-all" onClick={addOption}>
                                                                    ➕ Add Branching Option
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="align-top">
                                                    <div className="flex flex-col gap-2 p-2">
                                                        <button className="btn-3d btn-primary-3d px-3 py-2 text-xs w-full" onClick={saveEdit}>Apply</button>
                                                        <button className="btn-3d btn-ghost-3d px-3 py-2 text-xs w-full" onClick={cancelEdit}>Cancel</button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td>
                                                    <div className="font-bold text-il-orange mb-1"># {rule.intent}</div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {rule.keywords.map(k => <span key={k} className="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] text-white/60 font-medium lowercase tracking-wide">{k}</span>)}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="max-w-[150px] truncate text-xs text-white/40 mb-2 font-mono" title={rule.ticket_url}>{rule.ticket_url || '—'}</div>
                                                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${rule.type === 'ticket_link' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'}`}>
                                                        {rule.type.replace('_', ' ')}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="text-sm text-white/80 line-clamp-2 leading-relaxed">
                                                        {rule.response}
                                                    </div>
                                                    {rule.options && rule.options.length > 0 && (
                                                        <div className="mt-2 flex items-center gap-2">
                                                            <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Branching Paths:</span>
                                                            <div className="flex gap-1">
                                                                {rule.options.map((o, i) => (
                                                                    <span key={i} className="w-2 h-2 rounded-full bg-il-orange/40 ring-2 ring-il-orange/10" title={o.text}></span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="flex flex-col gap-2">
                                                        <button className="btn-3d btn-ghost-3d px-4 py-1.5 text-xs" onClick={() => startEdit(idx)}>✏ Edit</button>
                                                        <button className="btn-3d btn-danger-3d px-4 py-1.5 text-xs opacity-50 hover:opacity-100" onClick={() => deleteRule(idx)}>🗑 Delete</button>
                                                    </div>
                                                </td>
                                            </>
                                        )}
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
