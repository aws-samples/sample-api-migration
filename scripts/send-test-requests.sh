#!/bin/bash

if [ $# -eq 0 ]; then
    echo "Usage: $0 <duration-in-seconds>"
    echo "Example: $0 60"
    exit 1
fi

DURATION="$1"

# Get CloudFront domain from outputs
CLOUDFRONT_URL=$(jq -r '.DemoStack.CLOUDFRONTDOMAINNAME' < outputs.json)

# Create log file with timestamp
TIMESTAMP=$(date '+%Y%m%d_%H%M%S')
LOG_FILE="logs/requests_${TIMESTAMP}.log"
mkdir -p logs
echo "timestamp,status,response,endpoint" > "$LOG_FILE"

echo "Sending requests for $DURATION seconds to https://$CLOUDFRONT_URL"

START_TIME=$(date +%s)
END_TIME=$((START_TIME + DURATION))
i=1

sendReq() {
    (
        # Use date command compatible with both Linux and macOS
        if command -v gdate >/dev/null 2>&1; then
            TIMESTAMP=$(gdate '+%Y-%m-%d %H:%M:%S.%3N')
        else
            TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
        fi
        
        # Send 33% to B1, 66% to B2 (every 3 requests: 1 to B1, 2 to B2)
        REMAINDER=$((i % 3))
        if [ $REMAINDER -eq 1 ]; then
            ENDPOINT="/b1"
        else
            ENDPOINT="/b2"
        fi
        
        RAND_USERNAME=$(openssl rand -base64 20 | sed -E 's/(.)\1+/\1/g')
        AUTHZ="Authorization:Basic $(echo -n "$RAND_USERNAME":pass | base64)"
        RESPONSE=$(curl -s -w "%{http_code}" -H "$AUTHZ" -L "https://$CLOUDFRONT_URL$ENDPOINT")
        STATUS="${RESPONSE: -3}"
        BODY="${RESPONSE%???}"
        
        echo "$TIMESTAMP,$STATUS,\"$BODY\",$ENDPOINT" >> "$LOG_FILE"
        echo "[$i] $TIMESTAMP - Status: $STATUS - Response: $BODY - Endpoint: $ENDPOINT"
    ) &
};
export -f sendReq;

while [ "$(date +%s)" -lt "$END_TIME" ]; do 
    sendReq
    ((i++))
    sleep 0.05
done

echo "Completed $((i-1)) requests in $DURATION seconds. Results saved to $LOG_FILE"
