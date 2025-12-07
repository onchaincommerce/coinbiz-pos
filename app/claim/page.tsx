'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
// import { CdpClient } from "@coinbase/cdp-sdk"; 
// CAUTION: The full CDP SDK might be too heavy for client-side or require polyfills.
// The docs for "Authentication Methods" usually involve using a client-side specific library or the same SDK if it supports browser.
// The `@coinbase/cdp-sdk` is primarily Node.js. For embedded wallets client-side, we usually use `@coinbase/waas-sdk-web` OR the new unified SDK if it supports it.
// However, checking the user's request, they linked `cdp-sdks-v2/typescript`.
// Let's check if `@coinbase/cdp-sdk` works in browser or if we need to proxy the auth calls via our backend to avoid exposing keys?
// WAIT - Pre-generation is backend. SIGN IN is frontend.
// The user needs to sign in to *access* the wallet.
// If we use the backend to pre-generate, the user owns it.
// To sign in, they normally need a client-side SDK that interacts with the WaaS APIs.
// The `@coinbase/cdp-sdk` seems to be the new unified one. Let's try to import just the auth parts if possible, or use it directly.
// If it fails in browser due to node dependencies, we'll know.

// Actually, for security, the `CDP_API_KEY_SECRET` CANNOT be on the client.
// So how does the client SDK work? It usually uses a separate publishable key OR proxies auth through a backend.
// Looking at the "Social login" example in the prompt: `import { initialize, signInWithOAuth } from '@coinbase/cdp-core';`
// It uses a `projectId`.
// We might need a Project ID. The user only gave API Key ID/Secret.
// Let's assume for this "Magic Link" flow, we might need to trigger the OTP from the backend (if possible) OR the user needs to supply the Project ID.
// But wait, the prompt "How SMS OTP works" says "User enters phone number... OTP sent... User enters OTP".
// This implies client-side initiation.

// Let's build the page structure first. We might need to proxy the `initiateAuthentication` call to our backend if we don't have a client key.
// OR, we use the backend to trigger the OTP send?
// The `cdp.endUser.createEndUser` is backend.
// Is there a `cdp.auth.sendOtp`?
// If we can trigger OTP from backend, we're golden.
// If not, we need the client SDK.

export default function ClaimPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ClaimContent />
    </Suspense>
  );
}

function ClaimContent() {
  const searchParams = useSearchParams();
  const phone = searchParams.get('phone');
  const auto = searchParams.get('auto');
  
  const [step, setStep] = useState<'INIT' | 'VERIFY' | 'SUCCESS'>('INIT');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (auto === 'true' && phone && step === 'INIT') {
      handleSendCode();
    }
  }, [auto, phone, step]);

  const handleSendCode = async () => {
    setLoading(true);
    setError('');
    try {
        // We'll use a backend route to initiate auth (send OTP) to keep secrets safe
        // unless we have a public project ID.
        const res = await fetch('/api/wallet/auth/initiate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: phone })
        });
        
        if (!res.ok) throw new Error('Failed to send code');
        
        setStep('VERIFY');
    } catch (e: any) {
        setError(e.message);
    } finally {
        setLoading(false);
    }
  };

  const handleVerify = async () => {
    setLoading(true);
    setError('');
    try {
        const res = await fetch('/api/wallet/auth/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: phone, code })
        });
        
        if (!res.ok) throw new Error('Invalid code');
        
        setStep('SUCCESS');
    } catch (e: any) {
        setError(e.message);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-[#0052FF] text-white p-6 text-center">
      <div className="mb-8">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
            {/* Placeholder for Silicon Jesus Logo */}
            <span className="text-blue-600 font-bold text-2xl">SJ</span>
        </div>
        <h1 className="text-2xl font-bold mb-2">Silicon Jesus Rewards</h1>
        <p className="text-white/70 text-sm">Claim your payment receipt & rewards</p>
      </div>

      {step === 'INIT' && (
        <div className="w-full max-w-xs">
            <p className="mb-4">Verifying {phone}...</p>
            <button 
                onClick={handleSendCode}
                disabled={loading}
                className="w-full h-14 bg-white text-[#0052FF] font-bold rounded-full"
            >
                {loading ? 'Sending...' : 'Send Verification Code'}
            </button>
        </div>
      )}

      {step === 'VERIFY' && (
        <div className="w-full max-w-xs animate-in fade-in slide-in-from-bottom-4">
            <p className="mb-6 text-white/80">Enter the 6-digit code sent to {phone}</p>
            <input 
                type="text" 
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="000000"
                className="w-full h-16 text-center text-3xl bg-white/10 border border-white/20 rounded-xl mb-4 focus:outline-none focus:border-white"
                maxLength={6}
            />
            <button 
                onClick={handleVerify}
                disabled={loading || code.length < 6}
                className="w-full h-14 bg-white text-[#0052FF] font-bold rounded-full disabled:opacity-50"
            >
                {loading ? 'Verifying...' : 'Verify & Claim'}
            </button>
            {error && <p className="text-red-300 mt-4 text-sm">{error}</p>}
        </div>
      )}

      {step === 'SUCCESS' && (
        <div className="animate-in zoom-in duration-300">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold mb-2">Wallet Active!</h2>
            <p className="text-white/70 mb-8">Your receipt is saved forever.</p>
            <a 
                href="https://wallet.coinbase.com" 
                target="_blank"
                rel="noreferrer"
                className="block w-full bg-white/20 border border-white/20 py-3 rounded-full font-bold text-sm hover:bg-white/30 transition-colors"
            >
                Open Coinbase Wallet
            </a>
        </div>
      )}
    </div>
  );
}

