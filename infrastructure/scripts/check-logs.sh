#!/bin/bash
# check-logs.sh — Quick log inspection for EKS pods
# Usage: ./infrastructure/scripts/check-logs.sh [backend|frontend] [--tail 100] [--follow]

set -euo pipefail

NAMESPACE="icici-helpdesk"
SERVICE="${1:-backend}"
TAIL="${TAIL:-100}"
FOLLOW="${FOLLOW:-}"

case "$SERVICE" in
  backend)  LABEL="app=helpdesk-backend"  ;;
  frontend) LABEL="app=helpdesk-frontend" ;;
  *)        echo "Usage: $0 [backend|frontend]"; exit 1 ;;
esac

# Get first pod for the service
POD=$(kubectl get pods -n "$NAMESPACE" -l "$LABEL" -o jsonpath='{.items[0].metadata.name}')

if [[ -z "$POD" ]]; then
  echo "No pods found for $LABEL in namespace $NAMESPACE"
  exit 1
fi

echo "==> Pod: $POD"
echo "==> Showing last $TAIL lines of stdout (kubectl logs):"
echo ""

if [[ -n "$FOLLOW" ]]; then
  kubectl logs -n "$NAMESPACE" "$POD" --tail="$TAIL" -f
else
  kubectl logs -n "$NAMESPACE" "$POD" --tail="$TAIL"
fi

# ── Pretty-print JSON logs ─────────────────────────────────────────────────
# Pipe through jq for readable output:
#   kubectl logs -n icici-helpdesk <pod> | jq '.'
#
# Filter only errors:
#   kubectl logs -n icici-helpdesk <pod> | jq 'select(.level=="error")'
#
# Filter by service:
#   kubectl logs -n icici-helpdesk <pod> | jq 'select(.service=="tickets")'
#
# Show S3 log path:
#   s3://<LOG_BUCKET>/logs/<service>/<info|error>/YYYY-MM-DD.log
#
# Fetch from S3:
#   aws s3 cp s3://<LOG_BUCKET>/logs/tickets/error/$(date +%F).log -
