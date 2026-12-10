// import React, { useState, useEffect } from 'react';
// import { ShieldCheck, Lock, XCircle } from 'lucide-react';
// import { apiRequest } from '../../services/api.js';
// import { useToast } from '../../context/ToastContext.jsx';
// import { Modal, NeonButton, StatusBadge } from '../ui/GlassUI.jsx';
// import { formatINR } from '../../utils/format.js';

// function loadRazorpayScript() {
//   return new Promise((resolve) => {
//     if (window.Razorpay) return resolve(true);
//     const script = document.createElement('script');
//     script.src = 'https://checkout.razorpay.com/v1/checkout.js';
//     script.onload = () => resolve(true);
//     script.onerror = () => resolve(false);
//     document.body.appendChild(script);
//   });
// }

// export function PaymentGatewayModal({ open, order, payer, onSuccess, onCancel }) {
//   const { toast } = useToast();
//   const [verifying, setVerifying] = useState(false);

//   useEffect(() => {
//     if (!open || !order) return;
//     if (order.mode === 'razorpay_live' && order.keyId) {
//       (async () => {
//         const loaded = await loadRazorpayScript();
//         if (!loaded) {
//           toast('Unable to load Razorpay Checkout SDK.', 'error');
//           return;
//         }
//         const options = {
//           key: order.keyId,
//           amount: order.amountPaise,
//           currency: 'INR',
//           name: 'Eventra India',
//           description: `Order ${order.transactionId}`,
//           order_id: order.orderId,
//           prefill: {
//             name: payer?.name || '',
//             email: payer?.email || '',
//             contact: payer?.contact || ''
//           },
//           handler: async (response) => {
//             setVerifying(true);
//             try {
//               const verified = await apiRequest('/payments/verify', {
//                 method: 'POST',
//                 body: {
//                   paymentId: order.paymentId,
//                   razorpay_order_id: response.razorpay_order_id,
//                   razorpay_payment_id: response.razorpay_payment_id,
//                   razorpay_signature: response.razorpay_signature,
//                   paymentMethod: 'razorpay'
//                 }
//               });
//               onSuccess(verified);
//             } catch (err) {
//               toast(err.message, 'error');
//             } finally {
//               setVerifying(false);
//             }
//           },
//           modal: {
//             ondismiss: async () => {
//               await apiRequest(`/payments/${order.paymentId}/fail`, {
//                 method: 'POST',
//                 body: { reason: 'Razorpay checkout popup dismissed before payment completion.' }
//               }).catch(() => {});
//               onCancel();
//             }
//           },
//           theme: { color: '#065F46' }
//         };
//         const rzp = new window.Razorpay(options);
//         rzp.on('payment.failed', async (resp) => {
//           const failMsg = resp?.error?.description || 'Razorpay real-time payment authorization failed.';
//           await apiRequest(`/payments/${order.paymentId}/fail`, {
//             method: 'POST',
//             body: { reason: failMsg }
//           }).catch(() => {});
//           toast(failMsg, 'error');
//           onCancel();
//         });
//         rzp.open();
//       })();
//     }
//   }, [open, order, payer, onSuccess, onCancel, toast]);

//   if (!open || !order) return null;
//   if (order.mode === 'razorpay_live') return null;

//   const handleAuthorize = async (e) => {
//     e.preventDefault();
//     setVerifying(true);
//     try {
//       const verified = await apiRequest('/payments/verify', {
//         method: 'POST',
//         body: {
//           paymentId: order.paymentId,
//           orderToken: order.orderToken,
//           paymentMethod: 'razorpay'
//         }
//       });
//       onSuccess(verified);
//     } catch (err) {
//       toast(err.message, 'error');
//     } finally {
//       setVerifying(false);
//     }
//   };

//   const handleAbort = async (customReason) => {
//     try {
//       await apiRequest(`/payments/${order.paymentId}/fail`, {
//         method: 'POST',
//         body: { reason: customReason || 'Razorpay checkout cancelled before authorization.' }
//       });
//     } catch {
//       // ignore
//     }
//     onCancel();
//   };

//   return (
//     <Modal
//       open={open}
//       onClose={() => handleAbort('Razorpay checkout closed by user.')}
//       title="Razorpay Checkout"
//       subtitle={`Order ${order.orderId} • Settled to Platform Treasury`}
//       maxWidth="max-w-md"
//     >
//       <form onSubmit={handleAuthorize} className="space-y-5">
//         <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] flex items-center justify-between">
//           <div>
//             <p className="text-xs text-[#71717A]">Total Payable Amount</p>
//             <p className="text-2xl font-bold text-[#18181B] font-mono">{formatINR(order.amount)}</p>
//           </div>
//           <StatusBadge color="emerald">
//             <Lock className="w-3 h-3" /> Razorpay Secured
//           </StatusBadge>
//         </div>

//         <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] space-y-2 text-xs">
//           <div className="flex items-center justify-between">
//             <span className="font-bold text-[#18181B]">Razorpay Live Integration Bridge</span>
//             <span className="font-mono text-[#065F46]">{order.transactionId}</span>
//           </div>
//           <p className="text-[#71717A] leading-relaxed">
//             When <code className="font-mono text-[#065F46]">RAZORPAY_KEY_ID</code> and <code className="font-mono text-[#065F46]">RAZORPAY_KEY_SECRET</code> are configured in <code className="font-mono">server/.env</code>, Razorpay&apos;s live popup launches automatically with UPI, Cards, Netbanking &amp; Wallets. Authorize below for local sandbox verification.
//           </p>
//         </div>

//         <div className="space-y-2.5">
//           <div className="flex items-center gap-3">
//             <NeonButton
//               type="button"
//               variant="rose"
//               size="md"
//               className="flex-1"
//               onClick={() => handleAbort('Cancelled by user at Razorpay checkout.')}
//               disabled={verifying}
//             >
//               <XCircle className="w-4 h-4" /> Cancel
//             </NeonButton>
//             <NeonButton type="submit" variant="emerald" size="md" className="flex-1" disabled={verifying}>
//               <ShieldCheck className="w-4 h-4" />
//               {verifying ? 'Verifying...' : 'Authorize Razorpay'}
//             </NeonButton>
//           </div>
//           <button
//             type="button"
//             disabled={verifying}
//             onClick={() => handleAbort('Bank authorization declined during Razorpay checkout (simulated).')}
//             className="w-full text-[11px] text-[#71717A] hover:text-[#E11D48] font-medium py-1 transition-colors cursor-pointer"
//           >
//             Simulate Bank Decline / Failed Transaction
//           </button>
//         </div>
//       </form>
//     </Modal>
//   );
// }



// ai code 
import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Lock, XCircle } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, NeonButton, StatusBadge } from '../ui/GlassUI.jsx';
import { formatINR } from '../../utils/format.js';

let razorpayScriptPromise = null;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export function PaymentGatewayModal({ open, order, payer, onSuccess, onCancel }) {
  const { toast } = useToast();
  const [verifying, setVerifying] = useState(false);

  // Track which orderId has already opened Razorpay so parent re-renders never re-open it
  const openedOrderIdRef = useRef(null);

  // Keep latest callbacks/payer in a ref without triggering useEffect
  const latestPropsRef = useRef({ payer, onSuccess, onCancel, toast });
  latestPropsRef.current = { payer, onSuccess, onCancel, toast };

  useEffect(() => {
    if (!open || !order) {
      openedOrderIdRef.current = null;
      return;
    }

    if (order.mode !== 'razorpay_live' || !order.keyId) return;

    // Guard: already opened for this exact order
    if (openedOrderIdRef.current === order.orderId) return;
    openedOrderIdRef.current = order.orderId;

    let cancelled = false;

    (async () => {
      const loaded = await loadRazorpayScript();
      if (cancelled) return;

      if (!loaded) {
        openedOrderIdRef.current = null;
        latestPropsRef.current.toast('Unable to load Razorpay Checkout SDK.', 'error');
        return;
      }

      const currentPayer = latestPropsRef.current.payer;

      const options = {
        key: order.keyId,
        amount: order.amountPaise,
        currency: 'INR',
        name: 'Eventra India',
        description: `Order ${order.transactionId}`,
        order_id: order.orderId,
        prefill: {
          name: currentPayer?.name || '',
          email: currentPayer?.email || '',
          contact: currentPayer?.contact || ''
        },
        handler: async (response) => {
          setVerifying(true);
          try {
            const verified = await apiRequest('/payments/verify', {
              method: 'POST',
              body: {
                paymentId: order.paymentId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                paymentMethod: 'razorpay'
              }
            });
            latestPropsRef.current.onSuccess(verified);
          } catch (err) {
            latestPropsRef.current.toast(err.message, 'error');
          } finally {
            setVerifying(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await apiRequest(`/payments/${order.paymentId}/fail`, {
              method: 'POST',
              body: { reason: 'Razorpay checkout popup dismissed before payment completion.' }
            }).catch(() => {});
            latestPropsRef.current.onCancel();
          }
        },
        theme: { color: '#065F46' }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        const failMsg = resp?.error?.description || 'Razorpay real-time payment authorization failed.';
        await apiRequest(`/payments/${order.paymentId}/fail`, {
          method: 'POST',
          body: { reason: failMsg }
        }).catch(() => {});
        latestPropsRef.current.toast(failMsg, 'error');
        latestPropsRef.current.onCancel();
      });

      rzp.open();
    })();

    return () => {
      cancelled = true;
    };
  }, [open, order?.orderId, order?.mode, order?.keyId]);

  if (!open || !order) return null;
  if (order.mode === 'razorpay_live') return null;

  const handleAuthorize = async (e) => {
    e.preventDefault();
    setVerifying(true);
    try {
      const verified = await apiRequest('/payments/verify', {
        method: 'POST',
        body: {
          paymentId: order.paymentId,
          orderToken: order.orderToken,
          paymentMethod: 'razorpay'
        }
      });
      onSuccess(verified);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleAbort = async (customReason) => {
    try {
      await apiRequest(`/payments/${order.paymentId}/fail`, {
        method: 'POST',
        body: { reason: customReason || 'Razorpay checkout cancelled before authorization.' }
      });
    } catch {
      // ignore
    }
    onCancel();
  };

  return (
    <Modal
      open={open}
      onClose={() => handleAbort('Razorpay checkout closed by user.')}
      title="Razorpay Checkout"
      subtitle={`Order ${order.orderId} • Settled to Platform Treasury`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleAuthorize} className="space-y-5">
        <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] flex items-center justify-between">
          <div>
            <p className="text-xs text-[#71717A]">Total Payable Amount</p>
            <p className="text-2xl font-bold text-[#18181B] font-mono">{formatINR(order.amount)}</p>
          </div>
          <StatusBadge color="emerald">
            <Lock className="w-3 h-3" /> Razorpay Secured
          </StatusBadge>
        </div>

        <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#18181B]">Razorpay Live Integration Bridge</span>
            <span className="font-mono text-[#065F46]">{order.transactionId}</span>
          </div>
          <p className="text-[#71717A] leading-relaxed">
            Configure <code className="font-mono text-[#065F46]">RAZORPAY_KEY_ID</code> and <code className="font-mono text-[#065F46]">RAZORPAY_KEY_SECRET</code> in <code className="font-mono">server/.env</code> so every checkout opens Razorpay&apos;s live popup with UPI, Cards, Netbanking &amp; Wallets.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <NeonButton
            type="button"
            variant="rose"
            size="md"
            className="flex-1"
            onClick={() => handleAbort('Cancelled by user at Razorpay checkout.')}
            disabled={verifying}
          >
            <XCircle className="w-4 h-4" /> Cancel
          </NeonButton>
          <NeonButton type="submit" variant="emerald" size="md" className="flex-1" disabled={verifying}>
            <ShieldCheck className="w-4 h-4" />
            {verifying ? 'Verifying...' : 'Authorize Razorpay'}
          </NeonButton>
        </div>
      </form>
    </Modal>
  );
}