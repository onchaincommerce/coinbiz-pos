'use client';

import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Image from 'next/image';
import confetti from 'canvas-confetti';
import { 
  useSignInWithSms, 
  useVerifySmsOTP, 
  useSignInWithEmail,
  useVerifyEmailOTP,
  useIsInitialized, 
  useSignOut 
} from '@coinbase/cdp-hooks';
import { playClick, playKaching, initAudio } from '@/lib/sounds';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type View = 'CHARGE' | 'TIPPING' | 'PHONE' | 'PAYMENT' | 'RESULT' | 'HISTORY' | 'CUSTOMER';

// Tax Rate is configured here (could be moved to env/backend)
const TAX_RATE = 0.08; // 8%
const TIP_OPTIONS = [0.15, 0.20, 0.25];

interface Order {
  id: string;
  amount: string;
  currency: string;
  network: string;
  description?: string;
  customerPhone?: string;
  customerEmail?: string;
  status: 'CREATED' | 'ACTIVE' | 'PAID' | 'FAILED' | 'EXPIRED';
  paymentLinkId?: string;
  paymentUrl?: string;
  createdAt: string;
}

type ContactMethod = 'phone' | 'email';

export default function POS() {
  const [view, setView] = useState<View>('CHARGE');
  const [baseAmount, setBaseAmount] = useState(''); // The amount entered by user
  const [tipAmount, setTipAmount] = useState(0);
  const [contactMethod, setContactMethod] = useState<ContactMethod>('email');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);

  // Initialize audio on first interaction
  useEffect(() => {
    const handleFirstInteraction = () => {
      initAudio();
      document.removeEventListener('touchstart', handleFirstInteraction);
      document.removeEventListener('click', handleFirstInteraction);
    };
    document.addEventListener('touchstart', handleFirstInteraction);
    document.addEventListener('click', handleFirstInteraction);
    return () => {
      document.removeEventListener('touchstart', handleFirstInteraction);
      document.removeEventListener('click', handleFirstInteraction);
    };
  }, []);

  // Calculate totals with precision for crypto (USDC has 6 decimals)
  const subtotal = parseFloat(baseAmount) || 0;
  
  // Round to 2 decimal places for compatibility with Coinbase Commerce (which supports max 2 decimals for payment links)
  const tax = parseFloat((subtotal * TAX_RATE).toFixed(2));
  const total = parseFloat((subtotal + tax + tipAmount).toFixed(2));

  const handleCharge = async () => {
    if (total <= 0) return;
    
    setLoading(true);
    try {
      // Send the final total as the amount to charge (must be 2 decimals for Coinbase Commerce)
      const res = await fetch('/api/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            amount: total.toFixed(2), 
            customerPhone: contactMethod === 'phone' ? customerPhone : undefined,
            customerEmail: contactMethod === 'email' ? customerEmail : undefined,
            description: `POS Order (Sub: $${subtotal.toFixed(2)}, Tax: $${tax.toFixed(2)}, Tip: $${tipAmount.toFixed(2)})`
        }),
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to create order');
      }
      
      const order = await res.json();
      setActiveOrder(order);
      setView('PAYMENT');
    } catch (e: any) {
      console.error(e);
      alert(`Error creating order: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0052FF] text-white font-mono relative overflow-hidden">
      {/* Background Effect - subtle adjustment for blue theme */}
      <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/20 via-transparent to-transparent" />

      <div className="flex-1 relative z-10 flex flex-col">
        {view === 'CHARGE' && (
          <ChargeView 
            amount={baseAmount} 
            setAmount={setBaseAmount} 
            onNext={() => setView('TIPPING')} 
          />
        )}

        {view === 'TIPPING' && (
            <TippingView 
                subtotal={subtotal}
                tax={tax}
                onSelectTip={(tip) => {
                    setTipAmount(tip);
                    setView('PHONE');
                }}
                onBack={() => setView('CHARGE')}
            />
        )}

        {view === 'PHONE' && (
          <ContactView 
            contactMethod={contactMethod}
            setContactMethod={setContactMethod}
            phone={customerPhone}
            setPhone={setCustomerPhone}
            email={customerEmail}
            setEmail={setCustomerEmail}
            subtotal={subtotal}
            tax={tax}
            tip={tipAmount}
            total={total}
            onBack={() => setView('TIPPING')}
            onCharge={handleCharge}
            loading={loading}
          />
        )}
        
        {view === 'PAYMENT' && activeOrder && (
          <PaymentView 
            order={activeOrder} 
            onComplete={(updatedOrder) => {
              setActiveOrder(updatedOrder);
              setView('RESULT');
            }}
            onCancel={() => setView('CHARGE')}
          />
        )}

        {view === 'RESULT' && activeOrder && (
          <ResultView 
            order={activeOrder} 
            onReset={() => {
              setBaseAmount('');
              setTipAmount(0);
              setCustomerPhone('');
              setCustomerEmail('');
              setActiveOrder(null);
              setView('CHARGE');
            }} 
          />
        )}

        {view === 'HISTORY' && (
          <HistoryView onClose={() => setView('CHARGE')} />
        )}

        {view === 'CUSTOMER' && (
          <CustomerView onClose={() => setView('CHARGE')} />
        )}
      </div>

      {/* Navigation */}
      {view !== 'PAYMENT' && view !== 'RESULT' && (
        <nav className="p-4 border-t border-white/10 flex justify-between items-center bg-[#0052FF] z-20">
          <button 
            onClick={() => {
                playClick();
                setView('CHARGE');
                setCustomerPhone(''); 
                setCustomerEmail('');
                setTipAmount(0);
            }}
            className={cn("px-3 py-2 text-xs uppercase tracking-widest transition-colors", (view === 'CHARGE' || view === 'TIPPING' || view === 'PHONE') ? "text-white font-bold" : "text-white/60")}
          >
            Charge
          </button>
          <button 
            onClick={() => { playClick(); setView('HISTORY'); }}
            className={cn("px-3 py-2 text-xs uppercase tracking-widest transition-colors", view === 'HISTORY' ? "text-white font-bold" : "text-white/60")}
          >
            History
          </button>
          <button 
            onClick={() => { playClick(); setView('CUSTOMER'); }}
            className={cn("px-3 py-2 text-xs uppercase tracking-widest transition-colors", view === 'CUSTOMER' ? "text-white font-bold" : "text-white/60")}
          >
            Account
          </button>
        </nav>
      )}
    </div>
  );
}

function ChargeView({ 
  amount, 
  setAmount, 
  onNext
}: { 
  amount: string; 
  setAmount: (v: string) => void; 
  onNext: () => void;
}) {
  const handlePress = (val: string) => {
    // Play click sound and haptic
    playClick();
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(5);
    }

    if (val === 'C') {
      setAmount('');
      return;
    }
    if (val === '.') {
      if (amount.includes('.')) return;
      setAmount(amount + '.');
      return;
    }
    if (amount.includes('.') && amount.split('.')[1].length >= 2) return;
    setAmount(amount + val);
  };

  const isValid = parseFloat(amount) > 0;

  return (
    <div className="flex-1 flex flex-col p-6">
      <div className="flex-1 flex items-center justify-end mb-8">
        <div className="text-right w-full">
          <div className="text-6xl font-light tracking-tighter text-white">
            {amount || '0.00'}
          </div>
          <div className="text-blue-200 text-sm mt-2 uppercase tracking-widest">Enter Amount (Pre-Tax)</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0, 'C'].map((key) => (
          <button
            key={key}
            onClick={() => handlePress(key.toString())}
            className="h-20 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 transition-colors text-2xl font-light text-white flex items-center justify-center backdrop-blur-sm border border-white/10 active:scale-95"
          >
            {key}
          </button>
        ))}
      </div>

      <button
        onClick={() => {
            playClick();
            if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
                window.navigator.vibrate(10); 
            }
            onNext();
        }}
        disabled={!isValid}
        className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-widest hover:bg-blue-50 transition-colors active:scale-95"
      >
        Next
      </button>
    </div>
  );
}

function TippingView({
    subtotal,
    tax,
    onSelectTip,
    onBack
}: {
    subtotal: number;
    tax: number;
    onSelectTip: (amount: number) => void;
    onBack: () => void;
}) {
    const [customTip, setCustomTip] = useState(false);
    const [customAmount, setCustomAmount] = useState('');

    const handleCustomSubmit = () => {
        const val = parseFloat(customAmount);
        if (!isNaN(val) && val >= 0) {
            // Round custom tip to 2 decimals
            onSelectTip(parseFloat(val.toFixed(2)));
        }
    };

    const handleTipPress = (tipVal: number) => {
        playClick();
        if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
            window.navigator.vibrate(5);
        }
        onSelectTip(parseFloat(tipVal.toFixed(2)));
    }

    if (customTip) {
        return (
            <div className="flex-1 flex flex-col p-6">
                <div className="flex-1 flex flex-col justify-center items-center">
                     <h2 className="text-2xl font-bold text-white mb-4">Custom Tip</h2>
                     <input 
                        type="number" 
                        className="w-full bg-white/10 border border-white/20 rounded-xl p-4 text-white text-center text-4xl mb-6 focus:outline-none"
                        placeholder="0.00"
                        value={customAmount}
                        onChange={e => setCustomAmount(e.target.value)}
                        autoFocus
                     />
                     <button 
                        onClick={() => { playClick(); handleCustomSubmit(); }}
                        className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full uppercase tracking-widest mb-4 active:scale-95 transition-transform"
                     >
                        Add Tip
                     </button>
                     <button 
                        onClick={() => { playClick(); setCustomTip(false); }}
                        className="text-white/70 uppercase text-sm tracking-widest active:opacity-50"
                     >
                        Cancel
                     </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col p-6">
            <div className="mb-8 pt-4">
                <div className="flex justify-between text-white/70 text-sm mb-2">
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-white/70 text-sm mb-4 pb-4 border-b border-white/10">
                    <span>Tax ({(TAX_RATE * 100).toFixed(0)}%)</span>
                    <span>${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-2xl font-light text-white">
                    <span>Total (Pre-Tip)</span>
                    <span>${(subtotal + tax).toFixed(2)}</span>
                </div>
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-4">
                <h3 className="text-center text-white/80 uppercase tracking-widest text-sm mb-2">Add a Tip</h3>
                
                <div className="grid grid-cols-2 gap-4">
                    {TIP_OPTIONS.map(rate => {
                        const tipVal = parseFloat((subtotal * rate).toFixed(2));
                        return (
                            <button
                                key={rate}
                                onClick={() => handleTipPress(tipVal)}
                                className="h-24 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white/30 active:scale-95 border border-white/10 flex flex-col items-center justify-center transition-all"
                            >
                                <span className="text-2xl font-bold text-white">{(rate * 100).toFixed(0)}%</span>
                                <span className="text-sm text-blue-200">${tipVal.toFixed(2)}</span>
                            </button>
                        );
                    })}
                    <button
                        onClick={() => {
                            playClick();
                            if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
                                window.navigator.vibrate(5);
                            }
                            setCustomTip(true);
                        }}
                        className="h-24 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white/30 active:scale-95 border border-white/10 flex flex-col items-center justify-center transition-all"
                    >
                         <span className="text-lg font-bold text-white">Custom</span>
                    </button>
                </div>
                
                <button
                    onClick={() => handleTipPress(0)}
                    className="w-full py-4 text-white/50 uppercase tracking-widest text-sm hover:text-white active:opacity-50 transition-colors mt-4"
                >
                    No Tip
                </button>
            </div>

             <button 
                onClick={() => { playClick(); onBack(); }}
                className="w-full h-12 border border-white/20 text-white rounded-full uppercase tracking-widest mt-4 active:bg-white/10 active:scale-95 transition-all"
            >
                Back
            </button>
        </div>
    );
}


function ContactView({
  contactMethod,
  setContactMethod,
  phone,
  setPhone,
  email,
  setEmail,
  subtotal,
  tax,
  tip,
  total,
  onBack,
  onCharge,
  loading
}: {
  contactMethod: ContactMethod;
  setContactMethod: (v: ContactMethod) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  onBack: () => void;
  onCharge: () => void;
  loading: boolean;
}) {
  const hasContact = contactMethod === 'email' ? email.length > 0 : phone.length > 0;

  return (
    <div className="flex-1 flex flex-col p-6">
      <div className="flex-1 flex flex-col justify-center space-y-6">
        <div className="text-center">
            {/* Breakdown Line Items */}
            <div className="bg-white/5 rounded-lg p-4 mb-6 text-sm space-y-2">
                <div className="flex justify-between text-white/70">
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-white/70">
                    <span>Tax ({(TAX_RATE * 100).toFixed(0)}%)</span>
                    <span>${tax.toFixed(2)}</span>
                </div>
                {tip > 0 && (
                    <div className="flex justify-between text-white/70">
                        <span>Tip</span>
                        <span>${tip.toFixed(2)}</span>
                    </div>
                )}
                <div className="flex justify-between text-white font-bold pt-2 border-t border-white/10 text-lg">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                </div>
            </div>

          <h2 className="text-xl font-bold text-white mb-2">Customer Receipt</h2>
          <p className="text-blue-200 text-sm">Optional: Create wallet for customer</p>
        </div>

        {/* Contact Method Toggle */}
        <div className="flex bg-white/10 rounded-full p-1">
          <button
            onClick={() => { playClick(); setContactMethod('email'); }}
            className={cn(
              "flex-1 py-2 rounded-full text-sm font-medium transition-all",
              contactMethod === 'email' 
                ? "bg-white text-[#0052FF]" 
                : "text-white/70 hover:text-white"
            )}
          >
            Email
          </button>
          <button
            onClick={() => { playClick(); setContactMethod('phone'); }}
            className={cn(
              "flex-1 py-2 rounded-full text-sm font-medium transition-all",
              contactMethod === 'phone' 
                ? "bg-white text-[#0052FF]" 
                : "text-white/70 hover:text-white"
            )}
          >
            Phone
          </button>
        </div>

        {/* Input based on selected method */}
        {contactMethod === 'email' ? (
          <input
            type="email"
            placeholder="customer@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-white/10 border border-white/20 rounded-xl p-4 text-white text-center text-xl placeholder:text-white/30 focus:outline-none focus:border-white/50 transition-colors"
          />
        ) : (
          <input
            type="tel"
            placeholder="+15550000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full bg-white/10 border border-white/20 rounded-xl p-4 text-white text-center text-xl placeholder:text-white/30 focus:outline-none focus:border-white/50 transition-colors"
          />
        )}
      </div>

      <div className="space-y-4">
        <button
          onClick={() => {
            playClick();
            if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
                window.navigator.vibrate(10);
            }
            onCharge();
          }}
          disabled={loading}
          className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full disabled:opacity-50 uppercase tracking-widest hover:bg-blue-50 active:scale-95 transition-all"
        >
          {loading ? 'Processing...' : (hasContact ? 'Create Wallet & Charge' : `Charge $${total.toFixed(2)} (No Wallet)`)}
        </button>
        
        <button
          onClick={() => { playClick(); onBack(); }}
          disabled={loading}
          className="w-full h-16 bg-transparent text-white border border-white/20 font-bold rounded-full uppercase tracking-widest hover:bg-white/10 active:bg-white/20 active:scale-95 transition-all"
        >
          Back
        </button>
      </div>
    </div>
  );
}

function PaymentView({ 
  order, 
  onComplete, 
  onCancel 
}: { 
  order: Order; 
  onComplete: (order: Order) => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    // Use paymentLinkId to poll Coinbase directly for status
    const paymentLinkId = order.paymentLinkId;
    if (!paymentLinkId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/pos/orders/${paymentLinkId}`);
        if (res.ok) {
          const updated = await res.json();
          if (updated.status === 'PAID' || updated.status === 'FAILED' || updated.status === 'EXPIRED') {
            onComplete({ ...order, status: updated.status });
          }
        }
      } catch (e) {
        console.error('Polling error', e);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [order, onComplete]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative">
      <div className="absolute top-4 left-4 z-20">
        <button onClick={() => { playClick(); onCancel(); }} className="text-blue-200 uppercase text-xs tracking-widest hover:text-white active:opacity-50">
          Cancel
        </button>
      </div>

      <div className="mb-8">
        <div className="text-sm text-blue-200 uppercase tracking-widest mb-2">Total Due</div>
        <div className="text-4xl text-white font-light">{order.amount} USDC</div>
      </div>

      <div className="p-4 bg-white rounded-xl mb-8 shadow-2xl shadow-black/20">
        {order.paymentUrl ? (
          <QRCodeSVG value={order.paymentUrl} size={200} />
        ) : (
          <div className="w-[200px] h-[200px] bg-zinc-100 flex items-center justify-center text-black">
            Generating...
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs text-blue-200 uppercase tracking-widest">Scan to Pay</div>
        <div className="text-xs text-white">Base Network Only</div>
      </div>
    </div>
  );
}

function ResultView({ order, onReset }: { order: Order; onReset: () => void }) {
  const isSuccess = order.status === 'PAID';

  useEffect(() => {
    if (isSuccess) {
        // Play ka-ching sound!
        playKaching();
        
        // Fire confetti
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval: ReturnType<typeof setInterval> = setInterval(function() {
            const timeLeft = animationEnd - Date.now();

            if (timeLeft <= 0) {
                return clearInterval(interval);
            }

            const particleCount = 50 * (timeLeft / duration);
            
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
            confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
        }, 250);

        return () => clearInterval(interval);
    }
  }, [isSuccess]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500">
      <div className={cn(
        "w-24 h-24 rounded-full flex items-center justify-center mb-8 border-4",
        isSuccess ? "border-white text-white" : "border-red-300 text-red-300"
      )}>
        {isSuccess ? (
          <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </div>

      <h2 className="text-2xl font-bold text-white mb-2">
        {isSuccess ? 'Payment Received' : 'Payment Failed'}
      </h2>
      <p className="text-blue-200 uppercase tracking-widest text-sm mb-12">
        {order.amount} USDC
      </p>

      <button
        onClick={() => { playClick(); onReset(); }}
        className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full uppercase tracking-widest hover:bg-blue-50 transition-colors active:scale-95"
      >
        New Charge
      </button>
    </div>
  );
}

function HistoryView({ onClose }: { onClose: () => void }) {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    fetch('/api/pos/orders').then(res => res.json()).then(setOrders).catch(console.error);
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-[#0052FF] absolute inset-0 z-30 overflow-y-auto">
      <div className="p-4 border-b border-white/10 flex justify-between items-center sticky top-0 bg-[#0052FF]/90 backdrop-blur-md">
        <h2 className="text-sm uppercase tracking-widest text-white">Merchant History</h2>
        <button onClick={() => { playClick(); onClose(); }} className="text-blue-200 text-sm uppercase tracking-widest hover:text-white active:opacity-50">Close</button>
      </div>

      <div className="divide-y divide-white/10">
        {orders.map(order => (
          <div key={order.id} className="p-4 flex justify-between items-center">
            <div>
              <div className="text-white font-light">{order.amount} USDC</div>
              <div className="text-xs text-blue-200 mt-1">
                {new Date(order.createdAt).toLocaleTimeString()}
              </div>
            </div>
            <div className={cn(
              "text-xs px-2 py-1 rounded uppercase tracking-widest font-bold",
              order.status === 'PAID' ? "bg-white text-[#0052FF]" :
              order.status === 'ACTIVE' ? "bg-white/20 text-white" :
              "bg-white/10 text-white/60"
            )}>
              {order.status}
            </div>
          </div>
        ))}
        {orders.length === 0 && (
            <div className="p-8 text-center text-blue-200 text-sm uppercase tracking-widest">No orders yet</div>
        )}
      </div>
    </div>
  );
}

// Customer Login and Purchase History View
function CustomerView({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<'contact' | 'otp' | 'verifying' | 'history'>('contact');
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [flowId, setFlowId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<{ totalOrders: number; totalSpent: string; currency: string } | null>(null);
  const isVerifying = useRef(false);

  // Use CDP hooks
  const { isInitialized } = useIsInitialized();
  const { signInWithSms } = useSignInWithSms();
  const { verifySmsOTP } = useVerifySmsOTP();
  const { signInWithEmail } = useSignInWithEmail();
  const { verifyEmailOTP } = useVerifyEmailOTP();
  const { signOut } = useSignOut();

  const currentContact = authMethod === 'email' ? email : phoneNumber;

  const handleSendOtp = async () => {
    if (!currentContact || !isInitialized) return;
    setLoading(true);
    setError('');
    
    try {
      let result;
      if (authMethod === 'email') {
        result = await signInWithEmail({ email });
      } else {
        result = await signInWithSms({ phoneNumber });
      }
      setFlowId(result.flowId);
      setStep('otp');
    } catch (e: any) {
      console.error('Send OTP Error:', e);
      if (e.message?.includes('not found') || e.message?.includes('doesn\'t exist')) {
        setError(`No account found for this ${authMethod}. Make a purchase to create an account.`);
      } else {
        setError(`Error: ${e.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (otpCode: string) => {
    if (!otpCode || otpCode.length !== 6 || !flowId || isVerifying.current) return;
    isVerifying.current = true;
    setLoading(true);
    setError('');
    setStep('verifying');
    
    try {
      if (authMethod === 'email') {
        await verifyEmailOTP({ flowId, otp: otpCode });
      } else {
        await verifySmsOTP({ flowId, otp: otpCode });
      }
      
      // OTP verified - fetch orders
      const endpoint = authMethod === 'email'
        ? `/api/pos/orders/by-email?email=${encodeURIComponent(email)}`
        : `/api/pos/orders/by-phone?phone=${encodeURIComponent(phoneNumber)}`;
      
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setStats(data.stats || null);
      }
      setStep('history');
    } catch (e: any) {
      console.error('Verify OTP Error:', e);
      setError(`Verification failed: ${e.message}`);
      setStep('otp');
      isVerifying.current = false;
    } finally {
      setLoading(false);
    }
  };

  // Auto-verify when OTP reaches 6 digits
  useEffect(() => {
    if (otp.length === 6 && step === 'otp' && flowId && !isVerifying.current) {
      handleVerifyOtp(otp);
    }
  }, [otp, step, flowId]);

  const handleOtpChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(0, 6);
    setOtp(cleaned);
  };

  const handleResend = async () => {
    setOtp('');
    setFlowId('');
    isVerifying.current = false;
    await handleSendOtp();
  };

  const handleLogout = async () => {
    await signOut();
    setStep('contact');
    setPhoneNumber('');
    setEmail('');
    setOtp('');
    setFlowId('');
    setOrders([]);
    setStats(null);
    setError('');
    isVerifying.current = false;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#0052FF] absolute inset-0 z-30 overflow-y-auto">
      <div className="p-4 border-b border-white/10 flex justify-between items-center sticky top-0 bg-[#0052FF]/90 backdrop-blur-md">
        <h2 className="text-sm uppercase tracking-widest text-white">
          {step === 'history' ? 'My Purchases' : 'Customer Login'}
        </h2>
        <button onClick={() => { playClick(); onClose(); }} className="text-blue-200 text-sm uppercase tracking-widest hover:text-white active:opacity-50">
          Close
        </button>
      </div>

      {step === 'contact' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-16 h-16 mb-6 relative opacity-60">
            <Image src="/siliconjesus_logo2.png" alt="Logo" fill style={{ objectFit: 'contain' }} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">View Your Purchases</h3>
          <p className="text-blue-200 text-sm mb-6 text-center">
            Enter your {authMethod} to see your purchase history
          </p>
          
          {error && (
            <div className="mb-4 p-3 bg-red-500/20 rounded-lg text-red-200 text-sm text-center max-w-xs">
              {error}
            </div>
          )}

          {/* Auth Method Toggle */}
          <div className="flex bg-white/10 rounded-full p-1 w-full max-w-xs mb-4">
            <button
              onClick={() => { playClick(); setAuthMethod('email'); }}
              className={cn(
                "flex-1 py-2 rounded-full text-sm font-medium transition-all",
                authMethod === 'email' 
                  ? "bg-white text-[#0052FF]" 
                  : "text-white/70 hover:text-white"
              )}
            >
              Email
            </button>
            <button
              onClick={() => { playClick(); setAuthMethod('phone'); }}
              className={cn(
                "flex-1 py-2 rounded-full text-sm font-medium transition-all",
                authMethod === 'phone' 
                  ? "bg-white text-[#0052FF]" 
                  : "text-white/70 hover:text-white"
              )}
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
              className="w-full max-w-xs p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-lg placeholder-white/40 focus:outline-none focus:border-white/50 mb-4"
            />
          ) : (
            <input
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full max-w-xs p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-lg placeholder-white/40 focus:outline-none focus:border-white/50 mb-4"
            />
          )}
          
          <button
            onClick={() => { playClick(); handleSendOtp(); }}
            disabled={loading || !currentContact}
            className="w-full max-w-xs p-4 rounded-xl bg-white hover:bg-blue-50 text-[#0052FF] font-bold disabled:opacity-50 transition-all active:scale-95"
          >
            {loading ? 'Sending...' : 'Send Code'}
          </button>
        </div>
      )}

      {step === 'otp' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <h3 className="text-xl font-bold text-white mb-2">Enter Code</h3>
          <p className="text-blue-200 text-sm mb-6 text-center">
            Code sent to {currentContact}
          </p>
          
          {error && (
            <div className="mb-4 p-3 bg-red-500/20 rounded-lg text-red-200 text-sm text-center max-w-xs">
              {error}
            </div>
          )}
          
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={otp}
            onChange={(e) => handleOtpChange(e.target.value)}
            className="w-full max-w-xs p-4 rounded-xl bg-white/10 border border-white/20 text-white text-center text-2xl tracking-[0.4em] placeholder-white/40 focus:outline-none focus:border-white/50 font-mono mb-2"
            autoFocus
          />
          <p className="text-white/50 text-xs mb-4">Paste code to auto-verify</p>
          <div className="flex gap-2 w-full max-w-xs">
            <button
              onClick={() => { playClick(); handleResend(); }}
              disabled={loading}
              className="flex-1 p-3 text-white/60 hover:text-white text-sm border border-white/20 rounded-xl disabled:opacity-50"
            >
              Resend
            </button>
            <button
              onClick={() => { playClick(); setStep('contact'); setOtp(''); setFlowId(''); setError(''); isVerifying.current = false; }}
              className="flex-1 p-3 text-white/60 hover:text-white text-sm border border-white/20 rounded-xl"
            >
              Change
            </button>
          </div>
        </div>
      )}

      {step === 'verifying' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin mb-4"></div>
          <p className="text-blue-200 text-sm">Verifying...</p>
        </div>
      )}

      {step === 'history' && (
        <div className="flex-1 flex flex-col">
          {/* Stats Card */}
          {stats && (
            <div className="p-6 border-b border-white/10">
              <div className="bg-white/10 rounded-xl p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-blue-200 text-xs uppercase tracking-widest mb-1">Total Purchases</div>
                    <div className="text-2xl font-bold text-white">{stats.totalOrders}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-blue-200 text-xs uppercase tracking-widest mb-1">Total Spent</div>
                    <div className="text-2xl font-bold text-white">{stats.totalSpent} {stats.currency}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Order List */}
          <div className="flex-1 divide-y divide-white/10">
            {orders.length > 0 ? (
              orders.map(order => (
                <div key={order.id} className="p-4 flex justify-between items-center">
                  <div>
                    <div className="text-white font-light">{order.amount} USDC</div>
                    <div className="text-xs text-blue-200 mt-1">
                      {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                    </div>
                    {order.description && (
                      <div className="text-xs text-white/50 mt-1 truncate max-w-[200px]">
                        {order.description}
                      </div>
                    )}
                  </div>
                  <div className="bg-white text-[#0052FF] text-xs px-2 py-1 rounded uppercase tracking-widest font-bold">
                    Paid
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-blue-200 text-sm">
                No purchases yet. Make your first purchase to see it here.
              </div>
            )}
          </div>

          {/* Logout Button */}
          <div className="p-4 border-t border-white/10">
            <button
              onClick={() => { playClick(); handleLogout(); }}
              className="w-full p-3 text-white/60 hover:text-white text-sm border border-white/20 rounded-xl uppercase tracking-widest"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
