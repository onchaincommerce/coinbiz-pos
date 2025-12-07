
export const ENV = {
  CDP_API_KEY_ID: process.env.CDP_API_KEY_ID,
  CDP_API_KEY_SECRET: process.env.CDP_API_KEY_SECRET,
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET,
  MY_PHONE_NUMBER: process.env.MY_PHONE_NUMBER,
};

export const CONFIG = {
  TAX_RATE: 0.08, // 8% tax rate example
  TIPS: [0.15, 0.20, 0.25]
};

// Simple validation
if (!ENV.CDP_API_KEY_ID || !ENV.CDP_API_KEY_SECRET) {
  console.error("Missing CDP_API_KEY_ID or CDP_API_KEY_SECRET in environment variables.");
}

if (!ENV.WEBHOOK_SECRET) {
  console.warn("Missing WEBHOOK_SECRET in environment variables. Webhooks will fail signature verification.");
}
