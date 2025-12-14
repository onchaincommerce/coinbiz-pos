import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { ENV } from '@/lib/env';

const BASE_URL = 'https://business.coinbase.com/api/v1';

function generateJwt(method: string, path: string) {
  const { CDP_API_KEY_ID, CDP_API_KEY_SECRET } = ENV;

  if (!CDP_API_KEY_ID || !CDP_API_KEY_SECRET) {
    throw new Error('Missing CDP API Key or Secret');
  }

  const privateKey = CDP_API_KEY_SECRET.replace(/\\n/g, '\n');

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
      header: { nonce: uuidv4() } as any,
    }
  );
}

function getTimeframeRange(timeframe: string): { start: Date; end: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (timeframe) {
    case 'today':
      return { start: today, end: now };
    case 'yesterday':
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return { start: yesterday, end: today };
    case 'this_week':
      const weekStart = new Date(today);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Sunday
      return { start: weekStart, end: now };
    case 'last_month':
      const monthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const monthEnd = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59);
      return { start: monthStart, end: monthEnd };
    default:
      return { start: today, end: now }; // Default to today
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const timeframe = searchParams.get('timeframe') || 'today';

    const token = generateJwt('GET', 'business.coinbase.com/api/v1/payment-links');

    // Fetch COMPLETED payment links
    const response = await fetch(
      `${BASE_URL}/payment-links?status=COMPLETED&pageSize=100`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Coinbase API Error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    const { start, end } = getTimeframeRange(timeframe);

    // Filter by timeframe based on updatedAt (when it was paid)
    const filtered = (data.paymentLinks || []).filter((link: any) => {
      const updatedAt = new Date(link.updatedAt);
      return updatedAt >= start && updatedAt <= end;
    });

    // Calculate totals
    const totalAmount = filtered.reduce((sum: number, link: any) => {
      return sum + parseFloat(link.amount || '0');
    }, 0);

    const totalNet = filtered.reduce((sum: number, link: any) => {
      return sum + parseFloat(link.settlement?.netAmount || link.amount || '0');
    }, 0);

    // Build a nice summary for Siri
    const timeframeLabel = timeframe.replace('_', ' ');
    const summary = filtered.length === 0
      ? `No completed payments ${timeframeLabel}.`
      : `${filtered.length} payment${filtered.length > 1 ? 's' : ''} ${timeframeLabel} totaling $${totalAmount.toFixed(2)} USDC (net: $${totalNet.toFixed(2)}).`;

    return NextResponse.json({
      summary,
      timeframe,
      count: filtered.length,
      totalAmount: totalAmount.toFixed(2),
      totalNet: totalNet.toFixed(2),
      currency: 'USDC',
      payments: filtered.map((link: any) => ({
        id: link.id,
        amount: link.amount,
        net: link.settlement?.netAmount || link.amount,
        description: link.description,
        paidAt: link.updatedAt,
      })),
    });
  } catch (error: any) {
    console.error('List Invoices Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

