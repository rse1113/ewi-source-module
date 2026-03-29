import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Loader2, RefreshCw, ImageIcon } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const OutfitViewPage = () => {
  const { id } = useParams();
  const [outfit, setOutfit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOutfit();
  }, [id]);

  const fetchOutfit = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/outfit/${id}`, {
        withCredentials: true
      });
      setOutfit(response.data);
    } catch (err) {
      setError('Failed to load outfit');
    } finally {
      setLoading(false);
    }
  };

  const regenerateImage = async () => {
    setRegenerating(true);
    try {
      const response = await axios.post(`${API_URL}/api/outfit/${id}/regenerate-image`, {}, {
        withCredentials: true
      });
      setOutfit(prev => ({ ...prev, outfit_image: response.data.outfit_image }));
    } catch (err) {
      console.error('Failed to regenerate image', err);
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="animate-spin text-[#a3a3a3]" size={32} />
      </div>
    );
  }

  if (error || !outfit) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error || 'Outfit not found'}</p>
          <Link to="/dashboard" className="text-[#a3a3a3] hover:text-[#f5f5f5]">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const content = outfit.outfit_content;
  const outfitItems = content?.outfit;
  const input = outfit.input_data;

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors">
            <ArrowLeft size={18} />
            <span className="text-sm">Back</span>
          </Link>
          <Link to="/outfit-generator" className="luxury-button-secondary text-sm">
            Generate New
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12" data-testid="outfit-view">
        {/* Title */}
        <div className="mb-10 animate-fade-in">
          <p className="text-[#737373] text-sm uppercase tracking-widest mb-2">
            {input.occasion} · {input.dress_code_level}
          </p>
          <h1 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-4">
            Outfit Recommendation
          </h1>
          <p className="text-[#a3a3a3]">
            Formality: {input.formality}/10 · {input.weather}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Left Column - Image + Items */}
          <div className="space-y-6 animate-fade-in-delay-1">
            {/* Outfit Image */}
            {outfit.outfit_image ? (
              <div className="luxury-card p-0 overflow-hidden" data-testid="outfit-image-container">
                <img 
                  src={`data:image/png;base64,${outfit.outfit_image}`}
                  alt="Generated outfit visualization"
                  className="w-full h-auto"
                  data-testid="outfit-image"
                />
                <div className="p-4 border-t border-[#262626] flex items-center justify-between">
                  <p className="text-[#737373] text-xs">AI-generated visualization</p>
                  <button 
                    onClick={regenerateImage}
                    disabled={regenerating}
                    className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors flex items-center gap-2 text-xs"
                    data-testid="regenerate-image-btn"
                  >
                    {regenerating ? (
                      <Loader2 className="animate-spin" size={14} />
                    ) : (
                      <RefreshCw size={14} />
                    )}
                    Regenerate
                  </button>
                </div>
              </div>
            ) : (
              <div className="luxury-card text-center py-12">
                <ImageIcon className="text-[#737373] mx-auto mb-4" size={32} strokeWidth={1} />
                <p className="text-[#737373] text-sm mb-4">No image generated</p>
                <button 
                  onClick={regenerateImage}
                  disabled={regenerating}
                  className="luxury-button-secondary text-sm flex items-center gap-2 mx-auto"
                  data-testid="generate-image-btn"
                >
                  {regenerating ? (
                    <>
                      <Loader2 className="animate-spin" size={14} />
                      Generating...
                    </>
                  ) : (
                    <>
                      <ImageIcon size={14} />
                      Generate Image
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Outfit Items */}
            <div>
              <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">
                Complete Outfit
              </h3>
              
              <div className="space-y-3">
                {outfitItems && ['shirt', 'trousers', 'jacket', 'shoes', 'belt'].map((key) => {
                  const item = outfitItems[key];
                  if (!item || item.item === 'null' || item.item === null) return null;
                  
                  return (
                    <div key={key} className="luxury-card">
                      <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">
                        {key.replace('_', ' ')}
                      </p>
                      <p className="text-[#f5f5f5]">{item.item}</p>
                      {item.color && (
                        <p className="text-[#a3a3a3] text-sm mt-1">{item.color}</p>
                      )}
                    </div>
                  );
                })}

                {outfitItems?.accessories && outfitItems.accessories.length > 0 && (
                  <div className="luxury-card">
                    <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Accessories</p>
                    {outfitItems.accessories.map((acc, i) => (
                      <div key={i} className="mb-2 last:mb-0">
                        <p className="text-[#f5f5f5]">{acc.item}</p>
                        {acc.notes && <p className="text-[#a3a3a3] text-sm">{acc.notes}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {outfitItems?.outerwear && outfitItems.outerwear.item && outfitItems.outerwear.item !== 'null' && (
                  <div className="luxury-card">
                    <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Outerwear</p>
                    <p className="text-[#f5f5f5]">{outfitItems.outerwear.item}</p>
                    {outfitItems.outerwear.color && (
                      <p className="text-[#a3a3a3] text-sm mt-1">{outfitItems.outerwear.color}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column - Insights */}
          <div className="space-y-4 animate-fade-in-delay-2">
            <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">
              Style Intelligence
            </h3>

            {content?.color_logic && (
              <div className="luxury-card">
                <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Color Logic</p>
                <p className="text-[#a3a3a3] text-sm leading-relaxed">{content.color_logic}</p>
              </div>
            )}

            {content?.fit_notes && (
              <div className="luxury-card">
                <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Fit Notes</p>
                <p className="text-[#a3a3a3] text-sm leading-relaxed">{content.fit_notes}</p>
              </div>
            )}

            {content?.why_it_works && (
              <div className="luxury-card">
                <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Why It Works</p>
                <p className="text-[#a3a3a3] text-sm leading-relaxed">{content.why_it_works}</p>
              </div>
            )}

            {content?.upgrade_suggestions && content.upgrade_suggestions.length > 0 && (
              <div className="luxury-card">
                <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">Upgrade Suggestions</p>
                <ul className="space-y-2">
                  {content.upgrade_suggestions.map((sug, i) => (
                    <li key={i} className="text-[#a3a3a3] text-sm flex items-start gap-2">
                      <span className="text-[#737373]">·</span>
                      <span>{sug}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default OutfitViewPage;
