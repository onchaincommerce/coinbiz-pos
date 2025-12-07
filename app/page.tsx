'use client';

import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Image from 'next/image';
import confetti from 'canvas-confetti';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type View = 'CHARGE' | 'TIPPING' | 'PHONE' | 'PAYMENT' | 'RESULT' | 'HISTORY';

// Tax Rate is configured here (could be moved to env/backend)
const TAX_RATE = 0.08; // 8%
const TIP_OPTIONS = [0.15, 0.20, 0.25];

interface Order {
  id: string;
  amount: string;
  currency: string;
  network: string;
  status: 'CREATED' | 'ACTIVE' | 'PAID' | 'FAILED' | 'EXPIRED';
  paymentUrl?: string;
  createdAt: string;
}

export default function POS() {
  const [view, setView] = useState<View>('CHARGE');
  const [baseAmount, setBaseAmount] = useState(''); // The amount entered by user
  const [tipAmount, setTipAmount] = useState(0);
  const [customerPhone, setCustomerPhone] = useState('');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);

  // Calculate totals with precision for crypto (USDC has 6 decimals)
  const subtotal = parseFloat(baseAmount) || 0;
  
  // Round to 2 decimal places for compatibility with Coinbase Commerce (which supports max 2 decimals for payment links)
  // We use Math.floor to generally round down/truncate to safe values, but toFixed(2) is standard.
  // User requested "round down if it makes sense", but standard rounding is usually best for currency to avoid accumulating errors.
  // However, to ensure we never exceed 2 decimals, we will format specifically.
  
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
            customerPhone,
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

      {/* Corner Logos */}
      <div className="absolute top-2 left-2 w-8 h-8 z-0 pointer-events-none opacity-50">
        <Image src="/siliconjesus_logo2.png" alt="Logo" fill style={{ objectFit: 'contain' }} />
      </div>
      <div className="absolute top-2 right-2 w-8 h-8 z-0 pointer-events-none opacity-50">
        <Image src="/siliconjesus_logo2.png" alt="Logo" fill style={{ objectFit: 'contain' }} />
      </div>
      <div className="absolute bottom-2 left-2 w-8 h-8 z-0 pointer-events-none opacity-50">
        <Image src="/siliconjesus_logo2.png" alt="Logo" fill style={{ objectFit: 'contain' }} />
      </div>
      <div className="absolute bottom-2 right-2 w-8 h-8 z-0 pointer-events-none opacity-50">
        <Image src="/siliconjesus_logo2.png" alt="Logo" fill style={{ objectFit: 'contain' }} />
      </div>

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
          <PhoneView 
            phone={customerPhone}
            setPhone={setCustomerPhone}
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
              setActiveOrder(null);
              setView('CHARGE');
            }} 
          />
        )}

        {view === 'HISTORY' && (
          <HistoryView onClose={() => setView('CHARGE')} />
        )}
      </div>

      {/* Navigation */}
      {view !== 'PAYMENT' && view !== 'RESULT' && (
        <nav className="p-4 border-t border-white/10 flex justify-between items-center bg-[#0052FF] z-20">
          <button 
            onClick={() => {
                setView('CHARGE');
                setCustomerPhone(''); 
                setTipAmount(0);
            }}
            className={cn("px-4 py-2 text-sm uppercase tracking-widest transition-colors", (view === 'CHARGE' || view === 'TIPPING' || view === 'PHONE') ? "text-white font-bold" : "text-white/60")}
          >
            Charge
          </button>
          <button 
            onClick={() => setView('HISTORY')}
            className={cn("px-4 py-2 text-sm uppercase tracking-widest transition-colors", view === 'HISTORY' ? "text-white font-bold" : "text-white/60")}
          >
            History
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
                        onClick={handleCustomSubmit}
                        className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full uppercase tracking-widest mb-4 active:scale-95 transition-transform"
                     >
                        Add Tip
                     </button>
                     <button 
                        onClick={() => setCustomTip(false)}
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
                onClick={onBack}
                className="w-full h-12 border border-white/20 text-white rounded-full uppercase tracking-widest mt-4 active:bg-white/10 active:scale-95 transition-all"
            >
                Back
            </button>
        </div>
    );
}


function PhoneView({
  phone,
  setPhone,
  subtotal,
  tax,
  tip,
  total,
  onBack,
  onCharge,
  loading
}: {
  phone: string;
  setPhone: (v: string) => void;
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  onBack: () => void;
  onCharge: () => void;
  loading: boolean;
}) {
  return (
    <div className="flex-1 flex flex-col p-6">
      <div className="flex-1 flex flex-col justify-center space-y-8">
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
          <p className="text-blue-200 text-sm">Optional: Enter phone number</p>
        </div>

        <input
          type="tel"
          placeholder="+15550000000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full bg-white/10 border border-white/20 rounded-xl p-4 text-white text-center text-2xl placeholder:text-white/30 focus:outline-none focus:border-white/50 transition-colors"
        />
      </div>

      <div className="space-y-4">
        <button
          onClick={() => {
            if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
                window.navigator.vibrate(10);
            }
            onCharge();
          }}
          disabled={loading}
          className="w-full h-16 bg-white text-[#0052FF] font-bold rounded-full disabled:opacity-50 uppercase tracking-widest hover:bg-blue-50 active:scale-95 transition-all"
        >
          {loading ? 'Processing...' : (phone ? 'Send Receipt & Charge' : `Charge $${total.toFixed(2)} (No Receipt)`)}
        </button>
        
        <button
          onClick={onBack}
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
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/pos/orders/${order.id}`);
        if (res.ok) {
          const updated = await res.json();
          if (updated.status === 'PAID' || updated.status === 'FAILED' || updated.status === 'EXPIRED') {
            onComplete(updated);
          }
        }
      } catch (e) {
        console.error('Polling error', e);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [order.id, onComplete]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative">
      <div className="absolute top-4 left-4 z-20">
        <button onClick={onCancel} className="text-blue-200 uppercase text-xs tracking-widest hover:text-white active:opacity-50">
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
        // Fire confetti
        const duration = 3 * 1000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

        const interval: any = setInterval(function() {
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
        onClick={onReset}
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
        <h2 className="text-sm uppercase tracking-widest text-white">History</h2>
        <button onClick={onClose} className="text-blue-200 text-sm uppercase tracking-widest hover:text-white active:opacity-50">Close</button>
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
