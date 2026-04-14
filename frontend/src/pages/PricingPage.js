import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { toast } from 'sonner';
import { 
  Check, X, ArrowLeft, Crown, Building2, User, 
  Zap, FileText, Shirt, Archive, Download, Image,
  Loader2
} from 'lucide-react';


const TIER_FEATURES = [
  { key: 'quick_outfit', label: 'Quick Outfit Widget', icon: Zap, free: true, individual: true, corporate: true },
  { key: 'wardrobe_generator', label: 'Wardrobe Guide Generator', icon: FileText, free: false, individual: true, corporate: true, freeNote: 'Limited' },
  { key: 'outfit_engine', label: 'AI Outfit Engine', icon: Shirt, free: false, individual: true, corporate: true },
  { key: 'outfit_images', label: 'AI Outfit Visualizations', icon: Image, free: false, individual: true, corporate: true },
  { key: 'digital_closet', label: 'Digital Closet', icon: Archive, free: false, individual: true, corporate: true, corpNote: 'Unlimited' },
  { key: 'pdf_export', label: 'PDF Exports', icon: Download, free: false, individual: true, corporate: true },
  { key: 'white_label', label: 'White-Label Branding', icon: Crown, free: false, individual: false, corporate: true },
  { key: 'crm', label: 'Client Management (CRM)', icon: Building2, free: false, individual: false, corporate: true },
];

const FeatureRow = ({ feature }) => (
  <div className="grid grid-cols-4 gap-4 py-4 border-b border-[#1f1f1f] items-center" data-testid={`feature-row-${feature.key}`}>
    <div className="flex items-center gap-3 col-span-1">
      <feature.icon size={16} className="text-[#737373] shrink-0" strokeWidth={1} />
      <span className="text-[#a3a3a3] text-sm">{feature.label}</span>
    </div>
    <div className="text-center">
      {feature.free ? (
        <Check size={18} className="text-[#a3a3a3] mx-auto" />
      ) : feature.freeNote ? (
        <span className="text-[#737373] text-xs italic">{feature.freeNote}</span>
      ) : (
        <X size={18} className="text-[#333] mx-auto" />
      )}
    </div>
    <div className="text-center">
      {feature.individual ? (
        <Check size={18} className="text-[#e5e5e5] mx-auto" />
      ) : (
        <X size={18} className="text-[#333] mx-auto" />
      )}
    </div>
    <div className="text-center">
      {feature.corporate ? (
        feature.corpNote ? (
          <span className="text-[#e5e5e5] text-xs font-medium">{feature.corpNote}</span>
        ) : (
          <Check size={18} className="text-[#e5e5e5] mx-auto" />
        )
      ) : (
        <X size={18} className="text-[#333] mx-auto" />
      )}
    </div>
  </div>
);

const PricingPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [billing, setBilling] = useState('monthly');
  const [loadingPkg, setLoadingPkg] = useState(null);
  const [currentTier, setCurrentTier] = useState('free');
  const [isTrial, setIsTrial] = useState(false);
  const [trialDays, setTrialDays] = useState(0);

  useEffect(() => {
    if (user) {
      const fetchSub = async () => {
        try {
          const res = await api.get(`/api/subscriptions/current`, { withCredentials: true });
          setCurrentTier(res.data.tier);
          setIsTrial(res.data.is_trial || false);
          setTrialDays(res.data.trial_days_remaining || 0);
        } catch {
          setCurrentTier(user.subscription_tier || 'free');
        }
      };
      fetchSub();
    }
  }, [user]);

  const handleSubscribe = async (packageId) => {
    if (!user) {
      navigate('/register');
      return;
    }
    setLoadingPkg(packageId);
    try {
      const res = await api.post(`/api/subscriptions/checkout`, {
        package_id: packageId,
        origin_url: window.location.origin
      }, { withCredentials: true });

      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      const detail = err.response?.data?.detail || 'Unable to start checkout. Please try again.';
      toast.error(detail);
      console.error('Checkout error:', err);
    } finally {
      setLoadingPkg(null);
    }
  };

  const individualPrice = billing === 'monthly' ? '19.99' : '199.99';
  const individualPeriod = billing === 'monthly' ? '/mo' : '/yr';
  const individualPkg = billing === 'monthly' ? 'individual_monthly' : 'individual_annual';

  const corporatePrice = billing === 'monthly' ? '49.99' : '499.99';
  const corporatePeriod = billing === 'monthly' ? '/mo' : '/yr';
  const corporatePkg = billing === 'monthly' ? 'corporate_monthly' : 'corporate_annual';

  const individualSavings = billing === 'annual' ? 'Save $39.89/yr' : null;
  const corporateSavings = billing === 'annual' ? 'Save $99.89/yr' : null;

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-3">
            <img src="/ewi-logo.png" alt="EWI" className="h-9 w-9 object-contain opacity-90" />
          </Link>
          <div className="flex items-center gap-4">
            {user ? (
              <Link to="/dashboard" className="text-[#737373] hover:text-[#f5f5f5] transition-colors text-sm flex items-center gap-2">
                <ArrowLeft size={16} /> Dashboard
              </Link>
            ) : (
              <div className="flex items-center gap-4">
                <Link to="/login" className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors text-sm">Sign In</Link>
                <Link to="/register" className="bg-[#e5e5e5] text-[#0a0a0a] px-4 py-2 text-sm hover:bg-white transition-colors">
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-16">
        {/* Hero */}
        <div className="text-center mb-16" data-testid="pricing-hero">
          <h1 className="font-outfit text-4xl sm:text-5xl font-light text-[#f5f5f5] mb-4 tracking-tight">
            Invest in Your Image
          </h1>
          <p className="text-[#737373] text-base max-w-xl mx-auto mb-10">
            Choose the plan that matches your executive ambitions. {!user ? 'Start with a 7-day free trial.' : 'Upgrade or cancel anytime.'}
          </p>

          {/* Billing Toggle */}
          <div className="inline-flex items-center gap-1 bg-[#141414] border border-[#262626] p-1" data-testid="billing-toggle">
            <button
              onClick={() => setBilling('monthly')}
              className={`px-5 py-2 text-sm transition-all ${
                billing === 'monthly'
                  ? 'bg-[#e5e5e5] text-[#0a0a0a]'
                  : 'text-[#737373] hover:text-[#a3a3a3]'
              }`}
              data-testid="billing-monthly"
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling('annual')}
              className={`px-5 py-2 text-sm transition-all ${
                billing === 'annual'
                  ? 'bg-[#e5e5e5] text-[#0a0a0a]'
                  : 'text-[#737373] hover:text-[#a3a3a3]'
              }`}
              data-testid="billing-annual"
            >
              Annual
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-20" data-testid="pricing-cards">
          {/* Free Tier */}
          <div className="bg-[#141414] border border-[#262626] p-8 flex flex-col" data-testid="tier-free">
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <User size={20} className="text-[#737373]" strokeWidth={1} />
                <span className="text-[#737373] text-sm uppercase tracking-widest">Free</span>
              </div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="font-outfit text-4xl font-light text-[#f5f5f5]">$0</span>
              </div>
              <p className="text-[#737373] text-sm">Get started with the basics</p>
            </div>
            <div className="space-y-3 mb-8 flex-1">
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#737373] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">Quick Outfit Widget</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">Wardrobe Guide Generator</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">AI Outfit Visualizations</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">Digital Closet</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">PDF Exports</span>
              </div>
            </div>
            {currentTier === 'free' ? (
              <div className="text-center py-3 border border-[#262626] text-[#737373] text-sm">
                Current Plan
              </div>
            ) : (
              <div className="text-center py-3 border border-[#262626] text-[#737373] text-sm">
                Included
              </div>
            )}
          </div>

          {/* Individual Tier */}
          <div className="bg-[#141414] border border-[#404040] p-8 flex flex-col relative" data-testid="tier-individual">
            {!user ? (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#e5e5e5] text-[#0a0a0a] text-xs px-3 py-1 font-medium">
                7-Day Free Trial
              </div>
            ) : billing === 'annual' && individualSavings ? (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#e5e5e5] text-[#0a0a0a] text-xs px-3 py-1 font-medium">
                {individualSavings}
              </div>
            ) : null}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Crown size={20} className="text-[#e5e5e5]" strokeWidth={1} />
                <span className="text-[#e5e5e5] text-sm uppercase tracking-widest">Individual</span>
              </div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="font-outfit text-4xl font-light text-[#f5f5f5]">${individualPrice}</span>
                <span className="text-[#737373] text-sm">{individualPeriod}</span>
              </div>
              <p className="text-[#737373] text-sm">For the ambitious professional</p>
            </div>
            <div className="space-y-3 mb-8 flex-1">
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#e5e5e5] shrink-0" />
                <span className="text-[#e5e5e5] text-sm">Quick Outfit Widget</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#e5e5e5] shrink-0" />
                <span className="text-[#e5e5e5] text-sm">Wardrobe Guide Generator</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#e5e5e5] shrink-0" />
                <span className="text-[#e5e5e5] text-sm">AI Outfit Visualizations</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#e5e5e5] shrink-0" />
                <span className="text-[#e5e5e5] text-sm">Digital Closet</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#e5e5e5] shrink-0" />
                <span className="text-[#e5e5e5] text-sm">PDF Exports</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">White-Label Branding</span>
              </div>
              <div className="flex items-center gap-3">
                <X size={16} className="text-[#333] shrink-0" />
                <span className="text-[#525252] text-sm">Client Management</span>
              </div>
            </div>
            {isTrial && currentTier === 'individual' ? (
              <div className="space-y-2">
                <div className="text-center py-2 border border-[#404040] text-[#a3a3a3] text-xs">
                  Trial &middot; {trialDays} day{trialDays !== 1 ? 's' : ''} remaining
                </div>
                <button
                  onClick={() => handleSubscribe(individualPkg)}
                  disabled={loadingPkg === individualPkg}
                  className="w-full bg-[#e5e5e5] text-[#0a0a0a] py-3 text-sm font-medium hover:bg-white transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                  data-testid="subscribe-individual"
                >
                  {loadingPkg === individualPkg ? (
                    <><Loader2 size={16} className="animate-spin" /> Processing...</>
                  ) : (
                    'Subscribe Now'
                  )}
                </button>
              </div>
            ) : currentTier === 'individual' && !isTrial ? (
              <div className="text-center py-3 border border-[#404040] text-[#a3a3a3] text-sm">
                Current Plan
              </div>
            ) : !user ? (
              <Link
                to="/register"
                className="w-full bg-[#e5e5e5] text-[#0a0a0a] py-3 text-sm font-medium hover:bg-white transition-colors flex items-center justify-center gap-2"
                data-testid="subscribe-individual"
              >
                Start Free Trial
              </Link>
            ) : (
              <button
                onClick={() => handleSubscribe(individualPkg)}
                disabled={loadingPkg === individualPkg || currentTier === 'corporate'}
                className="w-full bg-[#e5e5e5] text-[#0a0a0a] py-3 text-sm font-medium hover:bg-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                data-testid="subscribe-individual"
              >
                {loadingPkg === individualPkg ? (
                  <><Loader2 size={16} className="animate-spin" /> Processing...</>
                ) : currentTier === 'corporate' ? (
                  'Included in Corporate'
                ) : (
                  'Subscribe'
                )}
              </button>
            )}
          </div>

          {/* Corporate Tier */}
          <div className="bg-[#141414] border border-[#262626] p-8 flex flex-col relative" data-testid="tier-corporate">
            {billing === 'annual' && corporateSavings && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#e5e5e5] text-[#0a0a0a] text-xs px-3 py-1 font-medium">
                {corporateSavings}
              </div>
            )}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Building2 size={20} className="text-[#a3a3a3]" strokeWidth={1} />
                <span className="text-[#a3a3a3] text-sm uppercase tracking-widest">Corporate</span>
              </div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="font-outfit text-4xl font-light text-[#f5f5f5]">${corporatePrice}</span>
                <span className="text-[#737373] text-sm">{corporatePeriod}</span>
              </div>
              <p className="text-[#737373] text-sm">Enterprise-grade wardrobe intelligence</p>
            </div>
            <div className="space-y-3 mb-8 flex-1">
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#a3a3a3] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">Everything in Individual</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#a3a3a3] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">Unlimited Digital Closet</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#a3a3a3] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">White-Label Branding</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#a3a3a3] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">Client Management (CRM)</span>
              </div>
              <div className="flex items-center gap-3">
                <Check size={16} className="text-[#a3a3a3] shrink-0" />
                <span className="text-[#a3a3a3] text-sm">Priority Support</span>
              </div>
            </div>
            {currentTier === 'corporate' ? (
              <div className="text-center py-3 border border-[#262626] text-[#a3a3a3] text-sm">
                Current Plan
              </div>
            ) : (
              <button
                onClick={() => handleSubscribe(corporatePkg)}
                disabled={loadingPkg === corporatePkg}
                className="w-full border border-[#404040] text-[#e5e5e5] py-3 text-sm font-medium hover:bg-[#1a1a1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                data-testid="subscribe-corporate"
              >
                {loadingPkg === corporatePkg ? (
                  <><Loader2 size={16} className="animate-spin" /> Processing...</>
                ) : (
                  'Subscribe'
                )}
              </button>
            )}
          </div>
        </div>

        {/* Feature Comparison Table */}
        <div className="mb-16" data-testid="feature-comparison">
          <h2 className="font-outfit text-2xl font-light text-[#f5f5f5] text-center mb-10">
            Feature Comparison
          </h2>
          <div className="bg-[#141414] border border-[#262626] p-6 sm:p-8 overflow-x-auto">
            {/* Table Header */}
            <div className="grid grid-cols-4 gap-4 pb-4 border-b border-[#262626] mb-2 min-w-[500px]">
              <div className="text-[#737373] text-xs uppercase tracking-widest">Feature</div>
              <div className="text-center text-[#737373] text-xs uppercase tracking-widest">Free</div>
              <div className="text-center text-[#e5e5e5] text-xs uppercase tracking-widest">Individual</div>
              <div className="text-center text-[#a3a3a3] text-xs uppercase tracking-widest">Corporate</div>
            </div>
            <div className="min-w-[500px]">
              {TIER_FEATURES.map((feature) => (
                <FeatureRow key={feature.key} feature={feature} />
              ))}
            </div>
          </div>
        </div>

        {/* FAQ/CTA */}
        <div className="text-center" data-testid="pricing-cta">
          <p className="text-[#737373] text-sm mb-4">
            {!user ? 'Every new account includes a 7-day free trial of Individual features.' : 'Questions about which plan is right for you?'}
          </p>
          <Link 
            to={user ? '/dashboard' : '/register'}
            className="inline-block border border-[#262626] text-[#a3a3a3] hover:text-[#f5f5f5] hover:border-[#404040] px-8 py-3 text-sm transition-all"
          >
            {user ? 'Back to Dashboard' : 'Start Your Free Trial'}
          </Link>
        </div>
      </main>
    </div>
  );
};

export default PricingPage;
