import cf from 'cloudfront';

// Fails if no key value store associated with the function
const kvsHandle = cf.kvs();

function parseHeaders(headers) {
    let authBasic;
    if(headers && headers.authorization && headers.authorization.value.startsWith('Basic ')) {
        let authBasicBase64 = headers.authorization.value.substring(6)
        authBasic = {
            username: atob(authBasicBase64).split(':')[0], 
            password: atob(authBasicBase64).split(':')[1]
        }
    }
    return authBasic;
}

// Hash function to compute consistent hash code for a string, returns non-negative integer
String.prototype.hashCode = function() {
    var hash = 0, i = 0, len = this.length;
    while ( i < len ) {
        hash  = ((hash << 5) - hash + this.charCodeAt(i++)) << 0;
    }
    return hash + Math.pow(2,31);
};

function isShiftCandidate(username, trafficSplit){
    console.log(`username=${username}, trafficSplit=${trafficSplit}, hashCode=${username.hashCode()%100}`);
    return username.hashCode() % 100 < trafficSplit ? true : false;
}

async function getValueFromKey(key) {
    try {
        return await kvsHandle.get(key);
    } catch (err) {
        console.log(`Kvs key lookup failed for ${key}: ${err}`);
        return null;
    }
}

function buildResponse(statusCode, statusDescription, headers, body) {
    return {
        statusCode: statusCode,
        statusDescription: statusDescription,
        headers: headers,
        body: body
    };
}

const getTrafficSplit = async () => {
    const value = await getValueFromKey('traffic-split');
    return value ? parseInt(value) : 0;
}

async function handler(event) {
    const request = event.request;
    console.log(`Incoming request: ${JSON.stringify(request)}`);
    const trafficSplit = await getTrafficSplit();
    const DEFAULT_API = 'a';

    // Parse headers for basic auth
    const authBasic = parseHeaders(request.headers);
    if (!authBasic || !authBasic.username) {
        console.log('Missing or invalid Authorization header, blocking request.');
        return buildResponse(401, 'Unauthorized', {}, 'Missing or invalid Authorization header');
    }

    // Check if user is candidate for traffic shift. If not, return original request.
    if(!isShiftCandidate(authBasic.username, trafficSplit)) {
        console.log(`User ${authBasic.username} is not a candidate for traffic shift, allowing original request to proceed.`);
        let redirectUrl = await getValueFromKey(DEFAULT_API);
        return buildResponse(302, 'Found', { "location": { "value": redirectUrl } }, ''); // Redirect
    }

    // If candidate, proceed to route based on path
    // Map to new API Gateway host based on path
    var redirectUrl = await getValueFromKey(request.uri.split('/')[1]);
    if(!redirectUrl){
        console.log(`No target host mapping found for path ${request.uri}, defaulting to DEFAULT_API=${DEFAULT_API}`);
        redirectUrl = await getValueFromKey(DEFAULT_API);
        if (!redirectUrl) {
            return buildResponse(404, 'Not Found', {}, 'No target host mapping found');
        }
    }
    // Construct full redirect URL with path and query parameters
    console.log(`Target host for user ${authBasic.username} and path ${request.uri} is ${redirectUrl}`);
    return buildResponse(302, 'Found', { "location": { "value": redirectUrl } }, ''); // Redirect
}