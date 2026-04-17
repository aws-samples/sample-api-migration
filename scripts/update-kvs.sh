#!/bin/bash

# Read outputs from CDK deployment
OUTPUTS=$(cat outputs.json)

# Extract values using jq
KVS_ARN=$(echo "$OUTPUTS" | jq -r '.DemoStack.KVSTOREARN')
APIGW_A_URL=$(echo "$OUTPUTS" | jq -r '.DemoStack.APIGATEWAYAURL')
APIGW_B1_URL=$(echo "$OUTPUTS" | jq -r '.DemoStack.APIGATEWAYB1URL')
APIGW_B2_URL=$(echo "$OUTPUTS" | jq -r '.DemoStack.APIGATEWAYB2URL')

# Get current ETAG
ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn="$KVS_ARN" --query 'ETag' --output text)

# Update Key Value Store
aws cloudfront-keyvaluestore update-keys \
  --kvs-arn="$KVS_ARN" \
  --if-match="$ETAG" \
  --puts "[{\"Key\": \"a\", \"Value\": \"$APIGW_A_URL\"},
           {\"Key\": \"b1\", \"Value\": \"$APIGW_B1_URL\"},
           {\"Key\": \"b2\", \"Value\": \"$APIGW_B2_URL\"}]"

echo "Key Value Store updated successfully"