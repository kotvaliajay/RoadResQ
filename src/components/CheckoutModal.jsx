import React, { useState, useEffect } from 'react';
import {
  X,
  Smartphone,
  CreditCard,
  Banknote,
  Tag,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  Printer,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { formatINR, formatTime, ISSUE_LABELS } from '../lib/constants.js';

export default function CheckoutModal({
  open,
  onClose,
  request,
  promoCodes = [],
  onPaymentSuccess,
}) {
  const [method, setMethod] = useState('upi'); // 'upi' | 'card' | 'cash'
  const [upiId, setUpiId] = useState('rohan@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8842');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('418');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null); // { code, discount, description }
  const [promoError, setPromoError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !request) return;
    setError('');
    setPromoError('');
    if (request.promoCode) {
      setPromoInput(request.promoCode);
      setAppliedPromo({
        code: request.promoCode,
        discount: request.discountAmount || 0,
      });
    } else {
      setPromoInput('');
      setAppliedPromo(null);
    }
  }, [open, request?.id]);

  if (!open || !request) return null;

  const grossTotal = request.estimatedSubtotal + request.estimatedFee + request.platformFee;
  const discount = appliedPromo?.discount || 0;
  const finalTotal = Math.max(0, grossTotal - discount);
  const isPaid = request.paymentStatus === 'paid';

  const handleApplyPromo = async (codeOverride) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    setPromoError('');
    if (!code) {
      setAppliedPromo(null);
      return;
    }
    try {
      const result = await api.validatePromo(code, grossTotal);
      setAppliedPromo(result);
      setPromoInput(result.code);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err.message);
    }
  };

  const handlePay = async () => {
    setError('');
    setBusy(true);
    try {
      const payload = {
        method,
        promoCode: appliedPromo?.code || '',
      };
      if (method === 'upi') payload.upiId = upiId;
      if (method === 'card') {
        const digits = cardNumber.replace(/\D/g, '');
        payload.cardLast4 = digits.slice(-4) || '8842';
      }
      // Small realistic settlement pause for mock UPI/Card
      if (method !== 'cash') {
        await new Promise((r) => setTimeout(r, 650));
      }
      const updated = await api.payRequest(request.id, payload);
      onPaymentSuccess(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
              {isPaid ? 'Digital Payment Receipt' : 'Mock Safe Checkout'}
            </p>
            <h2 className="text-base font-extrabold">
              {request.code} · {formatINR(isPaid ? request.estimatedTotal : finalTotal)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isPaid ? (
            /* ================= PAID DIGITAL RECEIPT ================= */
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h3 className="mt-2 text-base font-extrabold text-emerald-950">Payment Successful</h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Ref: <strong className="tabular-nums">{request.paymentRef}</strong>
                </p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  <span className="uppercase">{request.paymentMethod}</span> ·{' '}
                  <span className="uppercase">{formatTime(request.paidAt || request.updatedAt)}</span>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Service</span>
                  <span className="font-bold text-slate-900">
                    {request.serviceType === 'fuel'
                      ? `${request.fuelLiters}L ${request.fuelType === 'diesel' ? 'Diesel' : 'Petrol'}`
                      : ISSUE_LABELS[request.issueType]}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Provider</span>
                  <span className="font-bold text-slate-900">
                    {request.assignedProvider?.shortName || 'RoadResQ Partner'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal + Service</span>
                  <span className="tabular-nums font-semibold">
                    {formatINR(request.estimatedSubtotal + request.estimatedFee)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Platform Fee</span>
                  <span className="tabular-nums font-semibold">
                    {formatINR(request.platformFee)}
                  </span>
                </div>
                {request.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Promo ({request.promoCode})</span>
                    <span className="tabular-nums">-{formatINR(request.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                  <span>Total Paid</span>
                  <span className="tabular-nums">{formatINR(request.estimatedTotal)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-xl bg-slate-900 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            /* ================= CHECKOUT FORM ================= */
            <>
              {/* Itemized Summary */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {request.serviceType === 'fuel'
                      ? `${request.fuelLiters}L ${request.fuelType === 'diesel' ? 'Diesel' : 'Petrol'}`
                      : 'Mechanic Callout'}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(request.estimatedSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    {request.serviceType === 'fuel' ? 'Express Delivery Fee' : 'Repair Charge'}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(request.estimatedFee)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Platform &amp; Safety Fee</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(request.platformFee)}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Promo Applied ({appliedPromo.code})</span>
                    <span className="tabular-nums">-{formatINR(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(finalTotal)}</span>
                </div>
              </div>

              {/* Promo Code Box */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Promo code (e.g. RESQ50)"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-bold uppercase focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplyPromo()}
                    className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="text-[11px] font-semibold text-rose-600">{promoError}</p>}
                {promoCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {promoCodes.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => handleApplyPromo(p.code)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                          appliedPromo?.code === p.code
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                            : 'border-dashed border-slate-300 text-slate-600 hover:border-orange-400'
                        }`}
                        title={p.description}
                      >
                        {p.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Payment Method Tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                {[
                  { id: 'upi', label: 'UPI', icon: Smartphone },
                  { id: 'card', label: 'Card', icon: CreditCard },
                  { id: 'cash', label: 'Cash', icon: Banknote },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMethod(m.id);
                        setError('');
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer ${
                        active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {method === 'upi' && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { name: 'GPay', vpa: 'rohan@okaxis' },
                      { name: 'PhonePe', vpa: 'rohan@ybl' },
                      { name: 'Paytm', vpa: 'rohan@paytm' },
                      { name: 'BHIM', vpa: 'rohan@upi' },
                    ].map((app) => (
                      <button
                        key={app.name}
                        type="button"
                        onClick={() => setUpiId(app.vpa)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          upiId === app.vpa
                            ? 'border-orange-500 bg-orange-50 text-orange-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {app.name}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                  <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 border border-dashed border-slate-200">
                    {/* Stylized mini mock QR grid */}
                    <svg viewBox="0 0 36 36" className="h-10 w-10 shrink-0 rounded bg-white p-1 border border-slate-200">
                      <rect x="2" y="2" width="10" height="10" fill="#0F172A" />
                      <rect x="4" y="4" width="6" height="6" fill="#FFFFFF" />
                      <rect x="5" y="5" width="4" height="4" fill="#0F172A" />
                      <rect x="24" y="2" width="10" height="10" fill="#0F172A" />
                      <rect x="26" y="4" width="6" height="6" fill="#FFFFFF" />
                      <rect x="27" y="5" width="4" height="4" fill="#0F172A" />
                      <rect x="2" y="24" width="10" height="10" fill="#0F172A" />
                      <rect x="4" y="26" width="6" height="6" fill="#FFFFFF" />
                      <rect x="5" y="27" width="4" height="4" fill="#0F172A" />
                      <rect x="16" y="6" width="3" height="3" fill="#EA580C" />
                      <rect x="16" y="14" width="4" height="4" fill="#0F172A" />
                      <rect x="22" y="16" width="4" height="4" fill="#0F172A" />
                      <rect x="16" y="22" width="3" height="6" fill="#0F172A" />
                      <rect x="24" y="24" width="4" height="4" fill="#EA580C" />
                      <rect x="30" y="28" width="4" height="6" fill="#0F172A" />
                    </svg>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      <p className="font-bold text-slate-800">Simulated Instant UPI</p>
                      <p>Mock sandbox — no real bank charge occurs.</p>
                    </div>
                  </div>
                </div>
              )}

              {method === 'card' && (
                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5">
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="Card Number"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="CVV"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold tabular-nums focus:border-orange-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Test sandbox only — do not enter real card credentials.
                  </p>
                </div>
              )}

              {method === 'cash' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  Pay <strong>{formatINR(finalTotal)}</strong> directly to your fuel rider or
                  mechanic upon arrival. We&apos;ll notify the provider to collect cash.
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handlePay}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 hover:from-emerald-500 hover:to-teal-500 transition cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {method === 'cash'
                  ? `Confirm Cash on Delivery · ${formatINR(finalTotal)}`
                  : `Pay ${formatINR(finalTotal)} via ${method.toUpperCase()}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
