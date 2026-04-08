/**
 * jiraService.js
 * Mock Spice Jira integration service.
 * Uses in-memory store for demo. Replace with real Jira API calls in production.
 * 
 * Production swap: Replace the mock functions with axios calls to:
 *   POST https://spice.company.com/rest/api/2/issue
 *   GET  https://spice.company.com/rest/api/2/issue/{issueId}
 */

import crypto from 'crypto';

// ── In-Memory Ticket Store ──────────────────────────────────────────────────
const tickets = new Map();

const STATUSES = ['Open', 'Assigned', 'In Progress', 'Pending Approval', 'Resolved', 'Closed'];

// Seed some demo tickets
function seedDemoTickets() {
    const demoTickets = [
        {
            id: 'SPICE-1001',
            summary: 'Create PostgreSQL database for payment-service',
            description: 'Need a new PostgreSQL RDS instance in AWS for the payment microservice.',
            type: 'Database Request',
            priority: 'High',
            status: 'In Progress',
            createdBy: 'user',
            createdAt: '2026-04-01T09:30:00Z',
            assignee: 'dba-team',
            slaHours: 24,
            timeline: [
                { status: 'Open', timestamp: '2026-04-01T09:30:00Z', handler: 'user', note: 'Ticket created' },
                { status: 'Assigned', timestamp: '2026-04-01T10:15:00Z', handler: 'dba-team', note: 'Assigned to DBA team' },
                { status: 'In Progress', timestamp: '2026-04-01T14:00:00Z', handler: 'rajesh.kumar', note: 'Database provisioning started' },
            ],
            comments: [
                { author: 'user', text: 'Please use db.t3.medium instance type', timestamp: '2026-04-01T09:35:00Z' },
                { author: 'rajesh.kumar', text: 'Creating RDS instance in ap-south-1', timestamp: '2026-04-01T14:05:00Z' },
            ]
        },
        {
            id: 'SPICE-1002',
            summary: 'EC2 instance for staging environment',
            description: 'Provision a t3.large EC2 for staging deployment.',
            type: 'Server Request',
            priority: 'Medium',
            status: 'Pending Approval',
            createdBy: 'user',
            createdAt: '2026-04-02T11:00:00Z',
            assignee: 'infra-team',
            slaHours: 48,
            timeline: [
                { status: 'Open', timestamp: '2026-04-02T11:00:00Z', handler: 'user', note: 'Ticket created' },
                { status: 'Assigned', timestamp: '2026-04-02T11:30:00Z', handler: 'infra-team', note: 'Auto-assigned to infra team' },
                { status: 'In Progress', timestamp: '2026-04-02T13:00:00Z', handler: 'amit.shah', note: 'Preparing CloudFormation template' },
                { status: 'Pending Approval', timestamp: '2026-04-03T09:00:00Z', handler: 'amit.shah', note: 'Awaiting manager approval for cost' },
            ],
            comments: [
                { author: 'amit.shah', text: 'Monthly cost estimate: $85/month. Needs manager approval.', timestamp: '2026-04-03T09:05:00Z' },
            ]
        },
        {
            id: 'SPICE-1003',
            summary: 'JFrog Artifactory access for CI/CD pipeline',
            description: 'Need read/write access to JFrog for the frontend team.',
            type: 'Access Request',
            priority: 'Low',
            status: 'Resolved',
            createdBy: 'user',
            createdAt: '2026-03-28T10:00:00Z',
            assignee: 'iam-team',
            slaHours: 12,
            timeline: [
                { status: 'Open', timestamp: '2026-03-28T10:00:00Z', handler: 'user', note: 'Ticket created' },
                { status: 'Assigned', timestamp: '2026-03-28T10:20:00Z', handler: 'iam-team', note: 'Assigned to IAM team' },
                { status: 'In Progress', timestamp: '2026-03-28T11:00:00Z', handler: 'priya.singh', note: 'Configuring LDAP group membership' },
                { status: 'Resolved', timestamp: '2026-03-28T14:00:00Z', handler: 'priya.singh', note: 'Access granted. User notified.' },
            ],
            comments: [
                { author: 'priya.singh', text: 'Access has been provisioned. Please log out and log back in.', timestamp: '2026-03-28T14:05:00Z' },
            ]
        }
    ];

    demoTickets.forEach(t => tickets.set(t.id, t));
}
seedDemoTickets();

// ── Service Methods ─────────────────────────────────────────────────────────

/**
 * Create a new ticket.
 */
export function createTicket({ summary, description, type, priority, createdBy }) {
    const id = `SPICE-${1000 + tickets.size + 1}`;
    const now = new Date().toISOString();

    const ticket = {
        id,
        summary,
        description: description || '',
        type: type || 'General',
        priority: priority || 'Medium',
        status: 'Open',
        createdBy: createdBy || 'anonymous',
        createdAt: now,
        assignee: null,
        slaHours: 24,
        timeline: [
            { status: 'Open', timestamp: now, handler: createdBy || 'anonymous', note: 'Ticket created' }
        ],
        comments: []
    };

    tickets.set(id, ticket);
    console.log(`[Jira] Created ticket: ${id} — ${summary}`);
    return ticket;
}

/**
 * Get a ticket by ID.
 */
export function getTicket(ticketId) {
    return tickets.get(ticketId.toUpperCase()) || null;
}

/**
 * Get all tickets for a user, or all if admin.
 */
export function listTickets(username, role) {
    const all = Array.from(tickets.values());
    if (role === 'admin') return all;
    return all.filter(t => t.createdBy === username);
}

/**
 * Get the full lifecycle timeline for a ticket.
 */
export function getTicketTimeline(ticketId) {
    const ticket = tickets.get(ticketId.toUpperCase());
    if (!ticket) return null;

    return {
        ticketId: ticket.id,
        summary: ticket.summary,
        currentStatus: ticket.status,
        slaHours: ticket.slaHours,
        createdAt: ticket.createdAt,
        assignee: ticket.assignee,
        stages: STATUSES,
        timeline: ticket.timeline,
        elapsed: Math.round((Date.now() - new Date(ticket.createdAt).getTime()) / 3600000)
    };
}

/**
 * Add a comment to a ticket.
 */
export function addComment(ticketId, author, text) {
    const ticket = tickets.get(ticketId.toUpperCase());
    if (!ticket) return null;

    const comment = {
        author,
        text,
        timestamp: new Date().toISOString()
    };
    ticket.comments.push(comment);
    console.log(`[Jira] Comment added to ${ticketId} by ${author}`);
    return comment;
}

/**
 * Update ticket status (for demo progression).
 */
export function updateStatus(ticketId, newStatus, handler, note) {
    const ticket = tickets.get(ticketId.toUpperCase());
    if (!ticket) return null;
    if (!STATUSES.includes(newStatus)) return null;

    ticket.status = newStatus;
    ticket.timeline.push({
        status: newStatus,
        timestamp: new Date().toISOString(),
        handler: handler || 'system',
        note: note || `Status changed to ${newStatus}`
    });

    if (newStatus === 'Assigned' && !ticket.assignee) {
        ticket.assignee = handler;
    }

    console.log(`[Jira] ${ticketId} status → ${newStatus}`);
    return ticket;
}
