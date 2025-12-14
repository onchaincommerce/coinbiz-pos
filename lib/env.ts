
export const ENV = {
  // Secret API Key (ECDSA) - for all server-to-server communication
  CDP_API_KEY_ID: process.env.CDP_API_KEY_ID,
  CDP_API_KEY_SECRET: process.env.CDP_API_KEY_SECRET,
  
  // Wallet Secret - from Server Wallet dashboard, for wallet operations
  CDP_WALLET_SECRET: process.env.CDP_WALLET_SECRET,
  
  // Webhook secret for signature verification
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET,
  
  // Your phone number for merchant notifications
  MY_PHONE_NUMBER: process.env.MY_PHONE_NUMBER,
  
  // Ngrok tunnel URL
  NGROK_URL: process.env.NGROK_URL || 'https://9a4d2125b645.ngrok-free.app'
};

export const CONFIG = {
  TAX_RATE: 0.08, // 8% tax rate example
  TIPS: [0.15, 0.20, 0.25]
};

// --- SAFETY GUARD ---
// Ensures the API Key ID is for Business/Organization keys (not a UUID wallet key)
if (ENV.CDP_API_KEY_ID && !ENV.CDP_API_KEY_ID.startsWith('organizations/')) {
    console.error(`
    CRITICAL: CDP_API_KEY_ID should start with 'organizations/' for Business APIs.
    Current: ${ENV.CDP_API_KEY_ID.substring(0, 8)}...
    Run 'unset CDP_API_KEY_ID' in terminal if needed.
    `);
}

// Validation
if (!ENV.CDP_API_KEY_ID || !ENV.CDP_API_KEY_SECRET) {
  console.error("Missing CDP_API_KEY_ID or CDP_API_KEY_SECRET (required for Payment Links and API auth).");
}

if (!ENV.CDP_WALLET_SECRET) {
  console.warn("Missing CDP_WALLET_SECRET (from Server Wallet dashboard). Wallet pre-generation will fail.");
}

if (!ENV.WEBHOOK_SECRET) {
  console.warn("Missing WEBHOOK_SECRET. Webhooks will fail signature verification.");
}
