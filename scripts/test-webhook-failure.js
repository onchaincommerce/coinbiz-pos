const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load env manually to ensure we get .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envConfig = dotenv.parse(fs.readFileSync(envPath));
  for (const k in envConfig) {
    process.env[k] = envConfig[k];
  }
}

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;
const PORT = 3000;
const URL = `http://localhost:${PORT}/api/webhooks/cdp`;

if (!WEBHOOK_SECRET) {
  console.error('Error: WEBHOOK_SECRET not found in .env.local');
  process.exit(1);
}

// Read the most recent order to use a valid ID
const dbPath = path.join(process.cwd(), 'data', 'orders.json');
let orderId = 'test-order-id';
if (fs.existsSync(dbPath)) {
  try {
    const orders = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    if (orders.length > 0) {
      // Use the last order
      orderId = orders[orders.length - 1].id;
      console.log(`Using recent order ID: ${orderId}`);
    }
  } catch (e) {
    console.warn('Could not read orders.json, using fake ID');
  }
}

const payloadObj = {
  eventType: "payment_link.payment.failed",
  id: "test_event_" + Date.now(),
  createdAt: new Date().toISOString(),
  amount: "5.00",
  currency: "USDC",
  metadata: {
    orderId: orderId
  },
  status: "FAILED"
};

const rawBody = JSON.stringify(payloadObj);

// Create Signature
// Header format: t=timestamp,h=header1 header2,v1=signature
// Headers included in signature usually: just 'X-Hook0-Signature' isn't part of the body hash?
// Wait, the verification logic in route.ts is:
// const signedPayload = `${timestamp}.${headerNames}.${headerValues}.${payload}`;
// We need to match that structure.

const timestamp = Math.floor(Date.now() / 1000).toString();
const headerNames = "content-type"; // Let's sign the content-type header
const headerValues = "application/json";

const signedPayload = `${timestamp}.${headerNames}.${headerValues}.${rawBody}`;

const signature = crypto
  .createHmac('sha256', WEBHOOK_SECRET)
  .update(signedPayload, 'utf8')
  .digest('hex');

const signatureHeader = `t=${timestamp},h=${headerNames},v1=${signature}`;

console.log('Simulating Webhook Failure Event...');
console.log('URL:', URL);
console.log('Payload:', rawBody);

fetch(URL, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Hook0-Signature': signatureHeader
  },
  body: rawBody
})
.then(async (res) => {
  console.log(`Response Status: ${res.status}`);
  const text = await res.text();
  console.log('Response Body:', text);
  
  if (res.ok) {
    console.log('\n✅ Webhook simulation SUCCESS. Check your iMessage/Console for notification.');
  } else {
    console.log('\n❌ Webhook simulation FAILED.');
  }
})
.catch(err => {
  console.error('Request failed:', err);
  console.log('\n⚠️  Make sure your dev server is running on port 3000!');
});



