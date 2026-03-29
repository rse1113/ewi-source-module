import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Slider } from '../components/ui/slider';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const INDUSTRIES = ['Law', 'Finance', 'Consulting', 'Tech', 'Corporate Leadership', 'Private Equity', 'Investment Banking', 'Healthcare Executive'];
const SENIORITY_LEVELS = ['Associate', 'Senior Associate', 'VP', 'Director', 'Partner', 'Managing Director', 'C-Suite'];
const DRESS_CULTURES = ['Formal', 'Business Professional', 'Business Casual', 'Smart Casual', 'Hybrid'];
const BODY_TYPES = ['Slim', 'Athletic', 'Average', 'Broad', 'Tall', 'Short'];
const SKIN_TONES = ['Fair', 'Light', 'Medium', 'Olive', 'Tan', 'Dark', 'Deep'];
const ACTIVITIES = ['Client-facing', 'Internal meetings', 'Travel-heavy', 'Public speaking', 'Court appearances', 'Board presentations', 'Networking events'];
const PREFERENCES = ['Minimalist', 'Classic', 'Conservative', 'Bold', 'Modern', 'Traditional'];

const WardrobeGeneratorPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [formData, setFormData] = useState({
    industry: '',
    seniority_level: '',
    geography: '',
    dress_culture: '',
    body_type: '',
    skin_tone: '',
    daily_activities: [],
    personal_preferences: ''
  });

  const handleActivityToggle = (activity) => {
    setFormData(prev => ({
      ...prev,
      daily_activities: prev.daily_activities.includes(activity)
        ? prev.daily_activities.filter(a => a !== activity)
        : [...prev.daily_activities, activity]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.industry || !formData.seniority_level || !formData.geography || !formData.dress_culture) {
      setError('Please fill in all required fields');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await axios.post(`${API_URL}/api/wardrobe/generate`, formData, {
        withCredentials: true
      });
      navigate(`/guide/${response.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate wardrobe guide');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors">
            <ArrowLeft size={18} />
            <span className="text-sm">Back to Dashboard</span>
          </Link>
          <h1 className="font-outfit text-lg font-light text-[#f5f5f5]">
            <img src="/ewi-logo.png" alt="EWI" className="h-8 w-8 object-contain opacity-90 inline" />
          </h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12" data-testid="wardrobe-generator">
        <div className="mb-10 animate-fade-in">
          <h2 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-2">
            Wardrobe System Generator
          </h2>
          <p className="text-[#737373]">
            Create your personalized executive wardrobe guide
          </p>
        </div>

        {error && (
          <div className="bg-red-900/20 border border-red-900/50 text-red-400 px-4 py-3 mb-8 text-sm" data-testid="form-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Professional Context */}
          <div className="luxury-card animate-fade-in-delay-1">
            <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-6">Professional Context</h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Industry *</label>
                <Select value={formData.industry} onValueChange={(v) => setFormData(prev => ({ ...prev, industry: v }))}>
                  <SelectTrigger className="luxury-input w-full" data-testid="industry-select">
                    <SelectValue placeholder="Select industry" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {INDUSTRIES.map(i => (
                      <SelectItem key={i} value={i} className="text-[#f5f5f5] focus:bg-[#262626]">{i}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Seniority Level *</label>
                <Select value={formData.seniority_level} onValueChange={(v) => setFormData(prev => ({ ...prev, seniority_level: v }))}>
                  <SelectTrigger className="luxury-input w-full" data-testid="seniority-select">
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {SENIORITY_LEVELS.map(s => (
                      <SelectItem key={s} value={s} className="text-[#f5f5f5] focus:bg-[#262626]">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Geography / City *</label>
                <input
                  type="text"
                  value={formData.geography}
                  onChange={(e) => setFormData(prev => ({ ...prev, geography: e.target.value }))}
                  className="luxury-input w-full"
                  placeholder="New York, London, Singapore..."
                  data-testid="geography-input"
                />
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Dress Culture *</label>
                <Select value={formData.dress_culture} onValueChange={(v) => setFormData(prev => ({ ...prev, dress_culture: v }))}>
                  <SelectTrigger className="luxury-input w-full" data-testid="dress-culture-select">
                    <SelectValue placeholder="Select culture" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {DRESS_CULTURES.map(d => (
                      <SelectItem key={d} value={d} className="text-[#f5f5f5] focus:bg-[#262626]">{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Physical Profile */}
          <div className="luxury-card animate-fade-in-delay-2">
            <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-6">Physical Profile</h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Body Type</label>
                <Select value={formData.body_type} onValueChange={(v) => setFormData(prev => ({ ...prev, body_type: v }))}>
                  <SelectTrigger className="luxury-input w-full" data-testid="body-type-select">
                    <SelectValue placeholder="Select body type" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {BODY_TYPES.map(b => (
                      <SelectItem key={b} value={b} className="text-[#f5f5f5] focus:bg-[#262626]">{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-[#a3a3a3] text-sm mb-2">Skin Tone</label>
                <Select value={formData.skin_tone} onValueChange={(v) => setFormData(prev => ({ ...prev, skin_tone: v }))}>
                  <SelectTrigger className="luxury-input w-full" data-testid="skin-tone-select">
                    <SelectValue placeholder="Select skin tone" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-[#262626]">
                    {SKIN_TONES.map(s => (
                      <SelectItem key={s} value={s} className="text-[#f5f5f5] focus:bg-[#262626]">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Daily Activities */}
          <div className="luxury-card animate-fade-in-delay-3">
            <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-6">Daily Activities</h3>
            <p className="text-[#737373] text-sm mb-4">Select all that apply</p>
            
            <div className="flex flex-wrap gap-3">
              {ACTIVITIES.map(activity => (
                <button
                  key={activity}
                  type="button"
                  onClick={() => handleActivityToggle(activity)}
                  className={`px-4 py-2 border text-sm transition-all duration-300 ${
                    formData.daily_activities.includes(activity)
                      ? 'bg-[#e5e5e5] text-[#0a0a0a] border-[#e5e5e5]'
                      : 'bg-transparent text-[#a3a3a3] border-[#262626] hover:border-[#404040]'
                  }`}
                  data-testid={`activity-${activity.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  {activity}
                </button>
              ))}
            </div>
          </div>

          {/* Style Preferences */}
          <div className="luxury-card">
            <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-6">Style Preferences</h3>
            
            <div>
              <label className="block text-[#a3a3a3] text-sm mb-2">Personal Style</label>
              <Select value={formData.personal_preferences} onValueChange={(v) => setFormData(prev => ({ ...prev, personal_preferences: v }))}>
                <SelectTrigger className="luxury-input w-full" data-testid="preferences-select">
                  <SelectValue placeholder="Select preference" />
                </SelectTrigger>
                <SelectContent className="bg-[#141414] border-[#262626]">
                  {PREFERENCES.map(p => (
                    <SelectItem key={p} value={p} className="text-[#f5f5f5] focus:bg-[#262626]">{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="luxury-button-primary flex items-center gap-2 disabled:opacity-50"
              data-testid="generate-wardrobe-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  Generating...
                </>
              ) : (
                <>
                  Generate Wardrobe System
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default WardrobeGeneratorPage;
