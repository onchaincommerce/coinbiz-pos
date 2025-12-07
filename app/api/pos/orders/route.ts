import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { db, Order } from '@/lib/db';
import { coinbase } from '@/lib/coinbase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { amount, description, customerPhone } = body;

    if (!amount) {
      return NextResponse.json({ error: 'Amount is required' }, { status: 400 });
    }

    // 1. Create internal order
    const orderId = uuidv4();
    const newOrder: Order = {
      id: orderId,
      amount,
      currency: 'USDC',
      network: 'base',
      description: description || `POS Order #${orderId.slice(0, 8)}`,
      customerPhone,
      status: 'CREATED',
      createdAt: new Date().toISOString(),
    };

    db.saveOrder(newOrder);

    // 2. Call Coinbase
    const paymentLink = await coinbase.createPaymentLink({
      amount: newOrder.amount,
      currency: newOrder.currency,
      description: newOrder.description || '',
      orderId: newOrder.id,
    });

    // 3. Update order with payment link details
    const updatedOrder: Order = {
      ...newOrder,
      status: 'ACTIVE',
      paymentLinkId: paymentLink.id,
      paymentUrl: paymentLink.url, // Use the standard payment URL
      expiresAt: paymentLink.expiresAt,
    };

    db.saveOrder(updatedOrder);
    
    return NextResponse.json(updatedOrder);

  } catch (error: any) {
    console.error('Create Order Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET() {
  const orders = db.getRecentOrders();
  return NextResponse.json(orders);
}
