import { NextResponse } from 'next/server';

// Customer order lookup is not available without persistent storage
// Customers can view their payment history in the Coinbase app
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const phone = searchParams.get('phone');

  if (!phone) {
    return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
  }

  // Return empty results - order history requires persistent database
  // For production, integrate with Vercel KV, Postgres, or similar
  return NextResponse.json({
    orders: [],
    stats: {
      totalOrders: 0,
      totalSpent: '0.00',
      currency: 'USDC'
    },
    message: 'Order history is not available. View your payments in the Coinbase app.'
  });
}
