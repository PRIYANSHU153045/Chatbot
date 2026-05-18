/**
 * ticketChatService.js
 * State-machine that drives the AI chatbot ticket-creation flow.
 *
 * States:
 *   selecting_project  → user picks a Jira project
 *   selecting_type     → user picks an issue type
 *   collecting         → bot asks one field at a time
 *   reviewing          → all required fields collected; user reviews
 *   submitted          → ticket created in Jira
 *   cancelled          → user cancelled
 */

import { detectTicketIntent, extractFieldValue, matchFromList } from './aiService.js';
import {
    createDraft, getDraft, updateDraft,
    getProjects, getIssueTypes, getFields, getFieldByKey,
    logTicket, matchRule, getRuleById,
} from './ticketDbService.js';
import { createJiraTicket } from './jiraApiService.js';

/* ── helpers ─────────────────────────────────────────────────── */
function msg(text, options = [], type = 'text', extra = {}) {
    return { message: text, options, type, ...extra };
}

function appendConversation(existing, role, text) {
    const conv = Array.isArray(existing) ? [...existing] : [];
    conv.push({ role, text, ts: new Date().toISOString() });
    return conv;
}

/* ══════════════════════════════════════════════════════════════
   MAIN ENTRY — process a user message for a session
   ══════════════════════════════════════════════════════════════ */
export async function processMessage(sessionId, userMessage, username = 'user') {
    let draft = await getDraft(sessionId);

    // First message ever → run rule matching + intent detection
    if (!draft) {
        draft = await createDraft(sessionId);

        // 1. Try rule matching first
        const rule = await matchRule(userMessage);
        if (rule) {
            const seedFields = { _hint_summary: userMessage };
            await updateDraft(sessionId, { collected_fields: JSON.stringify(seedFields) });
            draft = await getDraft(sessionId);

            const conv0 = appendConversation([], 'user', userMessage);
            const steps = Array.isArray(rule.steps) ? rule.steps : [];
            const stepsText = steps.length
                ? '\n\n**Immediate steps you can try:**\n' + steps.map((s, i) => `${i + 1}. ${s}`).join('\n')
                : '';

            const botMsg = `${rule.recommendation_msg || 'I found a matching rule for your issue.'}${stepsText}\n\n**Recommended ticket details:**\n• Project: **${rule.project_key}**\n• Type: **${rule.issue_type_name}**\n• Priority: **${rule.priority}**`;
            const conv1 = appendConversation(conv0, 'bot', botMsg);
            await updateDraft(sessionId, { conversation: JSON.stringify(conv1) });

            const updatedDraft = await getDraft(sessionId);
            return {
                message: botMsg,
                options: [
                    { label: '✅ Raise ticket with these details', value: `rule_accept:${rule.id}` },
                    { label: '✏️ Choose project manually', value: 'rule_reject' },
                ],
                type:   'rule_match',
                rule:   { id: rule.id, name: rule.name, steps, project_key: rule.project_key, issue_type_id: rule.issue_type_id, issue_type_name: rule.issue_type_name, priority: rule.priority },
                draft:  updatedDraft,
            };
        }

        // 2. Fallback: AI intent detection
        const intent = await detectTicketIntent(userMessage);
        if (intent.extracted_summary) {
            await updateDraft(sessionId, {
                collected_fields: JSON.stringify({
                    _hint_summary: intent.extracted_summary,
                    _hint_urgency: intent.urgency,
                }),
            });
            draft = await getDraft(sessionId);
        }
    }

    // Handle rule accept / reject responses
    if (userMessage.startsWith('rule_accept:')) {
        return await handleRuleAccept(draft, userMessage, sessionId);
    }
    if (userMessage === 'rule_reject') {
        await updateDraft(sessionId, { status: 'selecting_project' });
        draft = await getDraft(sessionId);
        const projects = await getProjects();
        return msg(
            'No problem! Which project should this ticket go to?',
            projects.map(p => ({ label: p.name, value: p.jira_key, description: p.description })),
            'chips'
        );
    }

    let conv = appendConversation(draft.conversation, 'user', userMessage);
    let response;

    switch (draft.status) {
        case 'selecting_project': response = await handleSelectProject(draft, userMessage); break;
        case 'selecting_type':   response = await handleSelectType(draft, userMessage);    break;
        case 'collecting':       response = await handleCollecting(draft, userMessage);     break;
        case 'reviewing':
            response = msg('Please use the review panel to edit fields or click "Create Ticket" when ready.', [], 'review_prompt');
            break;
        default:
            response = msg('Session is complete. Start a new ticket?', [{ label: 'New Ticket', value: 'new' }], 'chips');
    }

    conv = appendConversation(conv, 'bot', response.message);
    await updateDraft(sessionId, { conversation: JSON.stringify(conv) });

    const updatedDraft = await getDraft(sessionId);
    return { ...response, draft: updatedDraft };
}

/* ══════════════════════════════════════════════════════════════
   STATE HANDLERS
   ══════════════════════════════════════════════════════════════ */

/* ── Rule accept — skip project/type selection, pre-fill priority ── */
async function handleRuleAccept(draft, message, sessionId) {
    const ruleId     = parseInt(message.split(':')[1]);
    const rule       = await getRuleById(ruleId);
    if (!rule) return msg('Rule not found. Please select project manually.', [], 'text');

    const fields = await getFields(rule.project_key, rule.issue_type_id);
    const existing   = draft.collected_fields || {};

    // Pre-fill: summary hint + priority
    const prefilled = { ...existing };
    if (rule.priority) {
        const priorityField = fields.find(f => f.field_key === 'priority');
        if (priorityField) {
            const opt = (priorityField.options || []).find(o => o.name === rule.priority);
            prefilled['priority'] = { key: 'priority', name: 'Priority', value: opt ? { id: opt.id } : rule.priority, display: rule.priority };
        }
    }
    // Apply any extra pre-filled fields from the rule
    const extra = rule.pre_filled_fields || {};
    for (const [k, v] of Object.entries(extra)) {
        prefilled[k] = v;
    }

    const hintSummary = existing._hint_summary;
    if (hintSummary) {
        const sumField = fields.find(f => f.field_key === 'summary');
        if (sumField) {
            prefilled['summary'] = { key: 'summary', name: 'Summary', value: hintSummary, display: hintSummary };
        }
    }

    // Build pending fields list (skip already-filled ones)
    const pendingKeys = fields.map(f => f.field_key).filter(k => !prefilled[k] || k.startsWith('_'));
    const firstKey    = pendingKeys[0] || null;
    const firstField  = firstKey ? fields.find(f => f.field_key === firstKey) : null;

    await updateDraft(sessionId, {
        project_key:        rule.project_key,
        issue_type_id:      rule.issue_type_id,
        issue_type_name:    rule.issue_type_name,
        collected_fields:   JSON.stringify(prefilled),
        pending_field_keys: JSON.stringify(pendingKeys),
        current_field_key:  firstKey,
        status:             firstField ? 'collecting' : 'reviewing',
    });

    if (!firstField) {
        return msg('All details filled. Please review your ticket below.', [], 'review_ready', { state: 'reviewing' });
    }

    return msg(
        `Rule applied. Now let me get the remaining details.\n\n${firstField.ai_question}`,
        (firstField.options || []).map(o => ({ label: o.name, value: o.id })),
        firstField.options?.length > 0 ? 'chips' : 'text',
        { state: 'collecting', field: firstField }
    );
}

async function handleSelectProject(draft, userMessage) {
    const projects = await getProjects();
    if (!projects.length) {
        return msg('⚠️ No Jira projects found. Please ask admin to sync Jira data.', [], 'error');
    }

    // Try simple text match first
    const lower   = userMessage.toLowerCase();
    let   matched = projects.find(p =>
        lower.includes(p.jira_key.toLowerCase()) ||
        lower.includes(p.name.toLowerCase())
    );

    // Fallback to AI match
    if (!matched) {
        const ai = await matchFromList(userMessage, projects.map(p => p.name));
        if (ai.confidence > 0.6 && ai.matched_name) {
            matched = projects.find(p => p.name === ai.matched_name);
        }
    }

    if (!matched) {
        return msg(
            'Which Jira project should this ticket be raised under?',
            projects.map(p => ({ label: p.name, value: p.jira_key, description: p.description })),
            'chips'
        );
    }

    const types = await getIssueTypes(matched.jira_key);
    await updateDraft(draft.session_id, { project_key: matched.jira_key, status: 'selecting_type' });

    return msg(
        `Got it — **${matched.name}** project selected.\n\nWhat type of issue is this?`,
        types.map(t => ({ label: t.name, value: t.type_id, description: t.description })),
        'chips',
        { state: 'selecting_type', project: matched }
    );
}

async function handleSelectType(draft, userMessage) {
    const types = await getIssueTypes(draft.project_key);
    const lower = userMessage.toLowerCase();

    let matched = types.find(t =>
        lower.includes(t.name.toLowerCase()) ||
        lower.includes(t.type_id.toLowerCase())
    );

    if (!matched) {
        const ai = await matchFromList(userMessage, types.map(t => t.name));
        if (ai.confidence > 0.6 && ai.matched_name) {
            matched = types.find(t => t.name === ai.matched_name);
        }
    }

    if (!matched) {
        return msg(
            'What type of issue is this?',
            types.map(t => ({ label: t.name, value: t.type_id, description: t.description })),
            'chips'
        );
    }

    const fields = await getFields(draft.project_key, matched.type_id);
    // Pre-fill summary from intent hint if available
    const existingFields  = draft.collected_fields || {};
    const hintSummary     = existingFields._hint_summary;
    let   collectedFields = {};
    let   pendingKeys     = fields.map(f => f.field_key);

    if (hintSummary) {
        const summaryField = fields.find(f => f.field_key === 'summary');
        if (summaryField) {
            collectedFields['summary'] = {
                key: 'summary', name: 'Summary',
                value: hintSummary, display: hintSummary,
            };
            pendingKeys = pendingKeys.filter(k => k !== 'summary');
        }
    }

    const firstKey   = pendingKeys[0] || null;
    const firstField = firstKey ? fields.find(f => f.field_key === firstKey) : null;

    await updateDraft(draft.session_id, {
        issue_type_id:      matched.type_id,
        issue_type_name:    matched.name,
        status:             firstField ? 'collecting' : 'reviewing',
        collected_fields:   JSON.stringify(collectedFields),
        pending_field_keys: JSON.stringify(pendingKeys),
        current_field_key:  firstKey,
    });

    if (!firstField) {
        return msg(
            `**${matched.name}** selected.\n\n✅ All details pre-filled! Please review your ticket.`,
            [], 'review_ready', { state: 'reviewing' }
        );
    }

    const hintNote = hintSummary
        ? `\n\n_I pre-filled the summary from your message: "${hintSummary}"_`
        : '';

    return msg(
        `**${matched.name}** selected.${hintNote}\n\nLet's fill in the details.\n\n${firstField.ai_question}`,
        (firstField.options || []).map(o => ({ label: o.name, value: o.id })),
        firstField.options?.length > 0 ? 'chips' : 'text',
        { state: 'collecting', field: firstField }
    );
}

async function handleCollecting(draft, userMessage) {
    const currentField = await getFieldByKey(
        draft.project_key,
        draft.issue_type_id,
        draft.current_field_key
    );

    if (!currentField) return moveToReview(draft);

    // ── Extract value ─────────────────────────────────────────
    let extractedValue = userMessage;
    let displayValue   = userMessage;
    const opts         = currentField.options || [];

    if (opts.length > 0) {
        // Try exact text match first
        const lower   = userMessage.toLowerCase();
        let   matched = opts.find(o =>
            lower.includes(o.name.toLowerCase()) ||
            lower.includes((o.id || '').toLowerCase())
        );
        if (matched) {
            extractedValue = { id: matched.id };
            displayValue   = matched.name;
        } else {
            // AI extraction
            const ai = await extractFieldValue(currentField.field_name, currentField.field_type, opts, userMessage);
            if (ai.confidence > 0.55 && ai.value) {
                const opt = opts.find(o => o.name === ai.value || o.id === ai.value);
                if (opt) {
                    extractedValue = { id: opt.id };
                    displayValue   = opt.name;
                } else if (ai.needs_clarification) {
                    // Ask again
                    return msg(
                        `I didn't quite catch that. ${ai.needs_clarification}`,
                        opts.map(o => ({ label: o.name, value: o.id })),
                        'chips',
                        { field: currentField }
                    );
                }
            } else if (ai.needs_clarification) {
                return msg(
                    ai.needs_clarification,
                    opts.map(o => ({ label: o.name, value: o.id })),
                    'chips',
                    { field: currentField }
                );
            }
        }
    }

    // ── Store + advance ───────────────────────────────────────
    const collected = { ...(draft.collected_fields || {}) };
    collected[currentField.field_key] = {
        key:     currentField.field_key,
        name:    currentField.field_name,
        value:   extractedValue,
        display: displayValue,
    };

    const pending    = (draft.pending_field_keys || []).filter(k => k !== currentField.field_key);
    const nextKey    = pending[0] || null;

    if (!nextKey) {
        await updateDraft(draft.session_id, {
            collected_fields:   JSON.stringify(collected),
            pending_field_keys: '[]',
            current_field_key:  null,
            status:             'reviewing',
        });
        return msg(
            `Got it! **${currentField.field_name}**: ${displayValue}\n\n✅ All details collected! Please review your ticket below.`,
            [], 'review_ready',
            { state: 'reviewing', collectedFields: collected }
        );
    }

    const nextField = await getFieldByKey(draft.project_key, draft.issue_type_id, nextKey);

    await updateDraft(draft.session_id, {
        collected_fields:   JSON.stringify(collected),
        pending_field_keys: JSON.stringify(pending),
        current_field_key:  nextKey,
    });

    const opts2 = (nextField?.options || []).map(o => ({ label: o.name, value: o.id }));
    return msg(
        `Got it! **${currentField.field_name}**: ${displayValue}\n\n${nextField?.ai_question || `Please provide ${nextField?.field_name}:`}`,
        opts2,
        opts2.length > 0 ? 'chips' : 'text',
        { state: 'collecting', field: nextField }
    );
}

async function moveToReview(draft) {
    await updateDraft(draft.session_id, { status: 'reviewing' });
    return msg('✅ Ready to review your ticket.', [], 'review_ready', { state: 'reviewing' });
}

/* ══════════════════════════════════════════════════════════════
   SUBMIT — create ticket in Jira
   ══════════════════════════════════════════════════════════════ */
export async function submitTicket(sessionId, username = 'bot') {
    const draft = await getDraft(sessionId);
    if (!draft) throw new Error('Draft not found');
    if (draft.status !== 'reviewing') throw new Error('Draft is not ready for submission');

    const fields    = draft.collected_fields || {};
    const jiraFields = {
        project:   { key: draft.project_key },
        issuetype: { id: draft.issue_type_id },
    };

    for (const [key, fd] of Object.entries(fields)) {
        if (key.startsWith('_hint')) continue;   // skip pre-fill hints
        jiraFields[key] = fd.value;
    }

    // Create in Jira (or use mock if Jira not configured)
    const { ticketKey, ticketUrl } = await createJiraTicket(jiraFields, draft);

    await updateDraft(sessionId, {
        status:          'submitted',
        jira_ticket_key: ticketKey,
        jira_ticket_url: ticketUrl,
    });

    const summary  = fields.summary?.display || fields.summary?.value || 'New ticket';
    const priority = fields.priority?.display || '';

    await logTicket({
        ticketKey,
        projectKey: draft.project_key,
        issueType:  draft.issue_type_name,
        summary,
        priority,
        fields,
        jiraUrl:   ticketUrl,
        draftId:   draft.id,
        createdBy: username,
    });

    return { ticketKey, ticketUrl, summary };
}

/* ── Update collected fields from review edits ────────────────── */
export async function updateCollectedField(sessionId, fieldKey, value, display) {
    const draft   = await getDraft(sessionId);
    if (!draft) throw new Error('Draft not found');
    const fields  = { ...(draft.collected_fields || {}) };
    fields[fieldKey] = { ...fields[fieldKey], value, display: display ?? value };
    await updateDraft(sessionId, { collected_fields: JSON.stringify(fields) });
    return fields;
}
