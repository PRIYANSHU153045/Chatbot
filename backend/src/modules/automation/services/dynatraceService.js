/**
 * dynatraceService.js
 * Dynatrace REST API v2 client — acts as MCP tool layer.
 * Returns mock data when DYNATRACE_ENV_URL / DYNATRACE_API_TOKEN are not set.
 *
 * Required env vars:
 *   DYNATRACE_ENV_URL=https://abc12345.live.dynatrace.com
 *   DYNATRACE_API_TOKEN=dt0c01.XXXX...
 */

import axios from 'axios';

const DT_URL   = (process.env.DYNATRACE_ENV_URL   || '').replace(/\/$/, '');
const DT_TOKEN = process.env.DYNATRACE_API_TOKEN   || '';

export const isConfigured = () => Boolean(DT_URL && DT_TOKEN);

function client() {
    return axios.create({
        baseURL: `${DT_URL}/api/v2`,
        headers: { Authorization: `Api-Token ${DT_TOKEN}`, 'Content-Type': 'application/json' },
        timeout: 15000,
    });
}

/* ══════════════════════════════════════════════════════════════
   PROBLEMS
   ══════════════════════════════════════════════════════════════ */
export async function getProblems({ status = 'OPEN', limit = 10 } = {}) {
    if (!isConfigured()) return mockProblems();
    try {
        const { data } = await client().get('/problems', {
            params: { problemSelector: `status(${status})`, pageSize: limit },
        });
        return data.problems || [];
    } catch (err) {
        console.error('[DT] getProblems:', err.message);
        return [];
    }
}

export async function getProblemDetails(problemId) {
    if (!isConfigured()) return mockProblems()[0];
    try {
        const { data } = await client().get(`/problems/${problemId}`);
        return data;
    } catch (err) {
        console.error('[DT] getProblemDetails:', err.message);
        return null;
    }
}

/* ══════════════════════════════════════════════════════════════
   ENTITIES
   ══════════════════════════════════════════════════════════════ */
export async function getEntities({ type, limit = 20 } = {}) {
    if (!isConfigured()) return mockEntities(type);
    try {
        const params = { pageSize: limit };
        if (type) params.entitySelector = `type(${type})`;
        const { data } = await client().get('/entities', { params });
        return data.entities || [];
    } catch (err) {
        console.error('[DT] getEntities:', err.message);
        return [];
    }
}

/* ══════════════════════════════════════════════════════════════
   METRICS
   ══════════════════════════════════════════════════════════════ */
export async function getMetrics(metricSelector, from = 'now-2h') {
    if (!isConfigured()) return mockMetrics(metricSelector);
    try {
        const { data } = await client().get('/metrics/query', {
            params: { metricSelector, resolution: '5m', from },
        });
        return data.result || [];
    } catch (err) {
        console.error('[DT] getMetrics:', err.message);
        return [];
    }
}

/* ══════════════════════════════════════════════════════════════
   EVENTS
   ══════════════════════════════════════════════════════════════ */
export async function getEvents({ from = 'now-6h', limit = 20 } = {}) {
    if (!isConfigured()) return mockEvents();
    try {
        const { data } = await client().get('/events', {
            params: { from, pageSize: limit },
        });
        return data.events || [];
    } catch (err) {
        console.error('[DT] getEvents:', err.message);
        return [];
    }
}

/* ══════════════════════════════════════════════════════════════
   SLOs
   ══════════════════════════════════════════════════════════════ */
export async function getSLOs({ limit = 20 } = {}) {
    if (!isConfigured()) return mockSLOs();
    try {
        const { data } = await client().get('/slo', { params: { pageSize: limit } });
        return data.slo || [];
    } catch (err) {
        console.error('[DT] getSLOs:', err.message);
        return [];
    }
}

/* ══════════════════════════════════════════════════════════════
   DQL (Dynatrace Query Language — Grail platform)
   ══════════════════════════════════════════════════════════════ */
export async function executeDQL(query) {
    if (!isConfigured()) return { records: [], mock: true };
    try {
        const url = `${DT_URL}/platform/storage/query/v1/query:execute`;
        const { data } = await axios.post(url, { query }, {
            headers: {
                Authorization: `Api-Token ${DT_TOKEN}`,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
        });
        return data;
    } catch (err) {
        console.error('[DT] executeDQL:', err.message);
        return { records: [], error: err.message };
    }
}

/* ══════════════════════════════════════════════════════════════
   MOCK DATA (used when Dynatrace not configured)
   ══════════════════════════════════════════════════════════════ */
function mockProblems() {
    const now = Date.now();
    return [
        {
            problemId: 'P-DEMO-001',
            title: 'High CPU utilisation on web-prod-01',
            status: 'OPEN',
            severity: 'PERFORMANCE',
            impactLevel: 'APPLICATION',
            startTime: now - 3_600_000,
            affectedEntities: [{ entityId: { id: 'HOST-DEMO-1' }, name: 'web-prod-01' }],
        },
        {
            problemId: 'P-DEMO-002',
            title: 'Database connection pool exhausted on db-prod-01',
            status: 'OPEN',
            severity: 'ERROR',
            impactLevel: 'SERVICE',
            startTime: now - 7_200_000,
            affectedEntities: [{ entityId: { id: 'SERVICE-DEMO-1' }, name: 'UserAuthService' }],
        },
        {
            problemId: 'P-DEMO-003',
            title: 'Response time degradation — PaymentAPI',
            status: 'RESOLVED',
            severity: 'SLOWDOWN',
            impactLevel: 'SERVICE',
            startTime: now - 86_400_000,
            endTime: now - 79_200_000,
            affectedEntities: [{ entityId: { id: 'SERVICE-DEMO-2' }, name: 'PaymentAPI' }],
        },
    ];
}

function mockEntities(type) {
    if (type === 'HOST') return [
        { entityId: 'HOST-DEMO-1', displayName: 'web-prod-01',  properties: { cpuCores: 8,  memoryTotal: 16384 } },
        { entityId: 'HOST-DEMO-2', displayName: 'web-prod-02',  properties: { cpuCores: 8,  memoryTotal: 16384 } },
        { entityId: 'HOST-DEMO-3', displayName: 'db-prod-01',   properties: { cpuCores: 16, memoryTotal: 65536 } },
        { entityId: 'HOST-DEMO-4', displayName: 'cache-prod-01',properties: { cpuCores: 4,  memoryTotal: 8192  } },
    ];
    if (type === 'SERVICE') return [
        { entityId: 'SERVICE-DEMO-1', displayName: 'UserAuthService',   properties: { serviceType: 'WEB_REQUEST_SERVICE'   } },
        { entityId: 'SERVICE-DEMO-2', displayName: 'PaymentAPI',        properties: { serviceType: 'WEB_REQUEST_SERVICE'   } },
        { entityId: 'SERVICE-DEMO-3', displayName: 'ClaimsProcessor',   properties: { serviceType: 'BACKGROUND_ACTIVITY'   } },
        { entityId: 'SERVICE-DEMO-4', displayName: 'NotificationSvc',   properties: { serviceType: 'MESSAGING_SERVICE'     } },
    ];
    if (type === 'PROCESS_GROUP_INSTANCE') return [
        { entityId: 'PG-DEMO-1', displayName: 'java:UserAuthService (web-prod-01)' },
        { entityId: 'PG-DEMO-2', displayName: 'node:PaymentAPI (web-prod-02)' },
    ];
    return [
        { entityId: 'ENTITY-DEMO-1', displayName: 'Kubernetes cluster: prod-eks-01' },
        { entityId: 'ENTITY-DEMO-2', displayName: 'Kubernetes cluster: staging-eks-01' },
    ];
}

function mockMetrics(selector = '') {
    const label = selector.includes('mem') ? 'Memory Usage %' : selector.includes('response') ? 'Response Time (ms)' : 'CPU Usage %';
    const vals  = selector.includes('response') ? [210, 245, 310, 280, 196] : [42, 67, 55, 71, 48];
    return [{
        metricId: selector || 'builtin:host.cpu.usage',
        resolution: '5m',
        data: [{
            dimensionMap: { 'dt.entity.host': 'HOST-DEMO-1' },
            timestamps: Array.from({ length: 5 }, (_, i) => Date.now() - (4 - i) * 300_000),
            values: vals,
            label,
        }],
    }];
}

function mockEvents() {
    const now = Date.now();
    return [
        { eventId: 'E-DEMO-1', title: 'Deployment: PaymentAPI v2.4.1',      eventType: 'CUSTOM_DEPLOYMENT',     startTime: now - 3_600_000 },
        { eventId: 'E-DEMO-2', title: 'Config change on web-prod-01',        eventType: 'CUSTOM_CONFIGURATION',  startTime: now - 7_200_000 },
        { eventId: 'E-DEMO-3', title: 'Auto-scaling: added 2 nodes to prod', eventType: 'CUSTOM_ANNOTATION',     startTime: now - 14_400_000 },
    ];
}

function mockSLOs() {
    return [
        { id: 'SLO-DEMO-1', name: 'PaymentAPI Availability',       status: 'SUCCESS', evaluatedPercentage: 99.71, target: 99.9,  timeframe: '-30d' },
        { id: 'SLO-DEMO-2', name: 'LoginService Response Time',    status: 'WARNING', evaluatedPercentage: 98.10, target: 99.0,  timeframe: '-30d' },
        { id: 'SLO-DEMO-3', name: 'ClaimsProcessor Throughput',    status: 'SUCCESS', evaluatedPercentage: 100,   target: 99.5,  timeframe: '-30d' },
        { id: 'SLO-DEMO-4', name: 'API Gateway Error Rate < 0.1%', status: 'FAILURE', evaluatedPercentage: 0.35,  target: 99.9,  timeframe: '-30d' },
    ];
}
