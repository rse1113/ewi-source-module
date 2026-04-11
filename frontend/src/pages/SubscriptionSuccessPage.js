import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Check, Loader2, AlertCircle, ArrowRight } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const SubscriptionSuccessPage = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const { checkAuth } = useAuth();
  const [status, setStatus] = useState('polling'); // polling, success, error, expired
  const [paymentData, setPaymentData] = useState(null);
  const attemptsRef = useRef(0);
  const maxAttempts = 8;
  const pollInterval = 2500;

  useEffect(() => {
    if (!sessionId) {
      setStatus('error');
      return;
    }

    const pollStatus = async () => {
      if (attemptsRef.current >= maxAttempts) {
        setStatus('error');
        return;
      }

      try {
        const res = await axios.get(`${API_URL}/api/subscriptions/status/${sessionId}`, {
          withCredentials: true
        });
        setPaymentData(res.data);

        if (res.data.payment_status === 'paid') {
          setStatus('success');
          await checkAuth();
          return;
        } else if (res.data.status === 'expired') {
          setStatus('expired');
          return;
        }

        attemptsRef.current += 1;
        setTimeout(pollStatus, pollInterval);
      } catch {
        attemptsRef.current += 1;
        if (attemptsRef.current >= maxAttempts) {
          setStatus('error');
        } else {
          setTimeout(pollStatus, pollInterval);
        }
      }
    };

    pollStatus();
  }, [sessionId, checkAuth]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center" data-testid="subscription-success-page">
        {/* Logo */}
        <Link to="/dashboard" className="inline-block mb-12">
          <img src="/ewi-logo.png" alt="EWI" className="h-12 w-12 object-contain opacity-90 mx-auto" />
        </Link>

        {status === 'polling' && (
          <div data-testid="payment-polling">
            <Loader2 size={48} className="animate-spin text-[#a3a3a3] mx-auto mb-6" />
            <h1 className="font-outfit text-2xl font-light text-[#f5f5f5] mb-3">
              Confirming Your Payment
            </h1>
            <p className="text-[#737373] text-sm">
              Please wait while we verify your subscription...
            </p>
          </div>
        )}

        {status === 'success' && (
          <div data-testid="payment-success">
            <div className="w-16 h-16 bg-[#141414] border border-[#262626] flex items-center justify-center mx-auto mb-6">
              <Check size={32} className="text-[#e5e5e5]" />
            </div>
            <h1 className="font-outfit text-2xl font-light text-[#f5f5f5] mb-3">
              Subscription Activated
            </h1>
            <p className="text-[#737373] text-sm mb-8">
              Your plan is now active. All premium features are unlocked.
            </p>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 bg-[#e5e5e5] text-[#0a0a0a] px-8 py-3 text-sm font-medium hover:bg-white transition-colors"
              data-testid="go-to-dashboard"
            >
              Go to Dashboard <ArrowRight size={16} />
            </Link>
          </div>
        )}

        {status === 'expired' && (
          <div data-testid="payment-expired">
            <AlertCircle size={48} className="text-[#737373] mx-auto mb-6" />
            <h1 className="font-outfit text-2xl font-light text-[#f5f5f5] mb-3">
              Session Expired
            </h1>
            <p className="text-[#737373] text-sm mb-8">
              This payment session has expired. Please try again.
            </p>
            <Link
              to="/pricing"
              className="inline-block border border-[#262626] text-[#a3a3a3] hover:text-[#f5f5f5] hover:border-[#404040] px-8 py-3 text-sm transition-all"
            >
              Back to Pricing
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div data-testid="payment-error">
            <AlertCircle size={48} className="text-[#737373] mx-auto mb-6" />
            <h1 className="font-outfit text-2xl font-light text-[#f5f5f5] mb-3">
              Something Went Wrong
            </h1>
            <p className="text-[#737373] text-sm mb-8">
              We couldn't confirm your payment. If you were charged, your subscription will activate shortly.
            </p>
            <div className="flex flex-col gap-3">
              <Link
                to="/dashboard"
                className="inline-block bg-[#e5e5e5] text-[#0a0a0a] px-8 py-3 text-sm font-medium hover:bg-white transition-colors"
              >
                Go to Dashboard
              </Link>
              <Link
                to="/pricing"
                className="inline-block text-[#737373] hover:text-[#a3a3a3] text-sm transition-colors"
              >
                Try Again
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SubscriptionSuccessPage;
