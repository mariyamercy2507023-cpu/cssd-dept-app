#!/usr/bin/env bash
set -euo pipefail

ZIP_NAME="cssd-hospital-portal-$(date +%Y%m%d).zip"
zip -r "$ZIP_NAME" . \
  -x "*/node_modules/*" \
  -x "*/.next/*" \
  -x "*/.env" \
  -x "*/.env.local" \
  -x "*.zip" \
  -x "*/.DS_Store"

echo "Created clean archive: $ZIP_NAME"
