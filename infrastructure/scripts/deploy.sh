#!/bin/bash
# deploy.sh — Build, push and deploy to EKS
# Usage: ./infrastructure/scripts/deploy.sh [--env prod|staging] [--tag v1.2.3]

set -euo pipefail

# ── Config ────────────────────────────────────────────────────
AWS_REGION="${AWS_REGION:-ap-south-1}"
AWS_ACCOUNT="${AWS_ACCOUNT:-$(aws sts get-caller-identity --query Account --output text)}"
ECR_BASE="${AWS_ACCOUNT}.dkr.ecr.${AWS_REGION}.amazonaws.com"
BACKEND_REPO="icici-helpdesk-backend"
FRONTEND_REPO="icici-helpdesk-frontend"
NAMESPACE="icici-helpdesk"
TAG="${TAG:-$(git rev-parse --short HEAD)}"
ENV="${ENV:-prod}"

echo "==> Deploying tag=${TAG} env=${ENV}"

# ── ECR Login ─────────────────────────────────────────────────
aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "$ECR_BASE"

# ── Build & Push Backend ──────────────────────────────────────
docker build -t "$BACKEND_REPO:$TAG" \
  -f infrastructure/docker/Dockerfile.backend .

docker tag "$BACKEND_REPO:$TAG" "$ECR_BASE/$BACKEND_REPO:$TAG"
docker tag "$BACKEND_REPO:$TAG" "$ECR_BASE/$BACKEND_REPO:latest"
docker push "$ECR_BASE/$BACKEND_REPO:$TAG"
docker push "$ECR_BASE/$BACKEND_REPO:latest"
echo "  [✓] Backend pushed: $TAG"

# ── Build & Push Frontend ─────────────────────────────────────
VITE_API_URL="${VITE_API_URL:-https://api.helpdesk.yourcompany.com}"
docker build -t "$FRONTEND_REPO:$TAG" \
  --build-arg "VITE_API_URL=$VITE_API_URL" \
  -f infrastructure/docker/Dockerfile.frontend .

docker tag "$FRONTEND_REPO:$TAG" "$ECR_BASE/$FRONTEND_REPO:$TAG"
docker tag "$FRONTEND_REPO:$TAG" "$ECR_BASE/$FRONTEND_REPO:latest"
docker push "$ECR_BASE/$FRONTEND_REPO:$TAG"
docker push "$ECR_BASE/$FRONTEND_REPO:latest"
echo "  [✓] Frontend pushed: $TAG"

# ── Kubernetes deploy ─────────────────────────────────────────
echo "==> Applying Kubernetes manifests..."

kubectl apply -f infrastructure/kubernetes/00-namespace.yaml
kubectl apply -f infrastructure/kubernetes/01-configmap.yaml
kubectl apply -f infrastructure/kubernetes/03-serviceaccount.yaml
kubectl apply -f infrastructure/kubernetes/backend/service.yaml
kubectl apply -f infrastructure/kubernetes/frontend/service.yaml
kubectl apply -f infrastructure/kubernetes/07-ingress.yaml

# Update image tags
kubectl set image deployment/helpdesk-backend \
  backend="$ECR_BASE/$BACKEND_REPO:$TAG" \
  -n "$NAMESPACE"

kubectl set image deployment/helpdesk-frontend \
  frontend="$ECR_BASE/$FRONTEND_REPO:$TAG" \
  -n "$NAMESPACE"

kubectl apply -f infrastructure/kubernetes/backend/hpa.yaml

# ── Wait for rollout ──────────────────────────────────────────
echo "==> Waiting for rollout..."
kubectl rollout status deployment/helpdesk-backend  -n "$NAMESPACE" --timeout=120s
kubectl rollout status deployment/helpdesk-frontend -n "$NAMESPACE" --timeout=120s

echo ""
echo "✅ Deploy complete — tag=$TAG"
echo "   Backend pods:"
kubectl get pods -n "$NAMESPACE" -l app=helpdesk-backend
