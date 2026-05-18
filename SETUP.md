# ICICI Lombard — IT Helpdesk AI Chatbot
## Complete Setup & API Documentation

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Prerequisites](#3-prerequisites)
4. [Installation & Local Setup](#4-installation--local-setup)
5. [Environment Variables](#5-environment-variables)
6. [AI Provider Configuration](#6-ai-provider-configuration)
7. [Jira Integration Setup](#7-jira-integration-setup)
8. [SAML SSO Setup (Production)](#8-saml-sso-setup-production)
9. [Active Directory Integration (Production)](#9-active-directory-integration-production)
10. [API Reference](#10-api-reference)
11. [Frontend Routes](#11-frontend-routes)
12. [Production Deployment](#12-production-deployment)

---

## 1. Project Overview

An AI-powered IT Helpdesk assistant for ICICI Lombard's infrastructure team.

**Core Features:**
| Feature | Description |
|---|---|
| AI Chat | Conversational IT assistant (Gemini / Ollama) |
| Jira Ticketing | AI-guided ticket creation with Jira integration |
| Knowledge Base | Document ingestion + RAG-based Q&A |
| Team Roster | Shift management with AD user search |
| RCA Reports | Root Cause Analysis lifecycle management |
| Runbooks | Incident resolution guides by app/category |
| AI Roster Generator | Auto-schedule generation via AI |
| Automation | AWS infrastructure requests |

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router v6 |
| Backend | Node.js 20, Express.js (ES Modules) |
| Database | PostgreSQL (AWS RDS or local) |
| AI — Cloud | Google Gemini 1.5 Flash / Pro |
| AI — Local | Ollama (Gemma 3 8B, Llama 3, etc.) |
| Auth | JWT (local) · SAML 2.0 (production SSO) |
| Directory | Active Directory / LDAP (production) |
| File Upload | Multer |
| Excel | xlsx (SheetJS) |

---

## 3. Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | ≥ 20.x | `node --version` |
| npm | ≥ 10.x | `npm --version` |
| PostgreSQL | ≥ 14 | Local or AWS RDS |
| Git | any | |
| Ollama | latest | Only if using local AI |

---

## 4. Installation & Local Setup

### 4.1 Clone & Install

```bash
git clone <repo-url>
cd "ChatBot -claude"

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 4.2 Database Setup

```sql
-- Create the database
CREATE DATABASE icici_helpdesk;

-- Tables are auto-created on first backend start via init functions
-- No manual schema migration needed
```

### 4.3 Configure Environment

```bash
cd backend
cp .env.example .env
# Edit .env with your values (see Section 5)
```

### 4.4 Start the Application

```bash
# Terminal 1 — Backend (port 5000)
cd backend
npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend
npm run dev
```

Access the app at: **http://localhost:5173**

Default credentials:
- Admin: `admin` / `Admin@1234`
- User:  `user`  / `User@1234`

---

## 5. Environment Variables

All variables go in `backend/.env`. Copy from `backend/.env.example`.

### 5.1 Core

```env
# PostgreSQL connection string
DATABASE_URL=postgresql://user:password@localhost:5432/icici_helpdesk

# JWT secret — change in production
JWT_SECRET=icici_lombard_helpdesk_secret_2025

# Server port
PORT=5000

# Default login credentials (change in production)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=Admin@1234
USER_USERNAME=user
USER_PASSWORD=User@1234

# JWT expiry
JWT_EXPIRES_IN=8h
```

### 5.2 AI Provider

```env
# Switch between 'gemini' (cloud) and 'ollama' (local)
AI_PROVIDER=gemini

# Gemini — https://aistudio.google.com/apikey
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-1.5-flash

# Ollama — run: ollama serve + ollama pull gemma3:8b
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=gemma3:8b

# Chat uses a separate key (can be the same)
GOOGLE_API_KEY=your-key-here
```

### 5.3 Jira Integration

```env
# Jira Cloud base URL (no trailing slash)
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_USER_EMAIL=your-email@company.com
# Generate at: https://id.atlassian.com/manage-profile/security/api-tokens
JIRA_API_TOKEN=your-atlassian-api-token
JIRA_DEFAULT_PROJECT=INFRA
```

### 5.4 SAML SSO (Production Only)

```env
# Disabled by default — set to 'true' only in production
SAML_ENABLED=false

SAML_ENTRY_POINT=https://your-idp.company.com/saml/sso
SAML_ISSUER=https://helpdesk.company.com
SAML_CALLBACK_URL=https://helpdesk.company.com/api/auth/saml/callback
SAML_CERT=<base64-encoded-idp-signing-certificate>
SAML_PRIVATE_KEY=<sp-private-key-pem-optional>
SAML_LOGOUT_URL=https://your-idp.company.com/saml/logout
SAML_ADMIN_GROUP=IT-Helpdesk-Admins

# Attribute name overrides (adjust per your IdP)
SAML_ATTR_EMAIL=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress
SAML_ATTR_DISPLAYNAME=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/displayname
SAML_ATTR_USERNAME=http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name
SAML_ATTR_GROUPS=http://schemas.microsoft.com/ws/2008/06/identity/claims/groups
```

### 5.5 Active Directory (Production Only)

```env
# Disabled by default — set to 'true' only in production
AD_ENABLED=false

AD_URL=ldap://dc01.company.com:389
# Use ldaps://dc01.company.com:636 for secure LDAP
AD_BASE_DN=DC=company,DC=com
AD_BIND_USER=CN=svc-helpdesk,OU=Service Accounts,DC=company,DC=com
AD_BIND_PASSWORD=service-account-password
AD_DOMAIN=company.com
AD_USER_OU=OU=Users,DC=company,DC=com
```

### 5.6 AWS (Optional)

```env
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
```

---

## 6. AI Provider Configuration

### 6.1 Google Gemini (Cloud — Recommended for Production)

1. Go to https://aistudio.google.com/apikey
2. Create API key
3. Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=<key>`

**Pros:** Reliable, fast, strong JSON extraction
**Cons:** Data leaves your network, per-token cost

### 6.2 Ollama (Local — Recommended for Privacy)

```bash
# Install Ollama
# Windows: https://ollama.com/download

# Pull the model
ollama pull gemma3:8b

# Start the server (runs on port 11434)
ollama serve
```

Set `AI_PROVIDER=ollama`, `OLLAMA_MODEL=gemma3:8b`.

**Other supported models:** `llama3:8b`, `mistral:7b`, `gemma2:9b`

**Pros:** 100% private, no API cost, works offline
**Cons:** Requires GPU for best performance, less reliable JSON extraction

### 6.3 Switching Providers

Only `AI_PROVIDER` needs to change — no code changes required.

---

## 7. Jira Integration Setup

### 7.1 Get API Token

1. Log in to https://id.atlassian.com
2. Go to **Security → API tokens → Create API token**
3. Copy the token (shown only once)

### 7.2 Configure & Sync

1. Set the 4 `JIRA_*` env vars in `.env`
2. Restart the backend
3. Open http://localhost:5173/tickets
4. Click **🔄 Sync Jira Structure**
5. This pulls all projects, issue types, and fields into PostgreSQL

### 7.3 Without Jira Access

The system works without Jira configured — mock data is seeded with 6 projects (INFRA, NETW, DBO, SEC, ACCESS, CLOUD) and common issue types. Tickets created without Jira will get mock keys (e.g., `INFRA-4231`).

---

## 8. SAML SSO Setup (Production)

### 8.1 Install Package

```bash
cd backend
npm install @node-saml/passport-saml passport
```

### 8.2 Configure IdP

Share the SP metadata with your IdP admin:
- **Entity ID (Issuer):** value of `SAML_ISSUER`
- **ACS URL:** value of `SAML_CALLBACK_URL`
- **NameID Format:** `urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress`

### 8.3 Enable & Uncomment Code

1. Set `SAML_ENABLED=true` in `.env`
2. Open `backend/src/modules/auth/services/samlService.js`
3. Uncomment the code block inside `buildSamlRoutes()`
4. Add `import passport from 'passport'` and `import { Strategy as SamlStrategy } from '@node-saml/passport-saml'` at the top
5. Restart backend

### 8.4 Login Flow

```
User → /login (shows SSO button) → /api/auth/saml/login
→ IdP (Okta/Azure AD/ADFS) → User logs in
→ POST /api/auth/saml/callback
→ JWT issued → redirected to /chat
```

---

## 9. Active Directory Integration (Production)

### 9.1 Install Package

```bash
cd backend
npm install ldapjs
```

### 9.2 Enable & Uncomment Code

1. Set `AD_ENABLED=true` and all `AD_*` env vars
2. Open `backend/src/modules/auth/services/adService.js`
3. Add `import ldap from 'ldapjs'` at top
4. Uncomment the code block inside `searchAdUsers()`
5. Restart backend

### 9.3 What AD Enables

- **Roster → Add Member:** Name field shows live autocomplete from AD
- Clicking an AD user auto-fills name, email, department
- Badge on the form changes from `MANUAL` → `AD CONNECTED`
- Both `AD_ENABLED=true` and manual entry work simultaneously

### 9.4 Network Requirements

- Backend server must reach the domain controller on **port 389** (LDAP) or **636** (LDAPS)
- Service account (`AD_BIND_USER`) needs read permission on Users OU

---

## 10. API Reference

Base URL: `http://localhost:5000` (development)

All protected endpoints require:
```
Authorization: Bearer <jwt-token>
```

---

### 10.1 Authentication — `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | No | Login with username + password |
| GET | `/api/auth/verify` | Yes | Verify token, returns user info |
| GET | `/api/auth/config` | No | Feature flags (samlEnabled, adEnabled) |
| GET | `/api/auth/saml/login` | No | Initiate SAML SSO (when enabled) |
| POST | `/api/auth/saml/callback` | No | SAML assertion callback |
| GET | `/api/auth/saml/metadata` | No | SP metadata XML for IdP |

**POST /api/auth/login**
```json
// Request
{ "username": "admin", "password": "Admin@1234" }

// Response
{ "token": "eyJ...", "role": "admin", "displayName": "IT Administrator" }
```

**GET /api/auth/config**
```json
// Response
{ "samlEnabled": false, "adEnabled": false, "loginMethod": "local" }
```

---

### 10.2 Tickets (Jira) — `/api/tickets`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/tickets/stats` | Yes | Dashboard stats (total, open, today, by_bot) |
| GET | `/api/tickets/history` | Yes | All submitted tickets from DB |
| GET | `/api/tickets/jira/projects` | Yes | Synced Jira projects |
| GET | `/api/tickets/jira/types/:projectKey` | Yes | Issue types for a project |
| GET | `/api/tickets/jira/fields/:projectKey/:typeId` | Yes | Fields for a project+type |
| POST | `/api/tickets/jira/sync` | Yes | Pull live structure from Jira API |
| POST | `/api/tickets/chat/start` | Yes | Start AI ticket creation session |
| POST | `/api/tickets/chat/:sessionId/message` | Yes | Send message to AI session |
| GET | `/api/tickets/chat/:sessionId` | Yes | Get current draft state |
| PUT | `/api/tickets/chat/:sessionId/field` | Yes | Edit a collected field |
| POST | `/api/tickets/chat/:sessionId/submit` | Yes | Create ticket in Jira |
| GET | `/api/tickets` | Yes | List legacy SPICE tickets |
| POST | `/api/tickets` | Yes | Create legacy SPICE ticket |
| GET | `/api/tickets/:id` | Yes | Get ticket by ID |
| GET | `/api/tickets/:id/timeline` | Yes | Get ticket lifecycle timeline |
| POST | `/api/tickets/:id/comments` | Yes | Add comment to ticket |
| PATCH | `/api/tickets/:id/status` | Yes | Update ticket status |

**POST /api/tickets/chat/start**
```json
// Request
{ "message": "Production server is down" }

// Response
{
  "sessionId": "admin-1716123456789",
  "message": "Which Jira project should this ticket be raised under?",
  "options": [
    { "label": "Infrastructure", "value": "INFRA", "description": "Cloud infra, EC2, EKS" },
    { "label": "Network", "value": "NETW", "description": "VPN, DNS, firewall" }
  ],
  "type": "chips",
  "draft": { "status": "selecting_project", ... }
}
```

**POST /api/tickets/chat/:sessionId/submit**
```json
// Response
{
  "ticketKey": "INFRA-4231",
  "ticketUrl": "https://company.atlassian.net/browse/INFRA-4231",
  "summary": "Production server AWS-EC2-001 is down"
}
```

---

### 10.3 Roster — `/api/roster`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/roster` | Yes | List all members with schedules |
| POST | `/api/roster` | Yes | Add new member |
| PUT | `/api/roster/:id` | Yes | Update member details / schedule |
| DELETE | `/api/roster/:id` | Yes | Remove member |
| GET | `/api/roster/teams` | Yes | Get valid team list |
| GET | `/api/roster/ad-search?q=name` | Yes | Search Active Directory users |
| POST | `/api/roster/generate-team` | Yes | AI-generate roster for a team |
| POST | `/api/roster/apply-bulk` | Yes | Apply AI-generated roster to DB |
| POST | `/api/roster/upload` | Yes | Upload Excel roster file |

**GET /api/roster/ad-search?q=amit**
```json
// Response (AD disabled)
{ "enabled": false, "users": [], "message": "AD integration is disabled." }

// Response (AD enabled)
{
  "enabled": true,
  "users": [
    {
      "displayName": "Amit Joshi",
      "username": "amitj",
      "email": "amit.joshi@company.com",
      "department": "Cloud Operations",
      "title": "Senior Engineer",
      "phone": "+91-22-12345678"
    }
  ]
}
```

---

### 10.4 Teams — `/api/teams`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/teams` | Yes | List all teams |
| POST | `/api/teams` | Yes | Create new team |
| GET | `/api/teams/:id` | Yes | Get team with members |
| PUT | `/api/teams/:id` | Yes | Rename team |
| DELETE | `/api/teams/:id` | Yes | Delete custom team |

---

### 10.5 RCA — `/api/rca`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/rca` | Yes | List all RCA reports |
| POST | `/api/rca` | Yes | Create new RCA |
| GET | `/api/rca/:id` | Yes | Get RCA details |
| PUT | `/api/rca/:id` | Yes | Update RCA |
| POST | `/api/rca/:id/submit` | Yes | Submit for approval |
| POST | `/api/rca/:id/approve` | Yes | Approve RCA |
| POST | `/api/rca/:id/reject` | Yes | Reject with reason |
| GET | `/api/rca/:id/comments` | Yes | Get comments |
| POST | `/api/rca/:id/comments` | Yes | Add comment |
| GET | `/api/rca/dashboard` | Yes | Dashboard metrics (MTTR, counts) |

**GET /api/rca/dashboard**
```json
{
  "total": 24,
  "open": 8,
  "closed": 12,
  "critical": 3,
  "pendingApproval": 4,
  "mttrMins": 180
}
```

---

### 10.6 Knowledge Base — `/api/knowledge` / `/api/documents`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/knowledge` | Yes | List all knowledge base docs |
| POST | `/api/knowledge` | Yes | Add document entry |
| DELETE | `/api/knowledge/:id` | Yes | Remove document |
| GET | `/api/documents` | Yes | List ingested document chunks |
| POST | `/api/ingest` | Yes | Upload & ingest document (PDF/TXT) |

---

### 10.7 Chat — `/api/chat`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/chat` | Yes | Send message, get AI response |

**POST /api/chat**
```json
// Request
{ "message": "How do I restart an EKS node?" }

// Response (streaming or JSON)
{ "response": "To restart an EKS node, follow these steps..." }
```

---

### 10.8 Automation — `/api/automation`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/automation` | Yes | List automation requests |
| POST | `/api/automation` | Yes | Create new AWS automation request |

---

### 10.9 Health Check

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | No | Server health + timestamp |
| GET | `/api/debug/db` | No | DB row count (dev only) |

---

## 11. Frontend Routes

| Path | Component | Description |
|---|---|---|
| `/login` | LoginPage | Authentication (local or SAML SSO) |
| `/chat` | ChatPage | AI assistant chatbot |
| `/tickets` | TicketsPage | Jira ticket management |
| `/knowledge` | KnowledgeBasePage | SOPs & document search |
| `/roster` | RosterPage | Team shift management |
| `/runbooks` | RunbooksPage | Incident runbook catalog |
| `/rca` | RcaDashboard | Root cause analysis reports |
| `/automation` | AutomationPage | AWS automation requests |
| `*` | → `/chat` | Default redirect |

---

## 12. Production Deployment

### 12.1 Required Changes Before Production

1. **Change all default passwords** in `.env`:
   ```env
   ADMIN_PASSWORD=<strong-password>
   USER_PASSWORD=<strong-password>
   JWT_SECRET=<random-256-bit-secret>
   ```

2. **Enable SAML SSO** (see Section 8)

3. **Enable AD Integration** (see Section 9)

4. **Set production DATABASE_URL** pointing to RDS or managed PostgreSQL

5. **Add CORS origin** in `backend/src/index.js`:
   ```js
   app.use(cors({ origin: 'https://helpdesk.yourcompany.com' }));
   ```

### 12.2 Build Frontend

```bash
cd frontend
npm run build
# Outputs to frontend/dist/
```

### 12.3 Environment-Specific Config

| Variable | Dev | Production |
|---|---|---|
| `SAML_ENABLED` | `false` | `true` |
| `AD_ENABLED` | `false` | `true` |
| `AI_PROVIDER` | `gemini` or `ollama` | `gemini` (or local GPU) |
| `DATABASE_URL` | local postgres | RDS / managed PG |
| `JWT_SECRET` | any string | random 256-bit |
| `ADMIN_PASSWORD` | `Admin@1234` | strong password |

### 12.4 Feature Flag Summary

| Feature | Flag | Default | Enable When |
|---|---|---|---|
| SAML SSO | `SAML_ENABLED=true` | `false` | IdP configured in prod |
| AD User Search | `AD_ENABLED=true` | `false` | DC reachable from backend |
| Jira Real API | `JIRA_API_TOKEN` set | mock | Office network / prod |
| Ollama AI | `AI_PROVIDER=ollama` | gemini | Local GPU available |

---

## Appendix A — Database Tables

| Table | Purpose |
|---|---|
| `documents` | Knowledge base chunks (RAG) |
| `roster_members` | Team members + schedules |
| `teams` | Team definitions |
| `rca_reports` | RCA lifecycle data |
| `rca_comments` | RCA comments |
| `jira_projects` | Synced Jira projects |
| `jira_issue_types` | Issue types per project |
| `jira_fields` | Fields per issue type |
| `ticket_drafts` | In-progress AI chat sessions |
| `jira_tickets_log` | Created ticket history |

---

## Appendix B — Adding a New Application in Roster/Tickets

1. Go to `/runbooks` or `/rca`
2. Click **🏢 Manage Apps** in the header
3. Type the application name (e.g., `NYSA`) → press Enter
4. The app is saved to `localStorage` and appears in:
   - Runbook filter bar
   - RCA filter bar
   - Service / Application dropdown in the New RCA form
   - Application dropdown in Write Runbook modal

---

*Document maintained by: IT Helpdesk Team*
*Last updated: May 2026*
