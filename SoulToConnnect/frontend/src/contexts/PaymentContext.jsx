/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from 'react';

const PaymentContext = createContext();
const API_URL = import.meta.env.VITE_API_URL;

export const usePayment = () => useContext(PaymentContext);

export const PaymentProvider = ({ children }) => {
  const startPayment = async (request, callbacks = {}) => {
    const payload = typeof request === 'number' ? { amount: request } : request;

    if (!payload || (payload.amount !== undefined && Number(payload.amount) <= 0)) {
      const error = new Error('Invalid payment request');
      callbacks.onError?.(error);
      alert(error.message);
      return false;
    }

    if (!window.Razorpay) {
      const error = new Error('Razorpay is not loaded');
      callbacks.onError?.(error);
      alert(error.message);
      return false;
    }

    try {
      const token = localStorage.getItem('token');
      const orderResponse = await fetch(`${API_URL}/api/payment/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok || !order.success) {
        throw new Error(order.message || order.error || 'Unable to create payment order');
      }

      const razorpay = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'SoulToConnect',
        description: callbacks.description || 'SoulToConnect payment',
        order_id: order.id,
        prefill: order.prefill || {},
        method: {
          upi: true,
          card: true,
          netbanking: true,
          // External gateway-supported wallets; no SoulToConnect cash balance is created.
          wallet: true,
        },
        handler: async (gatewayResponse) => {
          try {
            const verificationResponse = await fetch(`${API_URL}/api/payment/verify-payment`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${localStorage.getItem('token')}`,
              },
              body: JSON.stringify(gatewayResponse),
            });
            const verification = await verificationResponse.json();

            if (!verificationResponse.ok || !verification.success) {
              throw new Error(verification.message || 'Payment received but booking confirmation failed');
            }

            alert(callbacks.successMessage || 'Payment successful and booking confirmed.');
            callbacks.onSuccess?.(verification);
          } catch (error) {
            alert(error.message);
            callbacks.onError?.(error);
          }
        },
        modal: {
          ondismiss: () => callbacks.onDismiss?.(),
        },
        theme: { color: '#a53d00' },
      });

      razorpay.on('payment.failed', (failure) => {
        const error = new Error(failure.error?.description || 'Payment failed');
        callbacks.onError?.(error);
      });
      razorpay.open();
      return true;
    } catch (error) {
      console.error(error);
      alert(error.message || 'Payment failed');
      callbacks.onError?.(error);
      return false;
    }
  };

  return (
    <PaymentContext.Provider value={{ startPayment }}>
      {children}
    </PaymentContext.Provider>
  );
};
