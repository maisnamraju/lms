#!/usr/bin/env bash
set -euo pipefail

ADMIN_URL="http://localhost:3903"
ADMIN_TOKEN="s3cr3t_admin_t0k3n"
HEADER="Authorization: Bearer $ADMIN_TOKEN"

echo "Waiting for Garage admin API..."
until curl -sf -H "$HEADER" "$ADMIN_URL/v1/health" > /dev/null 2>&1; do
  sleep 1
done
echo "Garage is ready"

# Get full node ID
NODE_ID=$(curl -sf -H "$HEADER" "$ADMIN_URL/v1/status" | python3 -c "import sys,json; print(json.load(sys.stdin)['node'])")
echo "Node ID: $NODE_ID"

# Assign layout (zone=dc1, capacity=1G, tags=[])
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v1/layout" \
  -d "[{\"id\":\"$NODE_ID\",\"zone\":\"dc1\",\"capacity\":1073741824,\"tags\":[]}]" > /dev/null

# Apply layout
LAYOUT_VERSION=$(curl -sf -H "$HEADER" "$ADMIN_URL/v1/layout" | python3 -c "import sys,json; print(json.load(sys.stdin)['version']+1)")
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v1/layout/apply" \
  -d "{\"version\":$LAYOUT_VERSION}" > /dev/null
echo "Layout applied"

# Create API key
KEY_JSON=$(curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v1/key" \
  -d '{"name":"lms-app"}')
ACCESS_KEY=$(echo "$KEY_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['accessKeyId'])")
SECRET_KEY=$(echo "$KEY_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['secretAccessKey'])")
echo "Access Key: $ACCESS_KEY"
echo "Secret Key: $SECRET_KEY"

# Create bucket (v1: create empty, then add global alias)
BUCKET_JSON=$(curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v1/bucket" \
  -d '{}')
BUCKET_ID=$(echo "$BUCKET_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# Add global alias
curl -sf -X PUT -H "$HEADER" \
  "$ADMIN_URL/v1/bucket/alias/global?id=$BUCKET_ID&alias=lms-media" > /dev/null
echo "Bucket 'lms-media' created"

# Allow key to access bucket
curl -sf -X POST -H "$HEADER" -H "Content-Type: application/json" \
  "$ADMIN_URL/v1/bucket/allow" \
  -d "{\"bucketId\":\"$BUCKET_ID\",\"accessKeyId\":\"$ACCESS_KEY\",\"permissions\":{\"read\":true,\"write\":true,\"owner\":true}}" > /dev/null
echo "Key authorized on bucket"

echo ""
echo "Add these to your .env file:"
echo "S3_ENDPOINT=http://localhost:3900"
echo "S3_REGION=garage"
echo "S3_BUCKET=lms-media"
echo "S3_ACCESS_KEY=$ACCESS_KEY"
echo "S3_SECRET_KEY=$SECRET_KEY"
