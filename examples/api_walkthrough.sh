#!/usr/bin/env bash
#
# End-to-end example of the ssnsnuc.certificates API using curl.
# Mirrors exactly what the frontend does, useful as a reference for
# scripting/automation (e.g. a CI job that generates certificates on
# every event) or for verifying a fresh deployment works.
#
# Usage:
#   ./api_walkthrough.sh [base_url]
#
# Defaults to http://localhost:8000. Requires the backend to be running
# and this repo's templates/sample-certificate.png + sample-data/participants.csv
# to be present (run from the repo root, or adjust the paths below).

set -euo pipefail

BASE_URL="${1:-http://localhost:8000}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEMPLATE="$REPO_ROOT/templates/sample-certificate.png"
CSV="$REPO_ROOT/sample-data/participants.csv"

command -v jq >/dev/null 2>&1 || { echo "This script requires 'jq'. Install it and re-run."; exit 1; }

echo "Waiting for backend at $BASE_URL ..."
for i in $(seq 1 30); do
  if curl -sf "$BASE_URL/api/health" >/dev/null 2>&1; then
    echo "Backend is up."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "Backend did not respond after 30s — is it running? (docker compose up / uvicorn app.main:app)"
    exit 1
  fi
  sleep 1
done

echo "== 1. Create project =="
PROJECT=$(curl -sf -X POST "$BASE_URL/api/projects" \
  -H "Content-Type: application/json" \
  -d '{"name": "API Walkthrough Demo"}')
PROJECT_ID=$(echo "$PROJECT" | jq -r '.id')
echo "Created project $PROJECT_ID"

echo ""
echo "== 2. Upload certificate template =="
curl -sf -X POST "$BASE_URL/api/projects/$PROJECT_ID/template" \
  -F "file=@$TEMPLATE;type=image/png" > /dev/null
echo "Template uploaded"

echo ""
echo "== 3. Place a {{name}} text field =="
ELEMENTS='[
  {
    "type": "text", "x": 500, "y": 480, "width": 600, "height": 90,
    "content": "{{name}}", "font_family": "DejaVuSerif", "font_size": 52,
    "font_weight": "bold", "color": "#1B1F3B", "align": "center"
  },
  {
    "type": "text", "x": 400, "y": 600, "width": 800, "height": 50,
    "content": "for outstanding participation in {{event}} as {{position}}",
    "font_family": "DejaVuSans", "font_size": 24, "color": "#4B5163", "align": "center"
  }
]'
curl -sf -X PUT "$BASE_URL/api/projects/$PROJECT_ID/elements" \
  -H "Content-Type: application/json" \
  -d "$ELEMENTS" > /dev/null
echo "Elements placed"

echo ""
echo "== 4. Import participant CSV =="
CSV_RESULT=$(curl -sf -X POST "$BASE_URL/api/projects/$PROJECT_ID/csv" \
  -F "file=@$CSV;type=text/csv")
echo "$CSV_RESULT" | jq '{columns, row_count, unmapped_placeholders}'

echo ""
echo "== 5. Preview certificate #1 =="
curl -sf "$BASE_URL/api/projects/$PROJECT_ID/preview/0" -o /tmp/preview_row0.png
echo "Saved preview to /tmp/preview_row0.png"

echo ""
echo "== 6. Generate all certificates as a ZIP of PDFs =="
GENERATE_RESULT=$(curl -sf -X POST "$BASE_URL/api/projects/$PROJECT_ID/generate" \
  -H "Content-Type: application/json" \
  -d '{"format": "zip_pdf", "filename_field": "name"}')
echo "$GENERATE_RESULT" | jq '.'
JOB_ID=$(echo "$GENERATE_RESULT" | jq -r '.job_id')

echo ""
echo "== 7. Download the ZIP =="
OUT_ZIP="/tmp/${PROJECT_ID}_certificates.zip"
curl -sf "$BASE_URL/api/projects/$PROJECT_ID/generate/$JOB_ID/download" -o "$OUT_ZIP"
echo "Downloaded to $OUT_ZIP"
unzip -l "$OUT_ZIP"

echo ""
echo "Done. Project ID: $PROJECT_ID (visit $BASE_URL/docs to explore the full API)"
