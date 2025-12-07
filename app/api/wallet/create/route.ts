import { NextResponse } from 'next/server';
import { CdpClient } from "@coinbase/cdp-sdk";
import { ENV } from '@/lib/env';

// Initialize CDP Client
// The SDK automatically looks for COINBASE_API_KEY_NAME and COINBASE_API_KEY_PRIVATE_KEY
// or allows manual config. We'll configure manually with our existing env vars.
// Wait, the SDK expects specific env var names or a file. 
// Let's instantiate it explicitly if possible or set the process.env vars it expects.

if (!process.env.COINBASE_API_KEY_NAME && ENV.CDP_API_KEY_ID) {
    process.env.COINBASE_API_KEY_NAME = ENV.CDP_API_KEY_ID;
}
if (!process.env.COINBASE_API_KEY_PRIVATE_KEY && ENV.CDP_API_KEY_SECRET) {
    process.env.COINBASE_API_KEY_PRIVATE_KEY = ENV.CDP_API_KEY_SECRET;
}

const cdp = new CdpClient();

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phoneNumber } = body;

    if (!phoneNumber) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    console.log(`Pre-generating wallet for ${phoneNumber}...`);

    const endUser = await cdp.endUser.createEndUser({
      authenticationMethods: [
        { type: "sms", phoneNumber: phoneNumber }
      ],
      evmAccount: { createSmartAccount: false }
    });

    const walletAddress = endUser.evmAccounts?.[0];
    console.log(`Wallet created: ${walletAddress}`);

    return NextResponse.json({ 
        success: true, 
        walletAddress,
        endUserId: endUser.id 
    });

  } catch (error: any) {
    console.error('Wallet Pre-generation Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create wallet' }, { status: 500 });
  }
}

