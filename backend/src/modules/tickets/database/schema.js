import pool from '../../../common/database/db.js';
import { seedJiraStructure, seedDefaultRules } from './seed.js';

export async function initTicketTables() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS jira_projects (
            id           SERIAL PRIMARY KEY,
            jira_key     VARCHAR(50)  UNIQUE NOT NULL,
            name         VARCHAR(200) NOT NULL,
            description  TEXT,
            project_type VARCHAR(100),
            synced_at    TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS jira_issue_types (
            id          SERIAL PRIMARY KEY,
            project_key VARCHAR(50)  NOT NULL,
            type_id     VARCHAR(100) NOT NULL,
            name        VARCHAR(200) NOT NULL,
            description TEXT,
            UNIQUE(project_key, type_id)
        );

        CREATE TABLE IF NOT EXISTS jira_fields (
            id             SERIAL PRIMARY KEY,
            project_key    VARCHAR(50)  NOT NULL,
            issue_type_id  VARCHAR(100) NOT NULL,
            field_key      VARCHAR(200) NOT NULL,
            field_name     VARCHAR(200) NOT NULL,
            field_type     VARCHAR(100) NOT NULL DEFAULT 'string',
            is_required    BOOLEAN      DEFAULT false,
            options        JSONB        DEFAULT '[]',
            ai_question    TEXT,
            display_order  INT          DEFAULT 0,
            UNIQUE(project_key, issue_type_id, field_key)
        );

        CREATE TABLE IF NOT EXISTS ticket_drafts (
            id                 SERIAL PRIMARY KEY,
            session_id         VARCHAR(120) UNIQUE NOT NULL,
            project_key        VARCHAR(50),
            issue_type_id      VARCHAR(100),
            issue_type_name    VARCHAR(200),
            collected_fields   JSONB DEFAULT '{}',
            pending_field_keys JSONB DEFAULT '[]',
            current_field_key  VARCHAR(200),
            conversation       JSONB DEFAULT '[]',
            status             VARCHAR(40) DEFAULT 'selecting_project',
            jira_ticket_key    VARCHAR(100),
            jira_ticket_url    TEXT,
            created_at         TIMESTAMP DEFAULT NOW(),
            updated_at         TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ticket_rules (
            id                   SERIAL PRIMARY KEY,
            name                 VARCHAR(200) NOT NULL,
            description          TEXT,
            triggers             JSONB  DEFAULT '[]',
            project_key          VARCHAR(50),
            issue_type_id        VARCHAR(100),
            issue_type_name      VARCHAR(200),
            priority             VARCHAR(50)  DEFAULT 'Medium',
            pre_filled_fields    JSONB  DEFAULT '{}',
            steps                JSONB  DEFAULT '[]',
            recommendation_msg   TEXT,
            is_active            BOOLEAN DEFAULT true,
            display_order        INT     DEFAULT 0,
            created_at           TIMESTAMP DEFAULT NOW(),
            updated_at           TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS jira_tickets_log (
            id           SERIAL PRIMARY KEY,
            ticket_key   VARCHAR(100),
            project_key  VARCHAR(50),
            issue_type   VARCHAR(200),
            summary      TEXT,
            priority     VARCHAR(50),
            status       VARCHAR(50) DEFAULT 'Open',
            fields_json  JSONB,
            jira_url     TEXT,
            draft_id     INT,
            created_by   VARCHAR(100) DEFAULT 'bot',
            created_at   TIMESTAMP DEFAULT NOW()
        );
    `);

    await seedJiraStructure();
    await seedDefaultRules();
    console.log('[Tickets] Tables ready');
}
