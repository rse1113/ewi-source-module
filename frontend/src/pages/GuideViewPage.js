import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Download, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const WardrobeItem = ({ item, category, index }) => (
  <li className="text-[#a3a3a3] text-sm flex items-start gap-2">
    <span className="text-[#737373]">·</span>
    <span>{item}</span>
  </li>
);

const ColorTag = ({ color, paletteType }) => (
  <span className="px-3 py-1 bg-[#0a0a0a] border border-[#262626] text-[#a3a3a3] text-sm">
    {color}
  </span>
);

const FitStandardItem = ({ standard }) => (
  <li className="text-[#a3a3a3] text-sm flex items-start gap-2">
    <CheckCircle size={14} className="text-[#737373] mt-0.5 flex-shrink-0" />
    <span>{standard}</span>
  </li>
);

const RuleItem = ({ rule, type }) => (
  <li className="text-[#a3a3a3] text-sm flex items-start gap-2">
    <span className={type === 'do' ? 'text-green-500/50' : 'text-red-400/50'}>·</span>
    <span>{rule}</span>
  </li>
);

const FormulaCard = ({ formula }) => (
  <div className="p-4 bg-[#0a0a0a] border border-[#262626]">
    <p className="text-[#f5f5f5] text-sm font-medium mb-2">{formula.name}</p>
    <p className="text-[#737373] text-sm">
      {Array.isArray(formula.components) ? formula.components.join(' + ') : formula.components}
    </p>
  </div>
);

const GroomingItem = ({ standard }) => (
  <li className="text-[#a3a3a3] text-sm flex items-start gap-2">
    <span className="text-[#737373]">·</span>
    <span>{standard}</span>
  </li>
);

const GuideViewPage = () => {
  const { id } = useParams();
  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const fetchGuide = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/wardrobe/guides/${id}`, {
        withCredentials: true
      });
      setGuide(response.data);
    } catch {
      setError('Failed to load guide');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchGuide();
  }, [fetchGuide]);

  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const response = await axios.get(`${API_URL}/api/wardrobe/guides/${id}/pdf`, {
        withCredentials: true,
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `wardrobe_guide_${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF download failed:', err);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="animate-spin text-[#a3a3a3]" size={32} />
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error || 'Guide not found'}</p>
          <Link to="/dashboard" className="text-[#a3a3a3] hover:text-[#f5f5f5]">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const content = guide.guide_content;
  const input = guide.input_data;

  const renderDownloadIcon = () => {
    if (downloading) {
      return <Loader2 className="animate-spin" size={16} />;
    }
    return <Download size={16} />;
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors">
            <ArrowLeft size={18} />
            <span className="text-sm">Back</span>
          </Link>
          <button
            onClick={downloadPDF}
            disabled={downloading}
            className="luxury-button-secondary flex items-center gap-2 text-sm"
            data-testid="download-pdf-btn"
          >
            {renderDownloadIcon()}
            Download PDF
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12" data-testid="guide-view">
        <div className="mb-10 animate-fade-in">
          <p className="text-[#737373] text-sm uppercase tracking-widest mb-2">
            {input.industry} · {input.seniority_level}
          </p>
          <h1 className="font-outfit text-4xl font-light text-[#f5f5f5] mb-4">
            {content.title || 'Executive Wardrobe System'}
          </h1>
          <p className="text-[#a3a3a3]">
            {input.dress_culture} · {input.geography}
          </p>
        </div>

        <Tabs defaultValue="wardrobe" className="space-y-8">
          <TabsList className="bg-[#141414] border border-[#262626] p-1">
            <TabsTrigger value="wardrobe" className="data-[state=active]:bg-[#262626] text-[#a3a3a3] data-[state=active]:text-[#f5f5f5]">
              Core Wardrobe
            </TabsTrigger>
            <TabsTrigger value="colors" className="data-[state=active]:bg-[#262626] text-[#a3a3a3] data-[state=active]:text-[#f5f5f5]">
              Colors & Fabrics
            </TabsTrigger>
            <TabsTrigger value="rules" className="data-[state=active]:bg-[#262626] text-[#a3a3a3] data-[state=active]:text-[#f5f5f5]">
              Style Rules
            </TabsTrigger>
            <TabsTrigger value="occasions" className="data-[state=active]:bg-[#262626] text-[#a3a3a3] data-[state=active]:text-[#f5f5f5]">
              Occasions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="wardrobe" className="animate-fade-in">
            {content.core_wardrobe && (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Object.entries(content.core_wardrobe).map(([category, items]) => (
                  <div key={`wardrobe-${category}`} className="luxury-card" data-testid={`wardrobe-${category}`}>
                    <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4 capitalize">
                      {category.replace('_', ' ')}
                    </h3>
                    <ul className="space-y-2">
                      {Array.isArray(items) && items.map((item, i) => (
                        <WardrobeItem key={`${category}-item-${i}`} item={item} category={category} index={i} />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="colors" className="animate-fade-in">
            <div className="grid md:grid-cols-2 gap-6">
              {content.color_palette && (
                <div className="luxury-card">
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">Color Palette</h3>
                  {Object.entries(content.color_palette).map(([type, colors]) => (
                    <div key={`palette-${type}`} className="mb-4">
                      <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">{type}</p>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(colors) && colors.map((color, i) => (
                          <ColorTag key={`${type}-color-${i}`} color={color} paletteType={type} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {content.fabric_recommendations && (
                <div className="luxury-card">
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">Fabric Recommendations</h3>
                  {Object.entries(content.fabric_recommendations).map(([season, fabrics]) => (
                    <div key={`fabric-${season}`} className="mb-4">
                      <p className="text-[#737373] text-xs uppercase tracking-wider mb-2">{season.replace('_', ' ')}</p>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(fabrics) && fabrics.map((fabric, i) => (
                          <span key={`${season}-fabric-${i}`} className="text-[#a3a3a3] text-sm">
                            {fabric}{i < fabrics.length - 1 ? ',' : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {content.fit_standards && (
              <div className="luxury-card mt-6">
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">Fit Standards</h3>
                <ul className="grid md:grid-cols-2 gap-3">
                  {content.fit_standards.map((standard, i) => (
                    <FitStandardItem key={`fit-standard-${i}`} standard={standard} />
                  ))}
                </ul>
              </div>
            )}
          </TabsContent>

          <TabsContent value="rules" className="animate-fade-in">
            <div className="grid md:grid-cols-2 gap-6">
              {content.do_rules && (
                <div className="luxury-card">
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4 flex items-center gap-2">
                    <CheckCircle size={18} className="text-green-500" />
                    Do
                  </h3>
                  <ul className="space-y-3">
                    {content.do_rules.map((rule, i) => (
                      <RuleItem key={`do-rule-${i}`} rule={rule} type="do" />
                    ))}
                  </ul>
                </div>
              )}

              {content.dont_rules && (
                <div className="luxury-card">
                  <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4 flex items-center gap-2">
                    <XCircle size={18} className="text-red-400" />
                    Don't
                  </h3>
                  <ul className="space-y-3">
                    {content.dont_rules.map((rule, i) => (
                      <RuleItem key={`dont-rule-${i}`} rule={rule} type="dont" />
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {content.outfit_formulas && (
              <div className="luxury-card mt-6">
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">Outfit Formulas</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {content.outfit_formulas.map((formula, i) => (
                    <FormulaCard key={`formula-${formula.name || i}`} formula={formula} />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="occasions" className="animate-fade-in">
            {content.occasions && (
              <div className="grid md:grid-cols-2 gap-6">
                {Object.entries(content.occasions).map(([occasion, details]) => (
                  <div key={`occasion-${occasion}`} className="luxury-card" data-testid={`occasion-${occasion}`}>
                    <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4 capitalize">
                      {occasion.replace('_', ' ')}
                    </h3>
                    {details && (
                      <>
                        <p className="text-[#a3a3a3] text-sm mb-3">{details.outfit}</p>
                        {details.notes && (
                          <p className="text-[#737373] text-xs italic">{details.notes}</p>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            {content.grooming_standards && (
              <div className="luxury-card mt-6">
                <h3 className="font-outfit text-lg font-light text-[#f5f5f5] mb-4">Grooming Standards</h3>
                <ul className="grid md:grid-cols-2 gap-3">
                  {content.grooming_standards.map((standard, i) => (
                    <GroomingItem key={`grooming-${i}`} standard={standard} />
                  ))}
                </ul>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default GuideViewPage;
