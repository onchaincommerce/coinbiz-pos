import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  // Simulation of verification for POC
  return NextResponse.json({ success: true });
}

