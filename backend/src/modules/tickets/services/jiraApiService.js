/**
 * jiraApiService.js
 * Real Jira REST API v3 integration + graceful mock fallback.
 *
 * Required .env vars (set on office laptop before testing):
 *   JIRA_BASE_URL=https://yourcompany.atlassian.net
 *   JIRA_USER_EMAIL=your-email@company.com
 *   JIRA_API_TOKEN=your-atlassian-api-token
 *   JIRA_DEFAULT_PROJECT=INFRA           (optional, used in sync)
 *
 * Jira API token: https://id.atlassian.com/manage-profile/security/api-tokens
 */

import axios from 'axios';
import pool  from '../../../common/database/db.js';

const JIRA_URL   = process.env.JIRA_BASE_URL   || '';
const JIRA_EMAIL = process.env.JIRA_USER_EMAIL  || '';
const JIRA_TOKEN = process.env.JIRA_API_TOKEN   || '';

const isConfigured = () => !!(JIRA_URL && JIRA_EMAIL && JIRA_TOKEN);

function jiraHeaders() {
    const creds = Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString('base64');
    return {
        Authorization:  `Basic ${creds}`,
        Accept:         'application/json',
        'Content-Type': 'application/json',
    };
}

/* ══════════════════════════════════════════════════════════════
   SYNC — pull Jira structure into PostgreSQL
   ══════════════════════════════════════════════════════════════ */
export async function syncJiraStructure() {
    if (!isConfigured()) {
        return { ok: false, error: 'Jira not configured. Set JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN in .env' };
    }

    try {
        // 1. Get all projects
        const projRes  = await axios.get(`${JIRA_URL}/rest/api/3/project`, {
            headers: jiraHeaders(),
            params:  { maxResults: 100 },
        });
        const projects = projRes.data;

        let synced = 0;
        for (const project of projects) {
            await pool.query(`
                INSERT INTO jira_projects (jira_key, name, description, project_type, synced_at)
                VALUES ($1,$2,$3,$4,NOW())
                ON CONFLICT (jira_key)
                DO UPDATE SET name=$2, description=$3, project_type=$4, synced_at=NOW()
            `, [project.key, project.name, project.description || '', project.projectTypeKey || '']);

            // 2. Get issue types + fields via createmeta
            const metaRes = await axios.get(`${JIRA_URL}/rest/api/3/issue/createmeta`, {
                headers: jiraHeaders(),
                params:  {
                    projectKeys: project.key,
                    expand:      'projects.issuetypes.fields',
                },
            });
            const projectMeta = metaRes.data?.projects?.[0];
            if (!projectMeta) continue;

            for (const iType of (projectMeta.issuetypes || [])) {
                await pool.query(`
                    INSERT INTO jira_issue_types (project_key, type_id, name, description)
                    VALUES ($1,$2,$3,$4)
                    ON CONFLICT (project_key, type_id)
                    DO UPDATE SET name=$3, description=$4
                `, [project.key, iType.id, iType.name, iType.description || '']);

                const fieldsMeta = iType.fields || {};
                let   order      = 0;

                for (const [fieldKey, fieldMeta] of Object.entries(fieldsMeta)) {
                    const fieldType = mapFieldType(fieldMeta);
                    const options   = extractOptions(fieldMeta);
                    const question  = buildQuestion(fieldMeta.name, fieldType, options);

                    await pool.query(`
                        INSERT INTO jira_fields
                            (project_key, issue_type_id, field_key, field_name, field_type,
                             is_required, options, ai_question, display_order)
                        VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)
                        ON CONFLICT (project_key, issue_type_id, field_key)
                        DO UPDATE SET field_name=$4, field_type=$5, is_required=$6,
                                      options=$7::jsonb, ai_question=$8
                    `, [project.key, iType.id, fieldKey, fieldMeta.name,
                        fieldType, fieldMeta.required || false,
                        JSON.stringify(options), question, order++]);
                }
            }
            synced++;
        }

        return { ok: true, projectsSynced: synced };
    } catch (err) {
        const status = err.response?.status;
        const detail = err.response?.data?.errorMessages?.[0] || err.message;
        return { ok: false, error: `Jira API error ${status || ''}: ${detail}` };
    }
}

/* ══════════════════════════════════════════════════════════════
   CREATE TICKET in Jira (or mock if not configured)
   ══════════════════════════════════════════════════════════════ */
export async function createJiraTicket(jiraFields, draft) {
    if (!isConfigured()) {
        // Mock response for development / testing
        const mockKey = `${draft.project_key || 'INFRA'}-${Math.floor(Math.random() * 9000) + 1000}`;
        const mockUrl = `${JIRA_URL || 'https://yourcompany.atlassian.net'}/browse/${mockKey}`;
        console.log(`[Jira] MOCK ticket created: ${mockKey}`);
        return { ticketKey: mockKey, ticketUrl: mockUrl };
    }

    try {
        const res = await axios.post(
            `${JIRA_URL}/rest/api/3/issue`,
            { fields: jiraFields },
            { headers: jiraHeaders() }
        );
        const ticketKey = res.data.key;
        const ticketUrl = `${JIRA_URL}/browse/${ticketKey}`;
        console.log(`[Jira] Ticket created: ${ticketKey}`);
        return { ticketKey, ticketUrl };
    } catch (err) {
        const detail = JSON.stringify(err.response?.data || err.message);
        throw new Error(`Jira create failed: ${detail}`);
    }
}

/* ══════════════════════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════════════════════ */
function mapFieldType(fieldMeta) {
    const t  = fieldMeta?.schema?.type    || '';
    const c  = fieldMeta?.schema?.custom  || '';
    const it = fieldMeta?.schema?.items   || '';
    if (t === 'user')                        return 'user';
    if (t === 'date' || t === 'datetime')    return 'date';
    if (t === 'number')                      return 'number';
    if (t === 'array' && it === 'option')    return 'multiselect';
    if (t === 'option' || t === 'priority')  return 'select';
    if (c.includes('textarea'))              return 'textarea';
    if (t === 'string')                      return 'string';
    return 'string';
}

function extractOptions(fieldMeta) {
    return (fieldMeta.allowedValues || []).map(v => ({
        id:   v.id || v.value || '',
        name: v.name || v.value || v.displayName || '',
    }));
}

function buildQuestion(fieldName, fieldType, options) {
    if (options.length > 0)       return `Please select **${fieldName}**:`;
    if (fieldType === 'textarea')  return `Please describe **${fieldName}**:`;
    if (fieldType === 'user')      return `Who should be **${fieldName}**? (enter name or email)`;
    if (fieldType === 'date')      return `What is the **${fieldName}**? (YYYY-MM-DD)`;
    return `Please provide **${fieldName}**:`;
}
