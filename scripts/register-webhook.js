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

// Config
const WEBHOOK_URL = 'https://9a4d2125b645.ngrok-free.app/api/webhooks/cdp';

if (!CDP_API_KEY_ID || !CDP_API_KEY_SECRET) {
  console.error('Missing CDP_API_KEY_ID or CDP_API_KEY_SECRET');
  process.exit(1);
}

function generateJwt(method, url) {
  const privateKey = CDP_API_KEY_SECRET.replace(/\\n/g, '\n');
  
  const uri = `${method} api.cdp.coinbase.com/platform/v2/data/webhooks/subscriptions`;

  return jwt.sign(
    {
      iss: 'cdp',
      nbf: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 120,
      sub: CDP_API_KEY_ID,
      uri,
    },
    privateKey,
    {
      algorithm: 'ES256',
      keyid: CDP_API_KEY_ID,
      header: {
        nonce: crypto.randomBytes(16).toString('hex'),
      }
    }
  );
}

async function registerWebhook() {
  const method = 'POST';
  const host = 'api.cdp.coinbase.com';
  const path = '/platform/v2/data/webhooks/subscriptions';
  
  const token = generateJwt(method, `${host}${path}`);

  const body = {
    description: "Silicon Jesus POS Webhook",
    eventTypes: [
      "payment_link.payment.success",
      "payment_link.payment.failed",
      "payment_link.payment.expired"
    ],
    target: {
      type: "webhook", // Trying explicit type if required, though docs implied inference
      url: WEBHOOK_URL
      // method: "POST" // Docs show it, but maybe type is better? Or maybe it's implicit.
      // Actually, let's stick to the docs EXACTLY: url and method.
    },
    labels: {}, // Added labels
    isEnabled: true
  };
  
  // Re-reading the docs carefully:
  // "target": { "url": "...", "method": "POST" }
  // AND "labels": {}
  
  // Let's try with the method included again, but ensuring labels is there.
  const fixedBody = {
    description: "Silicon Jesus POS Webhook",
    eventTypes: [
      "payment_link.payment.success",
      "payment_link.payment.failed",
      "payment_link.payment.expired"
    ],
    target: {
      url: WEBHOOK_URL,
      method: "POST"
    },
    labels: {},
    isEnabled: true
  };

  console.log('Registering webhook at:', WEBHOOK_URL);
  // console.log('Body:', JSON.stringify(fixedBody, null, 2));

  const response = await fetch(`https://${host}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(fixedBody)
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('Failed to register webhook:', response.status, text);
    return;
  }

  const data = await response.json();
  console.log('Webhook registered successfully!');
  console.log('Subscription ID:', data.subscriptionId);
  console.log('Webhook Secret:', data.metadata?.secret);
  console.log('\nPlease add this secret to your .env.local as WEBHOOK_SECRET');
}

registerWebhook().catch(console.error);
