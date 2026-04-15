import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import { CheckCircle, ArrowRight, Loader2 } from 'lucide-react';

export default function EwiCodeSuccessPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const tier = searchParams.get('tier');
  const [status, setStatus] = useState('verifying');

  useEffect(() => {
    if (!sessionId) {
      navigate('/ewi-code');
      return;
    }

    const verify = async () => {
      try {
        const res = await api.get(`/api/ewi-code/purchase/status/${sessionId}`);
        if (res.data.payment_status === 'paid') {
          setStatus('success');
        } else {
          setStatus('pending');
        }
      } catch {
        setStatus('error');
      }
    };

    verify();
    const interval = setInterval(verify, 3000);
    return () => clearInterval(interval);
  }, [sessionId, navigate]);

  const tierNames = {
    core: 'The EWI Code\u2122',
    executive: 'The EWI Code\u2122 \u2014 Executive Edition',
    institutional: 'The EWI Code\u2122 \u2014 Institutional Edition',
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6" style={{ fontFamily: "'Manrope', sans-serif" }}>
      <div className="max-w-lg w-full text-center" data-testid="ewi-code-success-page">
        {status === 'verifying' && (
          <>
            <Loader2 className="w-10 h-10 text-[#C5A880] animate-spin mx-auto mb-6" />
            <h1 className="text-3xl font-medium text-[#e5e5e5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Verifying Payment
            </h1>
            <p className="text-[#a3a3a3]">Please wait while we confirm your purchase...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle className="w-12 h-12 text-[#C5A880] mx-auto mb-6" strokeWidth={1.5} />
            <h1 className="text-3xl md:text-4xl font-medium text-[#e5e5e5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Purchase Confirmed
            </h1>
            <p className="text-[#a3a3a3] mb-2">{tierNames[tier] || 'The EWI Code\u2122'}</p>
            <p className="text-sm text-[#525252] mb-10">
              Your access has been activated. You may now begin configuring your corporate appearance doctrine.
            </p>
            <button
              onClick={() => navigate('/ewi-code/builder')}
              className="bg-[#C5A880] text-[#0a0a0a] px-10 py-4 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300"
              data-testid="ewi-code-begin-builder-btn"
            >
              Begin Configuration
              <ArrowRight className="inline ml-3 w-4 h-4" />
            </button>
          </>
        )}
        {status === 'pending' && (
          <>
            <Loader2 className="w-10 h-10 text-[#C5A880] animate-spin mx-auto mb-6" />
            <h1 className="text-3xl font-medium text-[#e5e5e5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Payment Processing
            </h1>
            <p className="text-[#a3a3a3]">Your payment is being processed. This page will update automatically.</p>
          </>
        )}
        {status === 'error' && (
          <>
            <h1 className="text-3xl font-medium text-[#e5e5e5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Verification Issue
            </h1>
            <p className="text-[#a3a3a3] mb-8">We were unable to verify this transaction. Please contact support.</p>
            <button
              onClick={() => navigate('/ewi-code')}
              className="border border-[#262626] text-[#e5e5e5] px-8 py-3 text-sm tracking-[0.15em] uppercase hover:bg-[#1a1a1a] transition-all duration-300"
            >
              Return
            </button>
          </>
        )}
      </div>
    </div>
  );
}
