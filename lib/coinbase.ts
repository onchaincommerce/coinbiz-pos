import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { ENV } from './env';
import crypto from 'crypto';

const BASE_URL = 'https://business.coinbase.com/api/v1';

function generateJwt() {
  const { CDP_API_KEY_ID, CDP_API_KEY_SECRET } = ENV;

  if (!CDP_API_KEY_ID || !CDP_API_KEY_SECRET) {
    throw new Error('Missing CDP API Key or Secret');
  }

  const requestMethod = 'POST';
  const url = 'business.coinbase.com/api/v1/payment-links';
  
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
      uri: `${requestMethod} ${url}`,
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
  }) => {
    const token = generateJwt();
    const idempotencyKey = uuidv4();

    const body = {
      amount: params.amount,
      currency: params.currency,
      network: 'base',
      description: params.description,
      metadata: {
        orderId: params.orderId,
      },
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
};
