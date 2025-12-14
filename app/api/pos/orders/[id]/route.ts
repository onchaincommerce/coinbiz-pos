import { NextResponse } from 'next/server';
import { coinbase } from '@/lib/coinbase';

// Map Coinbase payment link status to our order status
function mapStatus(coinbaseStatus: string): string {
  switch (coinbaseStatus) {
    case 'ACTIVE': return 'ACTIVE';
    case 'COMPLETED': return 'PAID';
    case 'EXPIRED': return 'EXPIRED';
    case 'FAILED': return 'FAILED';
    case 'DEACTIVATED': return 'EXPIRED';
    default: return 'ACTIVE';
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    // Query Coinbase directly using the paymentLinkId
    const paymentLink = await coinbase.getPaymentLink(id);

    return NextResponse.json({
      id: paymentLink.metadata?.orderId || id,
      amount: paymentLink.amount,
      currency: paymentLink.currency,
      status: mapStatus(paymentLink.status),
      paymentLinkId: paymentLink.id,
      paymentUrl: paymentLink.url,
      updatedAt: paymentLink.updatedAt,
    });
  } catch (error: any) {
    console.error('Get Order Error:', error);
    return NextResponse.json({ error: error.message || 'Order not found' }, { status: 404 });
  }
}
