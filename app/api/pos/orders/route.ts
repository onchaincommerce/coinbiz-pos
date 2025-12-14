import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { coinbase } from '@/lib/coinbase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { amount: rawAmount, description, customerPhone, customerEmail } = body;

    if (!rawAmount) {
      return NextResponse.json({ error: 'Amount is required' }, { status: 400 });
    }

    // Coerce amount to string (handles both "10.00" and 10.00 from API calls)
    const amount = String(rawAmount);
    const orderId = uuidv4();

    // Call Coinbase to create payment link
    const paymentLink = await coinbase.createPaymentLink({
      amount,
      currency: 'USDC',
      description: description || `POS Order #${orderId.slice(0, 8)}`,
      orderId,
      // Store customer contact in metadata for webhook processing
      customerPhone,
      customerEmail,
    });

    // Return order-like response for compatibility with existing UI
    return NextResponse.json({
      id: orderId,
      amount,
      currency: 'USDC',
      network: 'base',
      description: description || `POS Order #${orderId.slice(0, 8)}`,
      customerPhone,
      customerEmail,
      status: 'ACTIVE',
      paymentLinkId: paymentLink.id,
      paymentUrl: paymentLink.url,
      expiresAt: paymentLink.expiresAt,
      createdAt: new Date().toISOString(),
    });

  } catch (error: any) {
    console.error('Create Order Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET() {
  // For order history, use /api/pos/invoices which queries Coinbase directly
  // This endpoint returns empty since we no longer store orders locally
  return NextResponse.json([]);
}
