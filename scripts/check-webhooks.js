const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Manually load .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envConfig = dotenv.parse(fs.readFileSync(envPath));
  for (const k in envConfig) {
    process.env[k] = envConfig[k];
  }
}

const CDP_API_KEY_ID = process.env.CDP_API_KEY_ID;
const CDP_API_KEY_SECRET = process.env.CDP_API_KEY_SECRET;

if (!CDP_API_KEY_ID || !CDP_API_KEY_SECRET) {
  console.error('Missing CDP_API_KEY_ID or CDP_API_KEY_SECRET');
  process.exit(1);
}

function generateJwt(method, requestPath) {
  // Fix key formatting
  let privateKeyString = CDP_API_KEY_SECRET.replace(/\\n/g, '\n').trim();
  
  // Ensure we have a valid key object or string
  let keyObject;
  try {
      keyObject = crypto.createPrivateKey(privateKeyString);
  } catch (e) {
      console.error(`Failed to parse private key. Error: ${e.message}`);
      process.exit(1);
  }

  // The URI claim must NOT include the protocol (https://)
  // It should be like: GET api.cdp.coinbase.com/platform/v2/data/webhooks/subscriptions
  const host = 'api.cdp.coinbase.com';
  const uri = `${method} ${host}${requestPath}`;

  return jwt.sign(
    {
      iss: 'cdp',
      nbf: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 120,
      sub: CDP_API_KEY_ID,
      uri,
    },
    keyObject, 
    {
      algorithm: 'ES256',
      keyid: CDP_API_KEY_ID,
      header: {
        nonce: crypto.randomBytes(16).toString('hex'),
      }
    }
  );
}

async function listSubscriptions() {
  const method = 'GET';
  const host = 'api.cdp.coinbase.com';
  const requestPath = '/platform/v2/data/webhooks/subscriptions';
  
  const token = generateJwt(method, requestPath);

  console.log('Fetching subscriptions...');

  const response = await fetch(`https://${host}${requestPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('Failed to list subscriptions:', response.status, text);
    return;
  }

  const data = await response.json();
  console.log('Subscriptions:', JSON.stringify(data, null, 2));
}

async function listEvents() {
    // Attempt 2: /platform/v2/events
    const method = 'GET';
    const host = 'api.cdp.coinbase.com';
    const requestPath = '/platform/v2/events'; 
    
    const token = generateJwt(method, requestPath);
  
    console.log(`\nFetching events (Attempting ${requestPath})...`);
  
    const response = await fetch(`https://${host}${requestPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });
  
    if (!response.ok) {
      const text = await response.text();
      console.error('Failed to list events:', response.status, text);
      return;
    }
  
    const data = await response.json();
    console.log('Events:', JSON.stringify(data, null, 2));
  }

async function main() {
    await listSubscriptions();
    try {
        await listEvents();
    } catch (e) {
        console.log("Could not list events (endpoint might be different).");
    }
}

main().catch(console.error);

