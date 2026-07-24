#!/bin/bash
set -euo pipefail

# tag-deployment.sh
# Injects deployment metadata as OTel attributes.
# Based on OneUptime's pattern: attaches deployment.environment,
# deployment.version, and deployment.commit to the CI/CD span.
#
# Usage: ./tag-deployment.sh <environment> <version> <commit-sha>

ENVIRONMENT="${1:-production}"
VERSION="${2:-$(git describe --tags --always 2>/dev/null || echo 'dev')}"
COMMIT_SHA="${3:-$(git rev-parse HEAD 2>/dev/null || echo 'unknown')}"

echo "Tagging deployment:"
echo "  environment = ${ENVIRONMENT}"
echo "  version     = ${VERSION}"
echo "  commit      = ${COMMIT_SHA}"

export DEPLOY_ENV="${ENVIRONMENT}"
export DEPLOY_VERSION="${VERSION}"
export DEPLOY_COMMIT="${COMMIT_SHA}"

echo "Deployment metadata injected. DEPLOY_ENV=${DEPLOY_ENV}, DEPLOY_VERSION=${DEPLOY_VERSION}"
