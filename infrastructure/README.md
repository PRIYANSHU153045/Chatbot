# Infrastructure — ICICI Lombard IT Helpdesk

## Directory Layout

```
infrastructure/
├── kubernetes/
│   ├── 00-namespace.yaml          Kubernetes namespace
│   ├── 01-configmap.yaml          Non-sensitive env vars
│   ├── 02-secrets-template.yaml   Secret template (do not commit real values)
│   ├── 03-serviceaccount.yaml     IRSA service account for S3 log access
│   ├── backend/
│   │   ├── deployment.yaml        Node.js API — 2 replicas, rolling update
│   │   ├── service.yaml           ClusterIP service (port 5000)
│   │   └── hpa.yaml               HPA: 2–6 pods, 70% CPU / 80% memory
│   ├── frontend/
│   │   ├── deployment.yaml        Nginx React SPA — 2 replicas
│   │   └── service.yaml           ClusterIP service (port 80)
│   └── 07-ingress.yaml            AWS ALB Ingress — HTTPS termination
├── docker/
│   ├── Dockerfile.backend         Multi-stage Node 20 Alpine image
│   ├── Dockerfile.frontend        Multi-stage Nginx image
│   └── nginx.conf                 Nginx config for React Router
└── scripts/
    ├── deploy.sh                  Build → push ECR → kubectl apply
    └── check-logs.sh              kubectl logs helper with jq tips
```

---

## Quick Start

### 1. Prerequisites
- EKS cluster running (1.28+)
- AWS Load Balancer Controller installed
- ECR repositories created
- RDS PostgreSQL accessible from EKS VPC

### 2. First-time Setup

```bash
# Apply namespace and base config
kubectl apply -f infrastructure/kubernetes/00-namespace.yaml
kubectl apply -f infrastructure/kubernetes/01-configmap.yaml

# Fill in real values then apply secrets
cp infrastructure/kubernetes/02-secrets-template.yaml /tmp/secrets.yaml
# edit /tmp/secrets.yaml ...
kubectl apply -f /tmp/secrets.yaml
rm /tmp/secrets.yaml   # never commit secrets
```

### 3. Deploy

```bash
# Set required vars
export AWS_ACCOUNT=123456789012
export AWS_REGION=ap-south-1
export VITE_API_URL=https://api.helpdesk.yourcompany.com

./infrastructure/scripts/deploy.sh
```

### 4. Check Pod Logs (stdout → `kubectl logs`)

All backend logs are structured JSON written to **stdout**, so `kubectl logs` works directly:

```bash
# Tail last 100 lines
./infrastructure/scripts/check-logs.sh backend

# Follow live
FOLLOW=1 ./infrastructure/scripts/check-logs.sh backend

# Pretty-print JSON
kubectl logs -n icici-helpdesk <pod> | jq '.'

# Filter only errors
kubectl logs -n icici-helpdesk <pod> | jq 'select(.level=="error")'

# Filter by service module
kubectl logs -n icici-helpdesk <pod> | jq 'select(.service=="tickets")'

# All pods at once
kubectl logs -n icici-helpdesk -l app=helpdesk-backend --prefix=true --tail=50
```

---

## S3 Log Structure

When `LOG_BUCKET` is set, logs are also uploaded to S3:

```
s3://<LOG_BUCKET>/
  logs/
    app/
      info/2026-05-19.log      # startup, request logs
      error/2026-05-19.log
    tickets/
      info/2026-05-19.log
      error/2026-05-19.log
    rca/
      info/2026-05-19.log
      error/2026-05-19.log
    roster/
      info/2026-05-19.log
      error/2026-05-19.log
    dynatrace/
      info/2026-05-19.log
      error/2026-05-19.log
    knowledge/
      info/2026-05-19.log
      error/2026-05-19.log
    auth/
      info/2026-05-19.log
      error/2026-05-19.log
    users/
      info/2026-05-19.log
      error/2026-05-19.log
```

### Fetch from S3

```bash
# Today's ticket errors
aws s3 cp s3://<LOG_BUCKET>/logs/tickets/error/$(date +%F).log -

# All errors from a specific date
for svc in app tickets rca roster dynatrace auth users; do
  aws s3 cp s3://<LOG_BUCKET>/logs/$svc/error/2026-05-19.log - 2>/dev/null
done

# Parse with jq
aws s3 cp s3://<LOG_BUCKET>/logs/tickets/error/$(date +%F).log - | jq '.'
```

---

## Log Format (JSON)

Every log line is a single JSON object:

```json
{
  "timestamp": "2026-05-19T01:00:00.000Z",
  "level":     "error",
  "service":   "tickets",
  "message":   "Jira API timeout",
  "pid":       1,
  "duration_ms": 15001
}
```

---

## User Roles

| Role | Access |
|------|--------|
| `admin` | Full access, manage users, all modules |
| `manager` | View all, approve RCAs, create tickets |
| `engineer` | Create RCAs, runbooks, raise tickets |
| `viewer` | Read-only across all modules |

Default credentials (change after first login):
- `admin` / `Admin@1234`
- `manager` / `Manager@1234`
- `user` (engineer) / `User@1234`

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | JWT signing secret (min 32 chars) |
| `AI_PROVIDER` | ✅ | `gemini` or `ollama` |
| `GEMINI_API_KEY` | if gemini | Google AI API key |
| `OLLAMA_BASE_URL` | if ollama | Ollama server URL |
| `DYNATRACE_ENV_URL` | optional | Dynatrace environment URL |
| `DYNATRACE_API_TOKEN` | optional | Dynatrace API token |
| `LOG_BUCKET` | optional | S3 bucket for log storage |
| `LOG_LEVEL` | optional | `debug\|info\|warn\|error` (default: `info`) |
| `JIRA_BASE_URL` | optional | Jira Cloud URL |
| `JIRA_API_TOKEN` | optional | Jira API token |
