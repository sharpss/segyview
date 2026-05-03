#!/usr/bin/env bash
set -euo pipefail

curl -sf http://localhost/healthz
curl -sf -X POST http://localhost/api/upload/init \
  -H 'Content-Type: application/json' \
  -d '{"fileName":"cube.segy","fileSize":100,"chunkSize":10}'
