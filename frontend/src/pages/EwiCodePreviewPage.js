import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { ArrowLeft, Download, Copy, Loader2, ChevronRight, RefreshCw, Image } from 'lucide-react';
import { toast } from 'sonner';

const Section = ({ title, children }) => (
  <div className="mb-12">
    <h3 className="text-xl font-medium text-[#C5A880] mb-1 tracking-wide uppercase" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '0.85rem', letterSpacing: '0.15em' }}>
      {title}
    </h3>
    <div className="w-12 h-px bg-[#C5A880]/40 mb-6" />
    {children}
  </div>
);

const BulletList = ({ items }) => (
  <ul className="space-y-2">
    {(items || []).map((item, i) => (
      <li key={i} className="flex items-start gap-3 text-sm text-[#a3a3a3] leading-relaxed">
        <ChevronRight className="w-3 h-3 text-[#C5A880] mt-1 flex-shrink-0" />
        <span>{String(item)}</span>
      </li>
    ))}
  </ul>
);

const VisualPlaceholder = ({ label }) => (
  <div className="bg-[#121212] border border-[#262626] aspect-[16/10] flex flex-col items-center justify-center gap-3">
    <Image className="w-8 h-8 text-[#262626]" strokeWidth={1} />
    <span className="text-xs text-[#525252] tracking-wider uppercase">{label || 'Visual Unavailable'}</span>
  </div>
);

export default function EwiCodePreviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [guide, setGuide] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState('full');
  const [generatingVisuals, setGeneratingVisuals] = useState(false);

  const fetchGuide = useCallback(async () => {
    try {
      const res = await api.get(`/api/ewi-code/guides/${id}`);
      setGuide(res.data);
    } catch {
      toast.error('Failed to load guide');
      navigate('/ewi-code/dashboard');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchGuide(); }, [fetchGuide]);

  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const response = await api.get(`/api/ewi-code/guides/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `The_EWI_Code_${guide?.company_name?.replace(/\s/g, '_') || 'Guide'}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF downloaded');
    } catch {
      toast.error('PDF download failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleDuplicate = async () => {
    try {
      const res = await api.post(`/api/ewi-code/guides/${id}/duplicate`);
      toast.success('Guide duplicated');
      navigate(`/ewi-code/preview/${res.data.id}`);
    } catch {
      toast.error('Duplication failed');
    }
  };

  const handleRegenerateVisuals = async () => {
    setGeneratingVisuals(true);
    try {
      const res = await api.post(`/api/ewi-code/guides/${id}/generate-visuals`);
      toast.success('Visual mockups regenerated');
      // Refresh guide data
      await fetchGuide();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Visual generation failed');
    } finally {
      setGeneratingVisuals(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#C5A880] animate-spin" />
      </div>
    );
  }

  if (!guide) return null;

  const c = guide.guide_content || {};
  const visuals = guide.visual_assets || [];
  const hasVisuals = visuals.some(v => v.has_image);

  const TABS = [
    { key: 'full', label: 'Full Document' },
    { key: 'quick_ref', label: 'Quick Reference' },
    ...(guide.tier !== 'core' ? [{ key: 'enforcement', label: 'Enforcement Guide' }] : []),
    ...(hasVisuals || guide.visual_generation_status !== 'none' ? [{ key: 'visuals', label: 'Visual Mockups' }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]" style={{ fontFamily: "'Manrope', sans-serif" }} data-testid="ewi-code-preview-page">
      {/* Top Bar */}
      <div className="fixed top-0 w-full z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-6 md:px-12 h-16 flex items-center justify-between">
          <button onClick={() => navigate('/ewi-code/dashboard')} className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#C5A880] transition-colors text-sm" data-testid="ewi-preview-back">
            <ArrowLeft className="w-4 h-4" /> My Guides
          </button>
          <div className="flex items-center gap-3">
            <button onClick={handleDuplicate} className="flex items-center gap-2 border border-[#262626] px-4 py-2 text-xs tracking-[0.1em] uppercase text-[#a3a3a3] hover:text-[#e5e5e5] hover:bg-[#1a1a1a] transition-all" data-testid="ewi-duplicate-btn">
              <Copy className="w-3 h-3" /> Duplicate
            </button>
            <button
              onClick={downloadPDF}
              disabled={downloading}
              className="flex items-center gap-2 bg-[#C5A880] text-[#0a0a0a] px-6 py-2 text-xs tracking-[0.1em] uppercase font-semibold hover:bg-[#A88D66] transition-colors"
              data-testid="ewi-download-pdf-btn"
            >
              {downloading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              Download PDF
            </button>
          </div>
        </div>
      </div>

      <div className="pt-24 pb-20 px-6 md:px-12 lg:px-24 max-w-4xl mx-auto">
        {/* Cover */}
        <div className="text-center mb-20" data-testid="ewi-preview-cover">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">Corporate Appearance Doctrine</p>
          <h1 className="text-5xl md:text-6xl tracking-tighter leading-none font-medium mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            {c.title || 'The EWI Code'}
          </h1>
          <p className="text-[#a3a3a3] text-lg mb-2">{c.subtitle || ''}</p>
          <div className="w-16 h-px bg-[#C5A880] mx-auto mt-8 mb-4" />
          <p className="text-xs text-[#525252]">
            {guide.company_name} &middot; Revision {guide.revision_number} of {guide.max_revisions}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-16 border-b border-[#262626] overflow-x-auto">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-6 py-3 text-xs tracking-[0.1em] uppercase transition-colors whitespace-nowrap ${
                activeTab === tab.key ? 'text-[#C5A880] border-b-2 border-[#C5A880]' : 'text-[#a3a3a3] hover:text-[#e5e5e5]'
              }`}
              data-testid={`ewi-tab-${tab.key}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'full' && (
          <div data-testid="ewi-preview-full">
            {/* Introduction */}
            {c.introduction && (
              <Section title="Introduction">
                {c.introduction.purpose && <p className="text-sm text-[#a3a3a3] leading-relaxed mb-4">{c.introduction.purpose}</p>}
                {c.introduction.philosophy && (
                  <div className="border-l-2 border-[#C5A880]/30 pl-6 mt-6">
                    <p className="text-xs tracking-[0.15em] uppercase text-[#C5A880] mb-2">Appearance Philosophy</p>
                    <p className="text-sm text-[#a3a3a3] leading-relaxed italic">{c.introduction.philosophy}</p>
                  </div>
                )}
              </Section>
            )}

            {/* Executive Wardrobe Preview — Visual inserted inline */}
            {hasVisuals && visuals[0]?.has_image && (
              <Section title="Executive Wardrobe Preview">
                <div className="border border-[#262626] overflow-hidden">
                  <img
                    src={`/api/ewi-code/guides/${id}/visuals/0`}
                    alt="Executive Wardrobe Preview"
                    className="w-full object-cover"
                    loading="lazy"
                    data-testid="ewi-visual-0"
                  />
                </div>
              </Section>
            )}

            {/* Approved Attire */}
            {c.approved_attire && (
              <Section title="Approved Attire">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {Object.entries(c.approved_attire).map(([key, val]) => (
                    <div key={key} className="bg-[#121212] border border-[#262626] p-6">
                      <h4 className="text-sm font-semibold text-[#e5e5e5] uppercase tracking-wider mb-3">{key.replace(/_/g, ' ')}</h4>
                      {val?.standard && <p className="text-sm text-[#a3a3a3] mb-3">{val.standard}</p>}
                      {val?.details && <BulletList items={val.details} />}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Selected Pieces — Visual */}
            {hasVisuals && visuals.length > 1 && visuals[1]?.has_image && (
              <Section title="Selected Pieces">
                <div className="border border-[#262626] overflow-hidden">
                  <img
                    src={`/api/ewi-code/guides/${id}/visuals/1`}
                    alt="Selected Pieces"
                    className="w-full object-cover"
                    loading="lazy"
                    data-testid="ewi-visual-1"
                  />
                </div>
              </Section>
            )}

            {/* Prohibited Attire */}
            {c.prohibited_attire && (
              <Section title="Prohibited Attire">
                <div className="bg-[#121212] border border-[#7f1d1d]/30 p-6">
                  <BulletList items={c.prohibited_attire} />
                </div>
              </Section>
            )}

            {/* Grooming */}
            {c.grooming_standards && (
              <Section title="Grooming & Presentation">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {Object.entries(c.grooming_standards).map(([key, val]) => (
                    <div key={key} className="flex items-start gap-3 py-2">
                      <span className="text-xs tracking-wider uppercase text-[#C5A880] w-24 flex-shrink-0 pt-0.5">{key.replace(/_/g, ' ')}</span>
                      <span className="text-sm text-[#a3a3a3]">{String(val)}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Fit & Tailoring */}
            {c.fit_and_tailoring && (
              <Section title="Fit & Tailoring Standards">
                <BulletList items={c.fit_and_tailoring} />
              </Section>
            )}

            {/* Color Guidance */}
            {c.color_guidance && (
              <Section title="Color & Pattern Guidance">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {c.color_guidance.approved_colors && (
                    <div>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-3">Approved</p>
                      <BulletList items={c.color_guidance.approved_colors} />
                    </div>
                  )}
                  {c.color_guidance.accent_colors && (
                    <div>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-3">Accents</p>
                      <BulletList items={c.color_guidance.accent_colors} />
                    </div>
                  )}
                  {c.color_guidance.prohibited_patterns && (
                    <div>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-3">Prohibited Patterns</p>
                      <BulletList items={c.color_guidance.prohibited_patterns} />
                    </div>
                  )}
                </div>
              </Section>
            )}

            {/* Visual Style Reference — Visual */}
            {hasVisuals && visuals.length > 2 && visuals[2]?.has_image && (
              <Section title="Visual Style Reference">
                <div className="border border-[#262626] overflow-hidden">
                  <img
                    src={`/api/ewi-code/guides/${id}/visuals/2`}
                    alt="Visual Style Reference"
                    className="w-full object-cover"
                    loading="lazy"
                    data-testid="ewi-visual-2"
                  />
                </div>
              </Section>
            )}

            {/* Role Variations */}
            {c.role_variations && (
              <Section title="Role-Based Standards">
                <div className="space-y-6">
                  {Object.entries(c.role_variations).map(([role, data]) => (
                    <div key={role} className="bg-[#121212] border border-[#262626] p-6">
                      <h4 className="text-sm font-semibold text-[#e5e5e5] uppercase tracking-wider mb-3">{role.replace(/_/g, ' ')}</h4>
                      {data?.summary && <p className="text-sm text-[#a3a3a3] mb-3">{data.summary}</p>}
                      {data?.specifics && <BulletList items={data.specifics} />}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Seasonal */}
            {c.seasonal_guidance && (
              <Section title="Seasonal Guidance">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {Object.entries(c.seasonal_guidance).map(([season, items]) => (
                    <div key={season}>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-3">{season}</p>
                      <BulletList items={items} />
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Travel */}
            {c.travel_and_events && (
              <Section title="Travel & Event Standards">
                <div className="space-y-6">
                  {Object.entries(c.travel_and_events).map(([ctx, items]) => (
                    <div key={ctx}>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-3">{ctx.replace(/_/g, ' ')}</p>
                      <BulletList items={items} />
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Closing */}
            {c.closing_statement && (
              <div className="mt-20 text-center">
                <div className="w-16 h-px bg-[#C5A880] mx-auto mb-8" />
                <p className="text-sm text-[#a3a3a3] italic leading-relaxed max-w-xl mx-auto">{c.closing_statement}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'quick_ref' && (
          <div data-testid="ewi-preview-quick-ref">
            <Section title="Quick Reference">
              {c.quick_reference && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-[#121212] border border-[#14532d]/40 p-8">
                    <h4 className="text-xs tracking-[0.2em] uppercase text-green-400/80 mb-6">Always</h4>
                    <BulletList items={c.quick_reference.always} />
                  </div>
                  <div className="bg-[#121212] border border-[#7f1d1d]/40 p-8">
                    <h4 className="text-xs tracking-[0.2em] uppercase text-red-400/80 mb-6">Never</h4>
                    <BulletList items={c.quick_reference.never} />
                  </div>
                </div>
              )}
            </Section>
          </div>
        )}

        {activeTab === 'enforcement' && (
          <div data-testid="ewi-preview-enforcement">
            <Section title="Manager Enforcement Guide">
              {c.enforcement_guidance && (
                <div className="space-y-8">
                  {c.enforcement_guidance.manager_responsibilities && (
                    <div>
                      <p className="text-xs tracking-wider uppercase text-[#e5e5e5] mb-4">Manager Responsibilities</p>
                      <BulletList items={c.enforcement_guidance.manager_responsibilities} />
                    </div>
                  )}
                  {c.enforcement_guidance.escalation_process && (
                    <div className="bg-[#121212] border border-[#262626] p-6">
                      <p className="text-xs tracking-wider uppercase text-[#C5A880] mb-3">Escalation Process</p>
                      <p className="text-sm text-[#a3a3a3] leading-relaxed">{c.enforcement_guidance.escalation_process}</p>
                    </div>
                  )}
                  {c.enforcement_guidance.grace_period && (
                    <div className="bg-[#121212] border border-[#262626] p-6">
                      <p className="text-xs tracking-wider uppercase text-[#C5A880] mb-3">Grace Period</p>
                      <p className="text-sm text-[#a3a3a3] leading-relaxed">{c.enforcement_guidance.grace_period}</p>
                    </div>
                  )}
                </div>
              )}
            </Section>
          </div>
        )}

        {activeTab === 'visuals' && (
          <div data-testid="ewi-preview-visuals">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-xl font-medium text-[#C5A880] tracking-wide uppercase" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '0.85rem', letterSpacing: '0.15em' }}>
                  Visual Mockups
                </h3>
                <div className="w-12 h-px bg-[#C5A880]/40 mt-1" />
              </div>
              <button
                onClick={handleRegenerateVisuals}
                disabled={generatingVisuals}
                className="flex items-center gap-2 border border-[#262626] px-4 py-2 text-xs tracking-[0.1em] uppercase text-[#a3a3a3] hover:text-[#C5A880] hover:border-[#C5A880]/30 transition-all"
                data-testid="ewi-regenerate-visuals-btn"
              >
                {generatingVisuals ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                {generatingVisuals ? 'Generating...' : 'Regenerate Visuals'}
              </button>
            </div>

            {generatingVisuals && (
              <div className="text-center py-16">
                <Loader2 className="w-8 h-8 text-[#C5A880] animate-spin mx-auto mb-4" />
                <p className="text-sm text-[#a3a3a3]">Generating premium visual mockups...</p>
                <p className="text-xs text-[#525252] mt-2">This may take up to 2 minutes.</p>
              </div>
            )}

            {!generatingVisuals && (
              <div className="space-y-12">
                {visuals.map((visual, i) => (
                  <div key={i}>
                    <p className="text-xs tracking-[0.15em] uppercase text-[#a3a3a3] mb-4">{visual.label}</p>
                    {visual.has_image ? (
                      <div className="border border-[#262626] overflow-hidden">
                        <img
                          src={`/api/ewi-code/guides/${id}/visuals/${i}`}
                          alt={visual.label}
                          className="w-full object-cover"
                          loading="lazy"
                          data-testid={`ewi-visual-tab-${i}`}
                        />
                      </div>
                    ) : (
                      <VisualPlaceholder label={visual.label} />
                    )}
                  </div>
                ))}
                {visuals.length === 0 && !hasVisuals && (
                  <div className="text-center py-16">
                    <Image className="w-10 h-10 text-[#262626] mx-auto mb-4" strokeWidth={1} />
                    <p className="text-sm text-[#a3a3a3] mb-6">No visual mockups generated for this guide.</p>
                    <button
                      onClick={handleRegenerateVisuals}
                      className="bg-[#C5A880] text-[#0a0a0a] px-8 py-3 text-xs tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors"
                      data-testid="ewi-generate-visuals-btn"
                    >
                      Generate Visual Mockups
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
