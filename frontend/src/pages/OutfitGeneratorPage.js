import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Loader2, ImageIcon, Thermometer } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Slider } from '../components/ui/slider';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const OCCASIONS = ['Workday', 'Client Meeting', 'Board Presentation', 'Travel Day', 'Business Dinner', 'Networking Event', 'Court Appearance', 'Conference'];

const WEATHER_CELSIUS = [
  { label: 'Hot (30°C+)', value: 'Hot (30°C+)' },
  { label: 'Warm (20-30°C)', value: 'Warm (20-30°C)' },
  { label: 'Mild (15-20°C)', value: 'Mild (15-20°C)' },
  { label: 'Cool (10-15°C)', value: 'Cool (10-15°C)' },
  { label: 'Cold (0-10°C)', value: 'Cold (0-10°C)' },
  { label: 'Freezing (<0°C)', value: 'Freezing (<0°C)' },
  { label: 'Rainy', value: 'Rainy' },
];

const WEATHER_FAHRENHEIT = [
  { label: 'Hot (86°F+)', value: 'Hot (30°C+)' },
  { label: 'Warm (68-86°F)', value: 'Warm (20-30°C)' },
  { label: 'Mild (59-68°F)', value: 'Mild (15-20°C)' },
  { label: 'Cool (50-59°F)', value: 'Cool (10-15°C)' },
  { label: 'Cold (32-50°F)', value: 'Cold (0-10°C)' },
  { label: 'Freezing (<32°F)', value: 'Freezing (<0°C)' },
  { label: 'Rainy', value: 'Rainy' },
];

const DRESS_CODES = ['Formal', 'Business Professional', 'Business Casual', 'Smart Casual'];
const COLORS = ['Navy', 'Charcoal', 'Black', 'Grey', 'White', 'Light Blue', 'Burgundy', 'No Preference'];

// Get stored preference or default to Celsius
const getStoredTempUnit = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('tempUnit') || 'C';
  }
  return 'C';
};

const OutfitGeneratorPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [tempUnit, setTempUnit] = useState(getStoredTempUnit);
  
  const [formData, setFormData] = useState({
    occasion: '',
    weather: '',
    dress_code_level: '',
    formality: 7,
    color_preference: ''
  });

  const toggleTempUnit = () => {
    const newUnit = tempUnit === 'C' ? 'F' : 'C';
    setTempUnit(newUnit);
    localStorage.setItem('tempUnit', newUnit);
    // Clear weather selection when toggling
    setFormData(prev => ({ ...prev, weather: '' }));
  };

  const weatherOptions = tempUnit === 'C' ? WEATHER_CELSIUS : WEATHER_FAHRENHEIT;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.occasion || !formData.weather || !formData.dress_code_level) {
      setError('Please fill in all required fields');
      return;
    }
    
    setLoading(true);
    
    try {
      const response = await axios.post(`${API_URL}/api/outfit/generate`, formData, {
        withCredentials: true
      });
      setResult(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate outfit');
    } finally {
      setLoading(false);
    }
  };

  const outfit = result?.outfit_content?.outfit;

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors">
            <ArrowLeft size={18} />
            <span className="text-sm">Back to Dashboard</span>
          </Link>
          <h1 className="font-outfit text-lg font-light text-[#f5f5f5]">
            <img src="/ewi-logo.png" alt="EWI" className="h-8 w-8 object-contain opacity-90 inline" />
          </h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12" data-testid="outfit-generator">
        <div className="grid lg:grid-cols-2 gap-12">
          {/* Form */}
          <div>
            <div className="mb-10 animate-fade-in">
              <h2 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-2">
                Daily Outfit Engine
              </h2>
              <p className="text-[#737373]">
                Generate complete outfit recommendations with AI visualization
              </p>
            </div>

            {error && (
              <div className="bg-red-900/20 border border-red-900/50 text-red-400 px-4 py-3 mb-8 text-sm" data-testid="outfit-error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="luxury-card animate-fade-in-delay-1">
                <div className="space-y-6">
                  <div>
                    <label className="block text-[#a3a3a3] text-sm mb-2">Occasion *</label>
                    <Select value={formData.occasion} onValueChange={(v) => setFormData(prev => ({ ...prev, occasion: v }))}>
                      <SelectTrigger className="luxury-input w-full" data-testid="occasion-select">
                        <SelectValue placeholder="Select occasion" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#141414] border-[#262626]">
                        {OCCASIONS.map(o => (
                          <SelectItem key={o} value={o} className="text-[#f5f5f5] focus:bg-[#262626]">{o}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[#a3a3a3] text-sm">Weather *</label>
                      <button 
                        type="button"
                        onClick={toggleTempUnit}
                        className="flex items-center gap-1 px-2 py-1 bg-[#0a0a0a] border border-[#262626] hover:border-[#404040] transition-colors text-xs"
                        data-testid="temp-unit-toggle"
                      >
                        <Thermometer size={12} className="text-[#737373]" />
                        <span className="text-[#a3a3a3]">°{tempUnit}</span>
                      </button>
                    </div>
                    <Select value={formData.weather} onValueChange={(v) => setFormData(prev => ({ ...prev, weather: v }))}>
                      <SelectTrigger className="luxury-input w-full" data-testid="weather-select">
                        <SelectValue placeholder="Select weather" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#141414] border-[#262626]">
                        {weatherOptions.map(w => (
                          <SelectItem key={w.value} value={w.value} className="text-[#f5f5f5] focus:bg-[#262626]">{w.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-[#a3a3a3] text-sm mb-2">Dress Code *</label>
                    <Select value={formData.dress_code_level} onValueChange={(v) => setFormData(prev => ({ ...prev, dress_code_level: v }))}>
                      <SelectTrigger className="luxury-input w-full" data-testid="dress-code-select">
                        <SelectValue placeholder="Select dress code" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#141414] border-[#262626]">
                        {DRESS_CODES.map(d => (
                          <SelectItem key={d} value={d} className="text-[#f5f5f5] focus:bg-[#262626]">{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-[#a3a3a3] text-sm mb-4">
                      Formality Level: <span className="text-[#f5f5f5]">{formData.formality}/10</span>
                    </label>
                    <Slider
                      value={[formData.formality]}
                      onValueChange={([v]) => setFormData(prev => ({ ...prev, formality: v }))}
                      min={1}
                      max={10}
                      step={1}
                      className="w-full"
                      data-testid="formality-slider"
                    />
                    <div className="flex justify-between text-[#737373] text-xs mt-2">
                      <span>Relaxed</span>
                      <span>Formal</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#a3a3a3] text-sm mb-2">Color Preference</label>
                    <Select value={formData.color_preference} onValueChange={(v) => setFormData(prev => ({ ...prev, color_preference: v }))}>
                      <SelectTrigger className="luxury-input w-full" data-testid="color-select">
                        <SelectValue placeholder="Select color (optional)" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#141414] border-[#262626]">
                        {COLORS.map(c => (
                          <SelectItem key={c} value={c} className="text-[#f5f5f5] focus:bg-[#262626]">{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="luxury-button-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
                data-testid="generate-outfit-btn"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    Generating outfit & visualization...
                  </>
                ) : (
                  <>
                    <ImageIcon size={18} />
                    Generate Outfit
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Result */}
          <div data-testid="outfit-result">
            {result ? (
              <div className="animate-fade-in">
                {/* Outfit Image */}
                {result.outfit_image && (
                  <div className="mb-6">
                    <div className="luxury-card p-0 overflow-hidden">
                      <img 
                        src={`data:image/png;base64,${result.outfit_image}`}
                        alt="Generated outfit visualization"
                        className="w-full h-auto"
                        data-testid="outfit-image"
                      />
                    </div>
                    <p className="text-[#737373] text-xs text-center mt-2">AI-generated outfit visualization</p>
                  </div>
                )}

                <h3 className="font-outfit text-xl font-light text-[#f5f5f5] mb-6">
                  Your Outfit
                </h3>
                
                <div className="space-y-4">
                  {outfit && Object.entries(outfit).map(([key, value]) => {
                    if (!value || key === 'accessories') return null;
                    if (value.item === 'null' || value.item === null) return null;
                    
                    return (
                      <div key={key} className="luxury-card">
                        <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">
                          {key.replace('_', ' ')}
                        </p>
                        <p className="text-[#f5f5f5]">{value.item}</p>
                        {value.color && (
                          <p className="text-[#a3a3a3] text-sm mt-1">{value.color}</p>
                        )}
                      </div>
                    );
                  })}

                  {outfit?.accessories && outfit.accessories.length > 0 && (
                    <div className="luxury-card">
                      <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Accessories</p>
                      {outfit.accessories.map((acc, i) => (
                        <div key={i} className="mb-2">
                          <p className="text-[#f5f5f5]">{acc.item}</p>
                          {acc.notes && <p className="text-[#a3a3a3] text-sm">{acc.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {result.outfit_content && (
                  <div className="mt-8 space-y-4">
                    {result.outfit_content.color_logic && (
                      <div className="luxury-card">
                        <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Color Logic</p>
                        <p className="text-[#a3a3a3] text-sm">{result.outfit_content.color_logic}</p>
                      </div>
                    )}

                    {result.outfit_content.why_it_works && (
                      <div className="luxury-card">
                        <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Why It Works</p>
                        <p className="text-[#a3a3a3] text-sm">{result.outfit_content.why_it_works}</p>
                      </div>
                    )}

                    {result.outfit_content.upgrade_suggestions && (
                      <div className="luxury-card">
                        <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Upgrade Suggestions</p>
                        <ul className="space-y-1">
                          {result.outfit_content.upgrade_suggestions.map((sug, i) => (
                            <li key={i} className="text-[#a3a3a3] text-sm flex items-start gap-2">
                              <span className="text-[#737373]">·</span>
                              <span>{sug}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={() => setResult(null)}
                  className="luxury-button-secondary w-full mt-6"
                  data-testid="new-outfit-btn"
                >
                  Generate Another
                </button>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="text-center text-[#737373]">
                  <ImageIcon className="mx-auto mb-4 opacity-30" size={48} strokeWidth={1} />
                  <p className="mb-2">Fill in the form to generate</p>
                  <p className="text-sm">your personalized outfit with AI visualization</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default OutfitGeneratorPage;
