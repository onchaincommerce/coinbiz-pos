import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { ENV } from './env';

const BASE_URL = 'https://business.coinbase.com/api/v1';

function generateJwt(method: string, path: string) {
  const { CDP_API_KEY_ID, CDP_API_KEY_SECRET } = ENV;

  if (!CDP_API_KEY_ID || !CDP_API_KEY_SECRET) {
    throw new Error('Missing CDP API Key or Secret');
  }

  // The user has provided an ECDSA key.
  // These keys usually come in PEM format (starting with -----BEGIN EC PRIVATE KEY-----).
  // In .env files, newlines are often escaped as '\n'. We need to replace them with real newlines.
  const privateKey = CDP_API_KEY_SECRET.replace(/\\n/g, '\n');

  // Create the token using ES256 (ECDSA P-256)
  return jwt.sign(
    {
      iss: 'cdp', 
      nbf: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 120,
      sub: CDP_API_KEY_ID,
      uri: `${method} ${path}`,
    },
    privateKey,
    {
      algorithm: 'ES256',
      keyid: CDP_API_KEY_ID,
      header: {
        nonce: uuidv4(),
      } as any
    }
  );
}

export const coinbase = {
  createPaymentLink: async (params: {
    amount: string;
    currency: string;
    description: string;
    orderId: string;
    customerPhone?: string;
    customerEmail?: string;
  }) => {
    const token = generateJwt('POST', 'business.coinbase.com/api/v1/payment-links');
    const idempotencyKey = uuidv4();

    // Build metadata with customer contact info for webhook processing
    const metadata: Record<string, string> = {
      orderId: params.orderId,
    };
    if (params.customerPhone) metadata.customerPhone = params.customerPhone;
    if (params.customerEmail) metadata.customerEmail = params.customerEmail;

    const body = {
      amount: params.amount,
      currency: params.currency,
      network: 'base',
      description: params.description,
      metadata,
    };

    const response = await fetch(`${BASE_URL}/payment-links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Coinbase API Error: ${response.status} ${errorText}`);
    }

    return response.json();
  },

  getPaymentLink: async (paymentLinkId: string) => {
    const token = generateJwt('GET', `business.coinbase.com/api/v1/payment-links/${paymentLinkId}`);

    const response = await fetch(`${BASE_URL}/payment-links/${paymentLinkId}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Coinbase API Error: ${response.status} ${errorText}`);
    }

    return response.json();
  },
};
