import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { ENV } from '@/lib/env';

/**
 * Verify webhook signature and timestamp
 */
function verifyWebhookSignature(
  payload: string, 
  signatureHeader: string, 
  secret: string, 
  headers: Headers, 
  maxAgeMinutes = 5
): boolean {
    try {
        // Parse signature header: t=timestamp,h=headers,v1=signature
        const elements = signatureHeader.split(',');
        const timestamp = elements.find(e => e.startsWith('t='))?.split('=')[1];
        const headerNames = elements.find(e => e.startsWith('h='))?.split('=')[1];
        const providedSignature = elements.find(e => e.startsWith('v1='))?.split('=')[1];

        if (!timestamp || !headerNames || !providedSignature) {
            console.error('Invalid signature header format');
            return false;
        }

        // Build header values string
        const headerNameList = headerNames.split(' ');
        const headerValues = headerNameList.map(name => headers.get(name) || '').join('.');

        // Build signed payload
        const signedPayload = `${timestamp}.${headerNames}.${headerValues}.${payload}`;

        // Compute expected signature
        const expectedSignature = crypto
            .createHmac('sha256', secret)
            .update(signedPayload, 'utf8')
            .digest('hex');

        // Compare signatures securely
        const signaturesMatch = crypto.timingSafeEqual(
            Buffer.from(expectedSignature, 'hex'),
            Buffer.from(providedSignature, 'hex')
        );

        if (!signaturesMatch) {
          console.error('Signature mismatch');
          return false;
        }

        // Verify timestamp to prevent replay attacks
        const webhookTime = parseInt(timestamp) * 1000;
        const currentTime = Date.now();
        const ageMinutes = (currentTime - webhookTime) / (1000 * 60);

        if (ageMinutes > maxAgeMinutes) {
            console.error(`Webhook timestamp exceeds maximum age: ${ageMinutes.toFixed(1)} minutes > ${maxAgeMinutes} minutes`);
            return false;
        }

        return true;

    } catch (error) {
        console.error('Webhook verification error:', error);
        return false;
    }
}

export async function POST(request: Request) {
  try {
    const signature = request.headers.get('X-Hook0-Signature');
    const rawBody = await request.text();

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
    }

    if (!ENV.WEBHOOK_SECRET) {
      console.error('WEBHOOK_SECRET not configured');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const isValid = verifyWebhookSignature(rawBody, signature, ENV.WEBHOOK_SECRET, request.headers);

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    
    const type = event.eventType; 
    const data = event;

    console.log('Received Webhook:', type, data?.id);

    const metadata = data?.metadata;
    const orderId = metadata?.orderId;
    const customerPhone = metadata?.customerPhone;
    const customerEmail = metadata?.customerEmail;

    switch (type) {
      case 'payment_link.payment.success':
        console.log(`Payment SUCCESS for Order #${orderId}`);
        console.log(`Amount: ${data.amount} ${data.currency}`);
        
        // Pre-generate wallet for customer if contact info available
        if (customerPhone || customerEmail) {
          try {
            const baseUrl = process.env.VERCEL_URL 
              ? `https://${process.env.VERCEL_URL}` 
              : (ENV.NGROK_URL || 'http://localhost:3000');
            
            console.log(`Attempting wallet pre-gen at ${baseUrl}/api/wallet/create`);

            const walletPayload = customerEmail 
              ? { email: customerEmail }
              : { phoneNumber: customerPhone };

            const walletRes = await fetch(`${baseUrl}/api/wallet/create`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(walletPayload)
            });
            
            const walletData = await walletRes.json();
            
            if (walletRes.ok && walletData.success) {
              const contactInfo = customerEmail || customerPhone;
              if (walletData.isNewUser) {
                console.log(`New wallet created for ${contactInfo}:`, walletData.walletAddress);
              } else {
                console.log(`Existing wallet found for ${contactInfo}`);
              }
            } else {
              console.error('Wallet creation failed:', walletData.error);
            }
          } catch (walletError) {
            console.error('Error during wallet pre-generation:', walletError);
          }
        }
        break;

      case 'payment_link.payment.failed':
        console.log(`Payment FAILED for Order #${orderId}`);
        console.log(`Amount: ${data.amount} ${data.currency}`);
        break;

      case 'payment_link.payment.expired':
        console.log(`Payment EXPIRED for Order #${orderId}`);
        break;
        
      default:
        console.log('Unhandled event type:', type);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
