import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { 
  Plus, FileText, Shirt, LogOut, User, ArrowRight, 
  Calendar, Trash2, ChevronRight, Briefcase, Clock,
  Zap, Sun, Cloud, CloudRain, Snowflake, Loader2, X, Thermometer,
  Settings, Archive, Crown, Lock, Shield
} from 'lucide-react';


const QUICK_OCCASIONS = [
  { id: 'workday', label: 'Regular Workday', icon: Briefcase },
  { id: 'client', label: 'Client Meeting', icon: User },
  { id: 'travel', label: 'Travel Day', icon: ArrowRight },
  { id: 'dinner', label: 'Business Dinner', icon: Calendar },
];

const QUICK_WEATHER_CELSIUS = [
  { id: 'warm', label: 'Warm', temp: '20-30°C', icon: Sun, value: 'Warm (20-30°C)' },
  { id: 'mild', label: 'Mild', temp: '15-20°C', icon: Cloud, value: 'Mild (15-20°C)' },
  { id: 'cool', label: 'Cool', temp: '10-15°C', icon: CloudRain, value: 'Cool (10-15°C)' },
  { id: 'cold', label: 'Cold', temp: '0-10°C', icon: Snowflake, value: 'Cold (0-10°C)' },
];

const QUICK_WEATHER_FAHRENHEIT = [
  { id: 'warm', label: 'Warm', temp: '68-86°F', icon: Sun, value: 'Warm (20-30°C)' },
  { id: 'mild', label: 'Mild', temp: '59-68°F', icon: Cloud, value: 'Mild (15-20°C)' },
  { id: 'cool', label: 'Cool', temp: '50-59°F', icon: CloudRain, value: 'Cool (10-15°C)' },
  { id: 'cold', label: 'Cold', temp: '32-50°F', icon: Snowflake, value: 'Cold (0-10°C)' },
];

// Get stored preference or default to Celsius
const getStoredTempUnit = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('tempUnit') || 'C';
  }
  return 'C';
};

const QuickOutfitWidget = ({ onOutfitGenerated }) => {
  const [step, setStep] = useState(0); // 0: closed, 1: occasion, 2: weather, 3: loading, 4: result
  const [occasion, setOccasion] = useState(null);
  const [weather, setWeather] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tempUnit, setTempUnit] = useState(getStoredTempUnit);

  const toggleTempUnit = () => {
    const newUnit = tempUnit === 'C' ? 'F' : 'C';
    setTempUnit(newUnit);
    localStorage.setItem('tempUnit', newUnit);
  };

  const weatherOptions = tempUnit === 'C' ? QUICK_WEATHER_CELSIUS : QUICK_WEATHER_FAHRENHEIT;

  const reset = () => {
    setStep(0);
    setOccasion(null);
    setWeather(null);
    setResult(null);
  };

  const generateOutfit = async (selectedWeather) => {
    setStep(3);
    setLoading(true);
    
    try {
      const response = await api.post(`/api/outfit/generate`, {
        occasion: occasion.label,
        weather: selectedWeather.value,
        dress_code_level: 'Business Professional',
        formality: 7,
        color_preference: ''
      }, { withCredentials: true });
      
      setResult(response.data);
      setStep(4);
      if (onOutfitGenerated) onOutfitGenerated();
    } catch (err) {
      console.error('Failed to generate', err);
      reset();
    } finally {
      setLoading(false);
    }
  };

  const handleOccasionSelect = (occ) => {
    setOccasion(occ);
    setStep(2);
  };

  const handleWeatherSelect = (w) => {
    setWeather(w);
    generateOutfit(w);
  };

  // Closed state - show CTA
  if (step === 0) {
    return (
      <div 
        className="luxury-card bg-gradient-to-br from-[#1a1a1a] to-[#141414] border-[#333] hover:border-[#404040] transition-all duration-300 cursor-pointer group"
        onClick={() => setStep(1)}
        data-testid="quick-outfit-widget"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-sm bg-[#262626] flex items-center justify-center group-hover:bg-[#333] transition-colors">
              <Zap className="text-[#e5e5e5]" size={24} strokeWidth={1} />
            </div>
            <div>
              <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-1">Quick Outfit</h3>
              <p className="text-[#737373] text-sm">Get dressed in 10 seconds</p>
            </div>
          </div>
          <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
        </div>
      </div>
    );
  }

  // Step 1: Select Occasion
  if (step === 1) {
    return (
      <div className="luxury-card bg-gradient-to-br from-[#1a1a1a] to-[#141414] border-[#333]" data-testid="quick-outfit-occasion">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Zap className="text-[#e5e5e5]" size={20} />
            <span className="font-outfit text-[#f5f5f5]">What's your day?</span>
          </div>
          <button onClick={reset} className="text-[#737373] hover:text-[#f5f5f5] transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {QUICK_OCCASIONS.map((occ) => (
            <button
              key={occ.id}
              onClick={() => handleOccasionSelect(occ)}
              className="p-4 bg-[#0a0a0a] border border-[#262626] hover:border-[#404040] hover:bg-[#1a1a1a] transition-all duration-300 text-left group"
              data-testid={`quick-occasion-${occ.id}`}
            >
              <occ.icon className="text-[#737373] group-hover:text-[#a3a3a3] mb-2" size={18} strokeWidth={1} />
              <span className="text-[#a3a3a3] group-hover:text-[#f5f5f5] text-sm">{occ.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Step 2: Select Weather
  if (step === 2) {
    return (
      <div className="luxury-card bg-gradient-to-br from-[#1a1a1a] to-[#141414] border-[#333]" data-testid="quick-outfit-weather">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Zap className="text-[#e5e5e5]" size={20} />
            <span className="font-outfit text-[#f5f5f5]">Weather today?</span>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={toggleTempUnit}
              className="flex items-center gap-1 px-2 py-1 bg-[#0a0a0a] border border-[#262626] hover:border-[#404040] transition-colors text-xs"
              data-testid="quick-temp-toggle"
            >
              <Thermometer size={12} className="text-[#737373]" />
              <span className="text-[#a3a3a3]">°{tempUnit}</span>
            </button>
            <button onClick={reset} className="text-[#737373] hover:text-[#f5f5f5] transition-colors">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {weatherOptions.map((w) => (
            <button
              key={w.id}
              onClick={() => handleWeatherSelect(w)}
              className="p-4 bg-[#0a0a0a] border border-[#262626] hover:border-[#404040] hover:bg-[#1a1a1a] transition-all duration-300 text-center group"
              data-testid={`quick-weather-${w.id}`}
            >
              <w.icon className="text-[#737373] group-hover:text-[#a3a3a3] mx-auto mb-2" size={20} strokeWidth={1} />
              <span className="text-[#a3a3a3] group-hover:text-[#f5f5f5] text-xs block">{w.label}</span>
              <span className="text-[#737373] text-[10px] block mt-1">{w.temp}</span>
            </button>
          ))}
        </div>
        <p className="text-[#737373] text-xs mt-4 text-center">{occasion?.label}</p>
      </div>
    );
  }

  // Step 3: Loading
  if (step === 3) {
    return (
      <div className="luxury-card bg-gradient-to-br from-[#1a1a1a] to-[#141414] border-[#333]" data-testid="quick-outfit-loading">
        <div className="flex flex-col items-center justify-center py-8">
          <Loader2 className="animate-spin text-[#a3a3a3] mb-4" size={32} />
          <p className="text-[#a3a3a3] text-sm">Curating your outfit...</p>
          <p className="text-[#737373] text-xs mt-1">{occasion?.label} · {weather?.label}</p>
        </div>
      </div>
    );
  }

  // Step 4: Result
  if (step === 4 && result) {
    const outfit = result.outfit_content?.outfit;
    return (
      <div className="luxury-card bg-gradient-to-br from-[#1a1a1a] to-[#141414] border-[#333]" data-testid="quick-outfit-result">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Zap className="text-[#e5e5e5]" size={20} />
            <span className="font-outfit text-[#f5f5f5]">Today's Look</span>
          </div>
          <button onClick={reset} className="text-[#737373] hover:text-[#f5f5f5] transition-colors text-xs">
            New outfit
          </button>
        </div>

        {/* Outfit Image */}
        {result.outfit_image && (
          <div className="mb-4 rounded-sm overflow-hidden border border-[#262626]">
            <img 
              src={`data:image/png;base64,${result.outfit_image}`}
              alt="Generated outfit"
              className="w-full h-auto"
              data-testid="quick-outfit-image"
            />
          </div>
        )}
        
        <div className="space-y-3 mb-4">
          {outfit && ['shirt', 'trousers', 'jacket', 'shoes'].map((key) => {
            const item = outfit[key];
            if (!item || item.item === 'null' || item.item === null) return null;
            return (
              <div key={key} className="flex items-center gap-3">
                <span className="text-[#737373] text-xs uppercase w-16">{key}</span>
                <span className="text-[#f5f5f5] text-sm flex-1">{item.item}</span>
                {item.color && <span className="text-[#737373] text-xs">{item.color}</span>}
              </div>
            );
          })}
        </div>

        {result.outfit_content?.why_it_works && (
          <p className="text-[#737373] text-xs italic border-t border-[#262626] pt-3">
            {result.outfit_content.why_it_works}
          </p>
        )}

        <Link 
          to={`/outfit/${result.id}`}
          className="mt-4 block text-center text-[#a3a3a3] hover:text-[#f5f5f5] text-xs transition-colors"
        >
          View full details →
        </Link>
      </div>
    );
  }

  return null;
};

const DashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [guides, setGuides] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState('free');
  const [isTrial, setIsTrial] = useState(false);
  const [trialDays, setTrialDays] = useState(0);

  const fetchData = useCallback(async () => {
    try {
      const [guidesRes, outfitsRes, subRes] = await Promise.all([
        api.get(`/api/wardrobe/guides`),
        api.get(`/api/outfit/history`),
        api.get(`/api/subscriptions/current`).catch(() => ({ data: { tier: 'free' } }))
      ]);
      setGuides(guidesRes.data);
      setOutfits(outfitsRes.data);
      setSubscriptionTier(subRes.data.tier || 'free');
      setIsTrial(subRes.data.is_trial || false);
      setTrialDays(subRes.data.trial_days_remaining || 0);
    } catch {
      // Failed to fetch data
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const deleteGuide = async (id) => {
    if (!window.confirm('Delete this wardrobe guide?')) return;
    try {
      await api.delete(`/api/wardrobe/guides/${id}`, { withCredentials: true });
      setGuides(guides.filter(g => g.id !== id));
    } catch (err) {
      console.error('Failed to delete guide:', err);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50" data-testid="dashboard-header">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img 
              src="/ewi-logo.png" 
              alt="EWI" 
              className="h-9 w-9 object-contain opacity-90"
            />
          </Link>
          <div className="flex items-center gap-4">
            <Link 
              to="/ewi-code" 
              className="text-[#C5A880] hover:text-[#e5e5e5] transition-colors flex items-center gap-1 text-sm"
              data-testid="nav-ewi-code"
            >
              <Shield size={16} />
              <span className="hidden sm:inline">EWI Code</span>
            </Link>
            <Link 
              to="/pricing" 
              className="text-[#737373] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              data-testid="nav-pricing"
            >
              <Crown size={16} />
              <span className="hidden sm:inline">Plans</span>
            </Link>
            <Link 
              to="/closet" 
              className="text-[#737373] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              data-testid="nav-closet"
            >
              <Archive size={16} />
              <span className="hidden sm:inline">Closet</span>
            </Link>
            <Link 
              to="/profile" 
              className="text-[#737373] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              data-testid="nav-profile"
            >
              <Settings size={16} />
              <span className="hidden sm:inline">Settings</span>
            </Link>
            <div className="flex items-center gap-2 text-[#a3a3a3] border-l border-[#262626] pl-4">
              <User size={16} />
              <span className="text-sm hidden sm:inline">{user?.name}</span>
            </div>
            <button 
              onClick={handleLogout}
              className="text-[#737373] hover:text-[#f5f5f5] transition-colors"
              data-testid="logout-btn"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Welcome */}
        <div className="mb-8 animate-fade-in" data-testid="welcome-section">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="font-outfit text-3xl font-light text-[#f5f5f5]">
              Welcome back, {user?.name?.split(' ')[0]}
            </h2>
            {subscriptionTier !== 'free' && (
              <span 
                className="text-[10px] uppercase tracking-widest px-2 py-1 border border-[#404040] text-[#a3a3a3]"
                data-testid="tier-badge"
              >
                {isTrial ? 'Trial' : subscriptionTier}
              </span>
            )}
          </div>
          <p className="text-[#737373]">
            {subscriptionTier === 'free' 
              ? <span>Your executive wardrobe dashboard &middot; <Link to="/pricing" className="text-[#a3a3a3] hover:text-[#f5f5f5] underline underline-offset-4 decoration-[#333] hover:decoration-[#737373] transition-colors">Upgrade for full access</Link></span>
              : 'Your executive wardrobe intelligence dashboard'
            }
          </p>
        </div>

        {/* Trial Banner */}
        {isTrial && (
          <div 
            className="mb-8 bg-[#141414] border border-[#262626] p-5 flex items-center justify-between animate-fade-in"
            data-testid="trial-banner"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-[#262626] flex items-center justify-center shrink-0">
                <Crown size={20} className="text-[#e5e5e5]" strokeWidth={1} />
              </div>
              <div>
                <p className="text-[#f5f5f5] text-sm font-medium">
                  {trialDays} day{trialDays !== 1 ? 's' : ''} left on your free trial
                </p>
                <p className="text-[#737373] text-xs">
                  You have full Individual access. Subscribe to keep your features.
                </p>
              </div>
            </div>
            <Link 
              to="/pricing"
              className="bg-[#e5e5e5] text-[#0a0a0a] px-5 py-2 text-sm hover:bg-white transition-colors shrink-0"
              data-testid="trial-upgrade-btn"
            >
              Upgrade Now
            </Link>
          </div>
        )}

        {/* Quick Outfit Widget */}
        <div className="mb-8 animate-fade-in-delay-1">
          <QuickOutfitWidget onOutfitGenerated={fetchData} />
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-6 mb-12 animate-fade-in-delay-2">
          {subscriptionTier === 'free' ? (
            <Link 
              to="/pricing"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group relative"
              data-testid="quick-action-wardrobe"
            >
              <div className="flex items-start justify-between">
                <div>
                  <FileText className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Wardrobe System
                  </h3>
                  <p className="text-[#737373] text-sm">
                    Generate a 30-piece executive wardrobe guide
                  </p>
                </div>
                <Lock className="text-[#525252]" size={18} />
              </div>
              <div className="mt-3 text-[10px] uppercase tracking-widest text-[#525252]">Premium Feature</div>
            </Link>
          ) : (
            <Link 
              to="/wardrobe-generator"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group"
              data-testid="quick-action-wardrobe"
            >
              <div className="flex items-start justify-between">
                <div>
                  <FileText className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Wardrobe System
                  </h3>
                  <p className="text-[#737373] text-sm">
                    Generate a 30-piece executive wardrobe guide
                  </p>
                </div>
                <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
              </div>
            </Link>
          )}

          {subscriptionTier === 'free' ? (
            <Link 
              to="/pricing"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group relative"
              data-testid="quick-action-outfit"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Shirt className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Outfit Engine
                  </h3>
                  <p className="text-[#737373] text-sm">
                    AI-powered outfit recommendations
                  </p>
                </div>
                <Lock className="text-[#525252]" size={18} />
              </div>
              <div className="mt-3 text-[10px] uppercase tracking-widest text-[#525252]">Premium Feature</div>
            </Link>
          ) : (
            <Link 
              to="/outfit-generator"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group"
              data-testid="quick-action-outfit"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Shirt className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Outfit Engine
                  </h3>
                  <p className="text-[#737373] text-sm">
                    AI-powered outfit recommendations
                  </p>
                </div>
                <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
              </div>
            </Link>
          )}

          {subscriptionTier === 'free' ? (
            <Link 
              to="/pricing"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group relative"
              data-testid="quick-action-closet"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Archive className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Digital Closet
                  </h3>
                  <p className="text-[#737373] text-sm">
                    Manage your wardrobe items
                  </p>
                </div>
                <Lock className="text-[#525252]" size={18} />
              </div>
              <div className="mt-3 text-[10px] uppercase tracking-widest text-[#525252]">Premium Feature</div>
            </Link>
          ) : (
            <Link 
              to="/closet"
              className="luxury-card hover:border-[#404040] transition-all duration-300 group"
              data-testid="quick-action-closet"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Archive className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">
                    Digital Closet
                  </h3>
                  <p className="text-[#737373] text-sm">
                    Manage your wardrobe items
                  </p>
                </div>
                <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
              </div>
            </Link>
          )}
        </div>

        {/* The EWI Code™ — Enterprise Product */}
        <Link
          to="/ewi-code"
          className="block mb-12 animate-fade-in-delay-2 group"
          data-testid="ewi-code-dashboard-card"
        >
          <div className="border border-[#262626] hover:border-[#C5A880]/30 transition-all duration-500 p-6 md:p-8 flex items-center justify-between" style={{ background: 'linear-gradient(135deg, #121212 0%, #0a0a0a 100%)' }}>
            <div className="flex items-center gap-6">
              <div className="w-12 h-12 border border-[#C5A880]/30 flex items-center justify-center flex-shrink-0">
                <Shield size={22} className="text-[#C5A880]" strokeWidth={1.5} />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-lg font-light text-[#f5f5f5]" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                    The EWI Code&#8482;
                  </h3>
                  <span className="text-[9px] uppercase tracking-[0.2em] px-2 py-0.5 border border-[#C5A880]/30 text-[#C5A880]">Enterprise</span>
                </div>
                <p className="text-[#737373] text-sm">Corporate-issued appearance doctrine for organizations</p>
              </div>
            </div>
            <ArrowRight className="text-[#525252] group-hover:text-[#C5A880] group-hover:translate-x-1 transition-all" size={20} />
          </div>
        </Link>

        {/* Content Grid */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Wardrobe Guides */}
          <div data-testid="guides-section">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">Wardrobe Guides</h3>
              <Link 
                to="/wardrobe-generator" 
                className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              >
                <Plus size={16} /> New Guide
              </Link>
            </div>
            
            {loading ? (
              <div className="luxury-card">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-[#262626] rounded w-3/4"></div>
                  <div className="h-4 bg-[#262626] rounded w-1/2"></div>
                </div>
              </div>
            ) : guides.length === 0 ? (
              <div className="luxury-card text-center py-12">
                <FileText className="text-[#737373] mx-auto mb-4" size={32} strokeWidth={1} />
                <p className="text-[#737373]">No wardrobe guides yet</p>
                <Link to="/wardrobe-generator" className="text-[#e5e5e5] hover:text-white text-sm mt-2 inline-block">
                  Create your first guide
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {guides.slice(0, 5).map((guide) => (
                  <div 
                    key={guide.id} 
                    className="luxury-card hover:border-[#404040] transition-all duration-300"
                    data-testid={`guide-card-${guide.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Briefcase size={14} className="text-[#737373]" />
                          <span className="text-[#a3a3a3] text-sm capitalize">
                            {guide.input_data.industry} · {guide.input_data.seniority_level}
                          </span>
                        </div>
                        <p className="text-[#f5f5f5] text-sm mb-1">
                          {guide.input_data.dress_culture} · {guide.input_data.geography}
                        </p>
                        <div className="flex items-center gap-1 text-[#737373] text-xs">
                          <Calendar size={12} />
                          {formatDate(guide.created_at)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link 
                          to={`/guide/${guide.id}`}
                          className="p-2 text-[#737373] hover:text-[#f5f5f5] transition-colors"
                          data-testid={`view-guide-${guide.id}`}
                        >
                          <ChevronRight size={18} />
                        </Link>
                        <button 
                          onClick={() => deleteGuide(guide.id)}
                          className="p-2 text-[#737373] hover:text-red-400 transition-colors"
                          data-testid={`delete-guide-${guide.id}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Outfits */}
          <div data-testid="outfits-section">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">Recent Outfits</h3>
              <Link 
                to="/outfit-generator" 
                className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              >
                <Plus size={16} /> New Outfit
              </Link>
            </div>
            
            {loading ? (
              <div className="luxury-card">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-[#262626] rounded w-3/4"></div>
                  <div className="h-4 bg-[#262626] rounded w-1/2"></div>
                </div>
              </div>
            ) : outfits.length === 0 ? (
              <div className="luxury-card text-center py-12">
                <Shirt className="text-[#737373] mx-auto mb-4" size={32} strokeWidth={1} />
                <p className="text-[#737373]">No outfits generated yet</p>
                <Link to="/outfit-generator" className="text-[#e5e5e5] hover:text-white text-sm mt-2 inline-block">
                  Generate your first outfit
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {outfits.slice(0, 5).map((outfit) => (
                  <div 
                    key={outfit.id} 
                    className="luxury-card hover:border-[#404040] transition-all duration-300"
                    data-testid={`outfit-card-${outfit.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <Shirt size={14} className="text-[#737373]" />
                          <span className="text-[#a3a3a3] text-sm capitalize">
                            {outfit.input_data.occasion}
                          </span>
                        </div>
                        <p className="text-[#f5f5f5] text-sm mb-1">
                          {outfit.input_data.dress_code_level} · Formality {outfit.input_data.formality}/10
                        </p>
                        <div className="flex items-center gap-1 text-[#737373] text-xs">
                          <Clock size={12} />
                          {formatDate(outfit.created_at)}
                        </div>
                      </div>
                      <Link 
                        to={`/outfit/${outfit.id}`}
                        className="p-2 text-[#737373] hover:text-[#f5f5f5] transition-colors"
                        data-testid={`view-outfit-${outfit.id}`}
                      >
                        <ChevronRight size={18} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardPage;
