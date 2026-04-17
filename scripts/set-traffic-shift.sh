#!/bin/bash

if [ $# -lt 1 ] || [ $# -gt 2 ]; then
    echo "Usage: $0 <target-percentage> <duration-seconds>"
    echo "Example: $0 50 60    # Gradually increase to 50% over 60 seconds"
    exit 1
fi

TARGET_PERCENTAGE="$1"
DURATION_SECONDS="$2"

# Read KVS ARN from outputs
KVS_ARN=$(jq -r '.DemoStack.KVSTOREARN' < outputs.json)

# Get current traffic split value
ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn="$KVS_ARN" --query 'ETag' --output text)
CURRENT_TRAFFIC=$(aws cloudfront-keyvaluestore get-key --kvs-arn="$KVS_ARN" --key="traffic-split" --query 'Value' --output text 2>/dev/null || echo "0")

# Gradual update
STEPS=$(echo "scale=0; $DURATION_SECONDS/10" | bc -l)  # Update every 10 seconds
INCREMENT=$(echo "scale=2; ($TARGET_PERCENTAGE-$CURRENT_TRAFFIC)/$STEPS" | bc -l)

echo "Gradually changing traffic split from $CURRENT_TRAFFIC% to $TARGET_PERCENTAGE% over $DURATION_SECONDS seconds, with $STEPS steps of approximately $INCREMENT% each (every 10 seconds)."

# Create log file
TIMESTAMP=$(date '+%Y%m%d_%H%M%S')
LOG_FILE="logs/traffic-shift_${TIMESTAMP}.log"
mkdir -p logs
echo "timestamp,current_percentage,i,steps" > "$LOG_FILE"

for ((i=1; i<=STEPS; i++)); do
    CURRENT_PERCENTAGE=$(echo "scale=2; $CURRENT_TRAFFIC+$i*($TARGET_PERCENTAGE-$CURRENT_TRAFFIC)/$STEPS" | bc -l)
    if [ $i -eq "$STEPS" ]; then
        CURRENT_PERCENTAGE=$TARGET_PERCENTAGE
    fi

    # Run KVS update in background
    (
        ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn="$KVS_ARN" --query 'ETag' --output text)
        aws cloudfront-keyvaluestore update-keys \
            --kvs-arn="$KVS_ARN" \
            --if-match="$ETAG" \
            --puts "[{\"Key\": \"traffic-split\", \"Value\": \"$CURRENT_PERCENTAGE\"}]"
    ) &
    
    echo "Step $i/$STEPS: Traffic split updated to $CURRENT_PERCENTAGE%"

    # Log with compatible timestamp
    if command -v gdate >/dev/null 2>&1; then
        TIMESTAMP=$(gdate '+%Y-%m-%d %H:%M:%S.%3N')
    else
        TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
    fi
    echo "$TIMESTAMP,$CURRENT_PERCENTAGE,$i,$STEPS" >> "$LOG_FILE"
    
    # Wait 10 seconds before next update (except for the last step)
    if [ $i -lt "$STEPS" ]; then
        sleep 10
    fi
done

echo "Traffic split gradually increased to: $TARGET_PERCENTAGE%"
