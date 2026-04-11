import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { ArrowLeft, User, Thermometer, Save, Loader2, Check, Crown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Slider } from '../components/ui/slider';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const DRESS_CODE_OPTIONS = ['Formal', 'Business Professional', 'Business Casual', 'Smart Casual'];

const SaveButtonContent = ({ saving, saved }) => {
  if (saving) {
    return (
      <>
        <Loader2 className="animate-spin" size={18} />
        Saving...
      </>
    );
  }
  if (saved) {
    return (
      <>
        <Check size={18} />
        Saved
      </>
    );
  }
  return (
    <>
      <Save size={18} />
      Save Changes
    </>
  );
};

const getSubscriptionLabel = (profile) => {
  if (profile?.subscription?.status === 'trial' && profile?.subscription_tier !== 'free') {
    return 'Free trial';
  }
  if (profile?.subscription_tier === 'free') {
    return 'Free plan';
  }
  const tier = profile?.subscription_tier || '';
  return `${tier.charAt(0).toUpperCase()}${tier.slice(1)} plan`;
};

const ProfilePage = () => {
  const { checkAuth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    temp_unit: 'C',
    default_formality: 7,
    default_dress_code: 'Business Professional'
  });

  const fetchProfile = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/user/profile`, {
        withCredentials: true
      });
      setProfile(response.data);
      setFormData({
        name: response.data.name,
        temp_unit: response.data.preferences?.temp_unit || 'C',
        default_formality: response.data.preferences?.default_formality || 7,
        default_dress_code: response.data.preferences?.default_dress_code || 'Business Professional'
      });
      localStorage.setItem('tempUnit', response.data.preferences?.temp_unit || 'C');
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await axios.put(`${API_URL}/api/user/profile`, formData, {
        withCredentials: true
      });
      localStorage.setItem('tempUnit', formData.temp_unit);
      setSaved(true);
      checkAuth();
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save profile:', err);
    } finally {
      setSaving(false);
    }
  };

  const formalityValue = useMemo(() => [formData.default_formality], [formData.default_formality]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="animate-spin text-[#a3a3a3]" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors">
            <ArrowLeft size={18} />
            <span className="text-sm">Back to Dashboard</span>
          </Link>
          <h1 className="font-outfit text-lg font-light text-[#f5f5f5]">
            <img src="/ewi-logo.png" alt="EWI" className="h-8 w-8 object-contain opacity-90 inline" />
          </h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12" data-testid="profile-page">
        <div className="mb-10 animate-fade-in">
          <h2 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-2">
            Profile Settings
          </h2>
          <p className="text-[#737373]">
            Manage your account and preferences
          </p>
        </div>

        <div className="space-y-8">
          <div className="luxury-card animate-fade-in-delay-1">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-sm bg-[#262626] flex items-center justify-center">
                <Crown className="text-[#a3a3a3]" size={24} strokeWidth={1} />
              </div>
              <div>
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5]">Subscription</h3>
                <p className="text-[#737373] text-sm">
                  {getSubscriptionLabel(profile)}
                </p>
              </div>
            </div>
            {profile?.subscription?.status === 'active' || profile?.subscription?.status === 'trial' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2 border-b border-[#1f1f1f]">
                  <span className="text-[#737373] text-sm">Plan</span>
                  <span className="text-[#f5f5f5] text-sm capitalize">
                    {profile.subscription.tier} {profile.subscription.status === 'trial' ? '(Trial)' : `(${profile.subscription.billing})`}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#1f1f1f]">
                  <span className="text-[#737373] text-sm">Status</span>
                  <span className="text-[#e5e5e5] text-sm">{profile.subscription.status === 'trial' ? 'Free Trial' : 'Active'}</span>
                </div>
                {profile.subscription.expires_at && (
                  <div className="flex items-center justify-between py-2">
                    <span className="text-[#737373] text-sm">{profile.subscription.status === 'trial' ? 'Trial Ends' : 'Renews'}</span>
                    <span className="text-[#a3a3a3] text-sm">{new Date(profile.subscription.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                )}
                {profile.subscription.status === 'trial' && (
                  <Link to="/pricing" className="mt-2 inline-block bg-[#e5e5e5] text-[#0a0a0a] px-6 py-2 text-sm hover:bg-white transition-colors" data-testid="trial-upgrade-link">
                    Subscribe to Keep Access
                  </Link>
                )}
              </div>
            ) : (
              <div>
                <p className="text-[#737373] text-sm mb-4">Upgrade to unlock all premium features.</p>
                <Link to="/pricing" className="inline-block border border-[#262626] text-[#a3a3a3] hover:text-[#f5f5f5] hover:border-[#404040] px-6 py-2 text-sm transition-all" data-testid="upgrade-link">
                  View Plans
                </Link>
              </div>
            )}
          </div>

          <div className="luxury-card animate-fade-in-delay-1">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-sm bg-[#262626] flex items-center justify-center">
                <User className="text-[#a3a3a3]" size={24} strokeWidth={1} />
              </div>
              <div>
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5]">Account</h3>
                <p className="text-[#737373] text-sm">{profile?.email}</p>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Display Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="luxury-input w-full"
                  data-testid="profile-name"
                />
              </div>
            </div>
          </div>

          <div className="luxury-card animate-fade-in-delay-2">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-sm bg-[#262626] flex items-center justify-center">
                <Thermometer className="text-[#a3a3a3]" size={24} strokeWidth={1} />
              </div>
              <div>
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5]">Preferences</h3>
                <p className="text-[#737373] text-sm">Customize your experience</p>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Temperature Unit</label>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, temp_unit: 'C' }))}
                    className={`flex-1 p-4 border transition-all duration-300 ${
                      formData.temp_unit === 'C'
                        ? 'bg-[#e5e5e5] text-[#0a0a0a] border-[#e5e5e5]'
                        : 'bg-transparent text-[#a3a3a3] border-[#262626] hover:border-[#404040]'
                    }`}
                    data-testid="temp-celsius"
                  >
                    <span className="text-2xl font-light">°C</span>
                    <span className="block text-sm mt-1 opacity-70">Celsius</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, temp_unit: 'F' }))}
                    className={`flex-1 p-4 border transition-all duration-300 ${
                      formData.temp_unit === 'F'
                        ? 'bg-[#e5e5e5] text-[#0a0a0a] border-[#e5e5e5]'
                        : 'bg-transparent text-[#a3a3a3] border-[#262626] hover:border-[#404040]'
                    }`}
                    data-testid="temp-fahrenheit"
                  >
                    <span className="text-2xl font-light">°F</span>
                    <span className="block text-sm mt-1 opacity-70">Fahrenheit</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-4">
                  Default Formality: <span className="text-[#f5f5f5]">{formData.default_formality}/10</span>
                </label>
                <Slider
                  value={formalityValue}
                  onValueChange={([v]) => setFormData(prev => ({ ...prev, default_formality: v }))}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                  data-testid="default-formality"
                />
                <div className="flex justify-between text-[#737373] text-xs mt-2">
                  <span>Relaxed</span>
                  <span>Formal</span>
                </div>
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Default Dress Code</label>
                <Select 
                  value={formData.default_dress_code} 
                  onValueChange={(v) => setFormData(prev => ({ ...prev, default_dress_code: v }))}
                >
                  <SelectTrigger className="luxury-input w-full" data-testid="default-dress-code">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {DRESS_CODE_OPTIONS.map(code => (
                      <SelectItem key={code} value={code} className="text-[#f5f5f5] focus:bg-[#262626]">
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="luxury-button-primary flex items-center gap-2 disabled:opacity-50"
              data-testid="save-profile"
            >
              <SaveButtonContent saving={saving} saved={saved} />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;
