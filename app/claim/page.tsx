'use client';

import { useState, useEffect, Suspense, useRef, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { 
  useSignInWithSms, 
  useVerifySmsOTP, 
  useSignInWithEmail,
  useVerifyEmailOTP,
  useIsInitialized, 
  useCurrentUser, 
  useSignOut 
} from '@coinbase/cdp-hooks';

interface Order {
  id: string;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
  description?: string;
}

type AuthMethod = 'phone' | 'email';
type Step = 'loading' | 'enterContact' | 'sendingOtp' | 'enterOtp' | 'verifying' | 'history' | 'error';

function ClaimContent() {
  const searchParams = useSearchParams();
  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [flowId, setFlowId] = useState('');
  const [step, setStep] = useState<Step>('loading');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<{ totalOrders: number; totalSpent: string } | null>(null);
  const hasAutoTriggered = useRef(false);
  const isVerifying = useRef(false);

  // Use CDP hooks
  const { isInitialized } = useIsInitialized();
  const { currentUser } = useCurrentUser();
  const { signInWithSms } = useSignInWithSms();
  const { verifySmsOTP } = useVerifySmsOTP();
  const { signInWithEmail } = useSignInWithEmail();
  const { verifyEmailOTP } = useVerifyEmailOTP();
  const { signOut } = useSignOut();

  // Get current contact value based on auth method
  const currentContact = authMethod === 'email' ? email : phoneNumber;

  // Fetch orders for contact
  const fetchOrders = useCallback(async (contact: string, method: AuthMethod) => {
    try {
      const endpoint = method === 'email' 
        ? `/api/pos/orders/by-email?email=${encodeURIComponent(contact)}`
        : `/api/pos/orders/by-phone?phone=${encodeURIComponent(contact)}`;
      
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setStats(data.stats || null);
      }
    } catch (e) {
      console.error('Failed to fetch orders:', e);
    }
  }, []);

  // Initialize and auto-trigger OTP if auto=true
  useEffect(() => {
    if (!isInitialized) return;

    const phoneParam = searchParams.get('phone');
    const emailParam = searchParams.get('email');
    const autoParam = searchParams.get('auto');
    
    if (emailParam) {
      setAuthMethod('email');
      setEmail(emailParam);
      
      if (autoParam === 'true' && !hasAutoTriggered.current) {
        hasAutoTriggered.current = true;
        setStep('sendingOtp');
        setTimeout(() => {
          handleSendOtpInternal(emailParam, 'email');
        }, 500);
      } else {
        setStep('enterContact');
      }
    } else if (phoneParam) {
      setAuthMethod('phone');
      setPhoneNumber(phoneParam);
      
      if (autoParam === 'true' && !hasAutoTriggered.current) {
        hasAutoTriggered.current = true;
        setStep('sendingOtp');
        setTimeout(() => {
          handleSendOtpInternal(phoneParam, 'phone');
        }, 500);
      } else {
        setStep('enterContact');
      }
    } else {
      setStep('enterContact');
    }
  }, [searchParams, isInitialized]);

  // If user is already signed in, fetch their orders
  useEffect(() => {
    if (currentUser && currentContact && step !== 'history') {
      fetchOrders(currentContact, authMethod);
      setStep('history');
    }
  }, [currentUser, currentContact, fetchOrders, step, authMethod]);

  const handleSendOtpInternal = async (contact: string, method: AuthMethod) => {
    setLoading(true);
    setMessage('');
    
    try {
      let result;
      if (method === 'email') {
        result = await signInWithEmail({ email: contact });
      } else {
        result = await signInWithSms({ phoneNumber: contact });
      }
      setFlowId(result.flowId);
      setStep('enterOtp');
      setMessage(`Code sent to ${contact}`);
    } catch (e: any) {
      console.error('Send OTP Error:', e);
      setMessage(`Error: ${e.message}`);
      setStep('error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!currentContact) return;
    setStep('sendingOtp');
    await handleSendOtpInternal(currentContact, authMethod);
  };

  const handleVerifyOtp = useCallback(async (otpCode: string) => {
    if (!otpCode || otpCode.length !== 6 || !flowId || isVerifying.current) return;
    
    isVerifying.current = true;
    setLoading(true);
    setMessage('');
    setStep('verifying');
    
    try {
      if (authMethod === 'email') {
        await verifyEmailOTP({ flowId, otp: otpCode });
      } else {
        await verifySmsOTP({ flowId, otp: otpCode });
      }
      
      // Fetch orders after successful verification
      await fetchOrders(currentContact, authMethod);
      setStep('history');
    } catch (e: any) {
      console.error('Verify OTP Error:', e);
      setMessage(`Error: ${e.message}. Please try again.`);
      setStep('enterOtp');
      isVerifying.current = false;
    } finally {
      setLoading(false);
    }
  }, [flowId, verifySmsOTP, verifyEmailOTP, fetchOrders, currentContact, authMethod]);

  // Auto-verify when OTP reaches 6 digits (e.g., from paste)
  useEffect(() => {
    if (otp.length === 6 && step === 'enterOtp' && flowId && !isVerifying.current) {
      handleVerifyOtp(otp);
    }
  }, [otp, step, flowId, handleVerifyOtp]);

  const handleOtpChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 6);
    setOtp(cleaned);
  };

  const handleResendOtp = async () => {
    setOtp('');
    setFlowId('');
    isVerifying.current = false;
    await handleSendOtpInternal(currentContact, authMethod);
  };

  const resetToContact = () => {
    setStep('enterContact');
    setOtp('');
    setFlowId('');
    setMessage('');
    isVerifying.current = false;
  };

  // Show loading while SDK initializes
  if (!isInitialized && step === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#0052FF] text-white p-4">
        <div className="w-12 h-12 border-4 border-white/30 border-t-white rounded-full animate-spin mb-4"></div>
        <div className="text-blue-200">Initializing...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0052FF] text-white p-4">
      {/* Logo */}
      <div className="w-16 h-16 mb-4 relative">
        <Image src="/siliconjesus_logo2.png" alt="Silicon Jesus" fill style={{ objectFit: 'contain' }} />
      </div>
      
      {step !== 'history' && (
        <>
          <h1 className="text-2xl font-bold mb-2">Access Your Wallet</h1>
          <p className="text-blue-200 text-sm mb-6 text-center max-w-xs">
            Verify your {authMethod === 'email' ? 'email' : 'phone'} to view purchases and rewards.
          </p>
        </>
      )}

      {message && step !== 'history' && (
        <div className={`mb-4 p-3 rounded-lg text-center max-w-md text-sm ${
          step === 'error' ? 'bg-red-500/20 text-red-200' : 'bg-white/10 text-white'
        }`}>
          {message}
        </div>
      )}

      {step === 'sendingOtp' && (
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-3"></div>
          <div className="text-blue-200 text-sm">Sending code...</div>
        </div>
      )}

      {step === 'verifying' && (
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin mx-auto mb-3"></div>
          <div className="text-blue-200 text-sm">Verifying...</div>
        </div>
      )}

      {step === 'enterContact' && (
        <div className="w-full max-w-sm space-y-4">
          {/* Auth Method Toggle */}
          <div className="flex bg-white/10 rounded-full p-1">
            <button
              onClick={() => setAuthMethod('email')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                authMethod === 'email' 
                  ? 'bg-white text-[#0052FF]' 
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Email
            </button>
            <button
              onClick={() => setAuthMethod('phone')}
              className={`flex-1 py-2 rounded-full text-sm font-medium transition-all ${
                authMethod === 'phone' 
                  ? 'bg-white text-[#0052FF]' 
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Phone
            </button>
          </div>

          {authMethod === 'email' ? (
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-lg placeholder-white/40 focus:outline-none focus:border-white/50"
            />
          ) : (
            <input
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-lg placeholder-white/40 focus:outline-none focus:border-white/50"
            />
          )}
          
          <button
            onClick={handleSendOtp}
            disabled={loading || !currentContact}
            className="w-full p-4 rounded-xl bg-white hover:bg-blue-50 text-[#0052FF] font-bold disabled:opacity-50 transition-all active:scale-95"
          >
            Send Code
          </button>
        </div>
      )}

      {step === 'enterOtp' && (
        <div className="w-full max-w-sm space-y-3">
          <p className="text-center text-blue-200 text-sm mb-1">
            Enter code sent to <span className="text-white">{currentContact}</span>
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={otp}
            onChange={(e) => handleOtpChange(e.target.value)}
            className="w-full p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-2xl tracking-[0.4em] placeholder-white/40 focus:outline-none focus:border-white/50 font-mono"
            autoFocus
          />
          <p className="text-center text-white/50 text-xs">
            Paste your code to auto-verify
          </p>
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleResendOtp}
              disabled={loading}
              className="flex-1 p-3 text-white/60 hover:text-white text-sm border border-white/20 rounded-xl disabled:opacity-50"
            >
              Resend
            </button>
            <button
              onClick={resetToContact}
              className="flex-1 p-3 text-white/60 hover:text-white text-sm border border-white/20 rounded-xl"
            >
              Change
            </button>
          </div>
        </div>
      )}

      {step === 'history' && (
        <div className="w-full max-w-sm">
          <h2 className="text-xl font-bold text-white mb-1 text-center">Your Purchases</h2>
          <p className="text-blue-200 text-sm mb-4 text-center">{currentContact}</p>
          
          {stats && (
            <div className="bg-white/10 rounded-xl p-4 mb-4">
              <div className="flex justify-between">
                <div className="text-center flex-1">
                  <div className="text-2xl font-bold text-white">{stats.totalOrders}</div>
                  <div className="text-blue-200 text-xs uppercase tracking-wider">Orders</div>
                </div>
                <div className="w-px bg-white/20"></div>
                <div className="text-center flex-1">
                  <div className="text-2xl font-bold text-white">${stats.totalSpent}</div>
                  <div className="text-blue-200 text-xs uppercase tracking-wider">Spent</div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white/5 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
            {orders.length > 0 ? (
              orders.map((order, i) => (
                <div key={order.id} className={`p-3 flex justify-between items-center ${i > 0 ? 'border-t border-white/10' : ''}`}>
                  <div>
                    <div className="text-white font-medium">${order.amount}</div>
                    <div className="text-blue-200 text-xs">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="bg-white text-[#0052FF] text-xs px-2 py-1 rounded font-bold">
                    PAID
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-blue-200 text-sm">
                No purchases yet
              </div>
            )}
          </div>

          <button 
            onClick={async () => {
              await signOut();
              window.location.href = '/';
            }}
            className="w-full p-4 rounded-xl bg-white hover:bg-blue-50 text-[#0052FF] font-bold text-center transition-all active:scale-95 mt-4"
          >
            Sign Out
          </button>
        </div>
      )}

      {step === 'error' && (
        <div className="w-full max-w-sm text-center">
          <button
            onClick={resetToContact}
            className="p-4 rounded-xl bg-white hover:bg-blue-50 text-[#0052FF] font-bold"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}

export default function ClaimWalletPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-[#0052FF] text-white">
        <div className="w-12 h-12 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
      </div>
    }>
      <ClaimContent />
    </Suspense>
  );
}
