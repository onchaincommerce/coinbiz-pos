import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { exec } from 'child_process';
import { db, OrderStatus } from '@/lib/db';
import { ENV } from '@/lib/env';

// Helper to append log to file
function logWebhookEvent(event: any) {
  const logPath = path.join(process.cwd(), 'data', 'webhooks.log');
  const logEntry = `[${new Date().toISOString()}] ${JSON.stringify(event)}\n`;
  try {
    fs.appendFileSync(logPath, logEntry);
  } catch (err) {
    console.error('Failed to log webhook event:', err);
  }
}

function runAppleScript(script: string) {
  return new Promise((resolve, reject) => {
    exec(`osascript -e '${script}'`, (error, stdout, stderr) => {
      if (error) {
        console.error('AppleScript error:', error);
        reject(error);
        return;
      }
      resolve(stdout);
    });
  });
}

async function sendiMessage(message: string, phoneNumber?: string) {
  const targetNumber = phoneNumber || ENV.MY_PHONE_NUMBER;

  if (!targetNumber) {
    console.warn('No phone number set for iMessage notification (targetNumber is undefined).');
    return;
  }
  
  console.log(`Sending iMessage to ${targetNumber}: ${message}`);
  // Escape single quotes in message for AppleScript
  const safeMessage = message.replace(/'/g, "'\\''");
  const safeNumber = targetNumber.replace(/'/g, "'\\''");
  
  const script = `tell application "Messages" to send "${safeMessage}" to buddy "${safeNumber}"`;
  
  try {
    await runAppleScript(script);
    console.log('iMessage sent successfully.');
  } catch (err) {
    console.error('Failed to send iMessage:', err);
  }
}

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
        // Note: Headers in Next.js Request are accessible via headers.get()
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
        const webhookTime = parseInt(timestamp) * 1000; // Convert to milliseconds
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

    // Log the valid event to file
    logWebhookEvent(event);
    
    const type = event.eventType; 
    const data = event; 

    console.log('Received Webhook:', type, data?.id);

    const metadata = data?.metadata;
    const orderId = metadata?.orderId;

    if (!orderId) {
      console.log('Webhook missing orderId in metadata, ignoring.');
      return NextResponse.json({ message: 'Ignored' });
    }

    let newStatus: OrderStatus | null = null;

    // Fetch the order once to use for all notifications
    const localOrder = db.getOrder(orderId);

    switch (type) {
      case 'payment_link.payment.success':
        newStatus = 'PAID';
        
        // 1. Notify You (Merchant)
        await sendiMessage(`💰 Payment Received! ${data.amount} ${data.currency} for Order #${orderId}`);

        // 2. Notify Customer (if phone exists)
        if (localOrder && localOrder.customerPhone) {
           // Pre-generate wallet for magic link
           try {
             const walletRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/wallet/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phoneNumber: localOrder.customerPhone })
             });
             
             if (walletRes.ok) {
                 const walletData = await walletRes.json();
                 const magicLink = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/claim?phone=${encodeURIComponent(localOrder.customerPhone)}&auto=true`;
                 
                 await sendiMessage(`Receipt: Your payment of ${data.amount} USDC to Silicon Jesus was successful. Claim your rewards wallet here: ${magicLink}`, localOrder.customerPhone);
             } else {
                 // Fallback to standard receipt if wallet creation fails
                 await sendiMessage(`Receipt: Your payment of ${data.amount} USDC to Silicon Jesus was successful. Thank you!`, localOrder.customerPhone);
             }
           } catch (e) {
               console.error('Failed to create wallet in webhook:', e);
               await sendiMessage(`Receipt: Your payment of ${data.amount} USDC to Silicon Jesus was successful. Thank you!`, localOrder.customerPhone);
           }
        }
        break;

      case 'payment_link.payment.failed':
        newStatus = 'FAILED';
        
        // Notify Merchant of Failure
        await sendiMessage(`❌ Payment FAILED for Order #${orderId}. Amount: ${data.amount} ${data.currency}. Please ask customer to try again.`);
        
        // Optionally notify customer if you want them to know why
        if (localOrder && localOrder.customerPhone) {
            await sendiMessage(`Notice: Your payment of ${data.amount} USDC to Silicon Jesus failed. Please try again.`, localOrder.customerPhone);
        }
        break;

      case 'payment_link.payment.expired':
        newStatus = 'EXPIRED';
        break;
        
      default:
        console.log('Unhandled event type:', type);
    }

    if (newStatus) {
      db.updateOrderStatus(orderId, newStatus);
      console.log(`Updated order ${orderId} to ${newStatus}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
