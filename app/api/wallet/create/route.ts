import { NextResponse } from 'next/server';
import { CdpClient } from "@coinbase/cdp-sdk";
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phoneNumber, email } = body;

    // Require either phone or email
    if (!phoneNumber && !email) {
      return NextResponse.json({ error: 'Phone number or email is required' }, { status: 400 });
    }

    // Secret API Key (ECDSA) - for server-to-server authentication
    const apiKeyId = process.env.CDP_API_KEY_ID;
    const apiKeySecret = process.env.CDP_API_KEY_SECRET?.replace(/\\n/g, '\n').trim();
    
    // Wallet Secret - from Server Wallet dashboard, for wallet operations
    const walletSecret = process.env.CDP_WALLET_SECRET?.trim();

    if (!apiKeyId || !apiKeySecret) {
      return NextResponse.json({ error: 'Missing CDP_API_KEY_ID or CDP_API_KEY_SECRET' }, { status: 500 });
    }
    
    if (!walletSecret) {
      return NextResponse.json({ error: 'Missing CDP_WALLET_SECRET (from Server Wallet dashboard)' }, { status: 500 });
    }

    console.log('=== CDP Configuration ===');
    console.log('API Key ID:', apiKeyId.substring(0, 40) + '...');
    console.log('API Key Secret: SET (ECDSA)');
    console.log('Wallet Secret: SET (from Server Wallet)');
    console.log('=========================');

    // Convert SEC1 EC key to PKCS#8 format for API auth
    const keyObject = crypto.createPrivateKey(apiKeySecret);
    const pkcs8Key = keyObject.export({ type: 'pkcs8', format: 'pem' }) as string;

    // Initialize CdpClient with both keys
    const cdp = new CdpClient({
      apiKeyId: apiKeyId,
      apiKeySecret: pkcs8Key,
      walletSecret: walletSecret,
    });

    // Build authentication method based on what was provided
    // Note: CDP SDK uses 'email' property for email auth, 'phoneNumber' for SMS
    const authMethod = email 
      ? { type: "email" as const, email: email }
      : { type: "sms" as const, phoneNumber: phoneNumber };

    const contactInfo = email || phoneNumber;
    console.log(`Pre-generating wallet for ${contactInfo} using ${authMethod.type}...`);

    try {
      const endUser = await cdp.endUser.createEndUser({
        authenticationMethods: [authMethod],
        evmAccount: { createSmartAccount: false }
      });

      const walletAddress = endUser.evmAccounts?.[0];
      console.log(`Wallet created for ${contactInfo}: ${walletAddress}`);

      return NextResponse.json({ 
        success: true, 
        walletAddress,
        isNewUser: true,
        authType: authMethod.type
      });
    } catch (createError: any) {
      // Check if user already exists
      const errorMessage = createError.message || '';
      if (errorMessage.includes('already associated') || errorMessage.includes('already exists')) {
        console.log(`Wallet already exists for ${contactInfo}, treating as existing user`);
        return NextResponse.json({ 
          success: true, 
          walletAddress: null,
          isNewUser: false,
          authType: authMethod.type,
          message: 'User already has a wallet'
        });
      }
      // Re-throw for other errors
      throw createError;
    }

  } catch (error: any) {
    console.error('Wallet Pre-generation Error:', error.message);
    if (error.cause) {
      console.error('Cause:', error.cause.message || error.cause);
    }
    return NextResponse.json({ error: error.message || 'Failed to create wallet' }, { status: 500 });
  }
}
