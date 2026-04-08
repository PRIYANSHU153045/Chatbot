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

    if (loading) return <div className="rules-loading">Loading rules configuration...</div>;

    return (
        <div className="card rules-card">
            <div className="card-header-flex">
                <div>
                    <h3 className="card-title">🤖 Chatbot Rule Engine</h3>
                    <p className="card-sub">Manage intent detection keywords and branching ticket guidance</p>
                </div>
                <div className="card-actions">
                    <button className="btn btn-ghost btn-sm" onClick={addRule}>➕ Add Rule</button>
                    <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
                        {saving ? 'Saving...' : '💾 Save Changes'}
                    </button>
                </div>
            </div>

            <div className="rules-list">
                {rules.length === 0 ? (
                    <div className="table-empty">No rules defined yet.</div>
                ) : (
                    <div className="table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Intent / Keywords</th>
                                    <th>Ticket URL / Parent Type</th>
                                    <th>Response & Branching Options</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rules.map((rule, idx) => (
                                    <tr key={idx} className={editingIdx === idx ? 'editing-row' : ''}>
                                        {editingIdx === idx ? (
                                            <>
                                                <td style={{ width: '25%' }}>
                                                    <label className="admin-label-sm">Intent Name</label>
                                                    <input 
                                                        className="admin-input" 
                                                        value={editData.intent} 
                                                        onChange={e => setEditData({...editData, intent: e.target.value})} 
                                                        placeholder="Intent name"
                                                    />
                                                    <label className="admin-label-sm mt-1">Trigger Keywords (comma separated)</label>
                                                    <textarea 
                                                        className="admin-textarea" 
                                                        value={editData.keywords} 
                                                        onChange={e => setEditData({...editData, keywords: e.target.value})} 
                                                        placeholder="Keywords..."
                                                    />
                                                </td>
                                                <td style={{ width: '25%' }}>
                                                    <label className="admin-label-sm">Default Ticket URL</label>
                                                    <input 
                                                        className="admin-input" 
                                                        value={editData.ticket_url} 
                                                        onChange={e => setEditData({...editData, ticket_url: e.target.value})} 
                                                        placeholder="https://..."
                                                    />
                                                    <label className="admin-label-sm mt-1">Type</label>
                                                    <select 
                                                        className="admin-select"
                                                        value={editData.type}
                                                        onChange={e => setEditData({...editData, type: e.target.value})}
                                                    >
                                                        <option value="ticket_link">Ticket Link</option>
                                                        <option value="guidance">Direct Guidance</option>
                                                    </select>
                                                </td>
                                                <td>
                                                    <label className="admin-label-sm">Initial Response Text</label>
                                                    <textarea 
                                                        className="admin-textarea" 
                                                        value={editData.response} 
                                                        onChange={e => setEditData({...editData, response: e.target.value})} 
                                                        placeholder="Response text..."
                                                    />
                                                    
                                                    {/* Visual Options Editor */}
                                                    <div className="visual-options-editor mt-1">
                                                        <label className="admin-label-sm">Interactive Branching Buttons</label>
                                                        <div className="options-grid">
                                                            {editData.options.map((opt, optIdx) => (
                                                                <div key={optIdx} className="option-item-form">
                                                                    <div className="option-header">
                                                                        <span>Option #{optIdx + 1}</span>
                                                                        <button className="btn-remove-opt" onClick={() => removeOption(optIdx)}>✕</button>
                                                                    </div>
                                                                    <input 
                                                                        className="admin-input-sm"
                                                                        value={opt.text}
                                                                        onChange={e => updateOption(optIdx, 'text', e.target.value)}
                                                                        placeholder="Button Label (e.g. Yes)"
                                                                    />
                                                                    <textarea 
                                                                        className="admin-textarea-sm"
                                                                        value={opt.answer}
                                                                        onChange={e => updateOption(optIdx, 'answer', e.target.value)}
                                                                        placeholder="Bot follow-up answer..."
                                                                    />
                                                                    <input 
                                                                        className="admin-input-sm"
                                                                        value={opt.ticket_url}
                                                                        onChange={e => updateOption(optIdx, 'ticket_url', e.target.value)}
                                                                        placeholder="Optional Ticket URL for this path"
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                        <button className="btn btn-ghost btn-xs mt-1" onClick={addOption}>➕ Add Branching Option</button>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="action-btns-vertical">
                                                        <button className="btn btn-primary btn-xs" onClick={saveEdit}>Apply Edit</button>
                                                        <button className="btn btn-ghost btn-xs" onClick={cancelEdit}>Cancel</button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td>
                                                    <div className="intent-name"># {rule.intent}</div>
                                                    <div className="keyword-tags">
                                                        {rule.keywords.map(k => <span key={k} className="keyword-tag">{k}</span>)}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="url-preview" title={rule.ticket_url}>{rule.ticket_url || 'N/A'}</div>
                                                    <div className={`type-badge type-${rule.type}`}>{rule.type}</div>
                                                </td>
                                                <td>
                                                    <div className="response-preview">
                                                        <strong>Text:</strong> {rule.response.substring(0, 60)}...
                                                    </div>
                                                    {rule.options && rule.options.length > 0 && (
                                                        <div className="options-summary mt-1">
                                                            <span className="branch-count">🌿 {rule.options.length} Branching Options defined</span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="action-btns-vertical">
                                                        <button className="btn btn-ghost btn-xs" onClick={() => startEdit(idx)}>✏ Edit</button>
                                                        <button className="btn btn-danger-ghost btn-xs" onClick={() => deleteRule(idx)}>🗑 Delete</button>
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
