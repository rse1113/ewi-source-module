import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { ArrowLeft, ArrowRight, Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';

const STEPS = [
  { key: 'company', label: 'Company Identity', num: '01' },
  { key: 'workforce', label: 'Workforce Context', num: '02' },
  { key: 'appearance', label: 'Appearance Standards', num: '03' },
  { key: 'grooming', label: 'Grooming & Presentation', num: '04' },
  { key: 'roles', label: 'Role-Based Variations', num: '05' },
  { key: 'output', label: 'Output & Branding', num: '06' },
  { key: 'review', label: 'Review & Generate', num: '07' },
];

const OPTION_CLASSES = (selected) =>
  `px-4 py-2 text-sm border transition-all duration-300 cursor-pointer ${
    selected
      ? 'border-[#C5A880] text-[#C5A880] bg-[#C5A880]/10'
      : 'border-[#262626] text-[#a3a3a3] hover:border-[#a3a3a3]'
  }`;

const FieldLabel = ({ children }) => (
  <label className="block text-xs tracking-[0.1em] uppercase text-[#a3a3a3] mb-3" style={{ fontFamily: "'Manrope', sans-serif" }}>
    {children}
  </label>
);

const TextInput = ({ value, onChange, placeholder, testId }) => (
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className="w-full bg-transparent border-b border-[#262626] px-0 py-3 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm"
    data-testid={testId}
  />
);

const TextArea = ({ value, onChange, placeholder, testId }) => (
  <textarea
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    rows={3}
    className="w-full bg-transparent border border-[#262626] p-4 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm resize-none"
    data-testid={testId}
  />
);

const TriToggle = ({ label, value, onChange, testId }) => (
  <div className="flex items-center justify-between py-3 border-b border-[#262626]/50">
    <span className="text-sm text-[#a3a3a3]">{label}</span>
    <div className="flex gap-1">
      {['required', 'optional', 'not_required'].map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={OPTION_CLASSES(value === opt)}
          data-testid={testId ? `${testId}-${opt}` : undefined}
        >
          {opt === 'not_required' ? 'No' : opt === 'required' ? 'Yes' : 'Optional'}
        </button>
      ))}
    </div>
  </div>
);

export default function EwiCodeBuilderPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [access, setAccess] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [logoPreview, setLogoPreview] = useState(null);

  // Form state
  const [company, setCompany] = useState({
    company_name: '', brand_colors: ['#0a0a0a', '#C5A880'], tagline: '', leadership_intro: '',
  });
  const [workforce, setWorkforce] = useState({
    industry: '', workplace_type: '', client_facing: true, geography: '', climate: 'temperate',
    formality_level: 'business_professional', leadership_expectations: '', employee_expectations: '', departments: [],
  });
  const [appearance, setAppearance] = useState({
    suits: 'required', jackets: 'required', ties: 'optional', dress_shirts: 'required',
    polos: 'not_required', knitwear: 'optional', chinos: 'optional', denim: 'not_required',
    sneakers: 'not_required', loafers_boots: 'required', logos: 'not_required',
    colors_patterns: '', casual_friday: false, seasonal_flexibility: true, travel_standards: '',
  });
  const [grooming, setGrooming] = useState({
    facial_hair: 'neatly_trimmed', hair_standards: 'professional', tattoos: 'covered',
    piercings: 'minimal', fragrance: 'subtle', fit_expectations: 'tailored',
    garment_condition: 'impeccable', shoe_condition: 'polished', accessories: 'classic_minimal',
  });
  const [roles, setRoles] = useState({
    executives: '', sales: '', client_facing: '', operations: '', hospitality: '', field_staff: '',
  });
  const [output, setOutput] = useState({
    document_title: '', include_cover_page: true, include_quick_reference: true,
    include_enforcement_guide: false, include_onboarding_insert: true, include_visual_mockups: true,
  });

  const [deptInput, setDeptInput] = useState('');

  const checkAccess = useCallback(async () => {
    try {
      const res = await api.get('/api/ewi-code/access');
      if (!res.data.has_access) {
        navigate('/ewi-code');
        return;
      }
      setAccess(res.data);
      if (['executive', 'institutional'].includes(res.data.tier)) {
        setOutput(prev => ({ ...prev, include_enforcement_guide: true }));
      }
    } catch {
      navigate('/ewi-code');
    }
  }, [navigate]);

  useEffect(() => { checkAccess(); }, [checkAccess]);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post('/api/ewi-code/company-profile/logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setLogoPreview(URL.createObjectURL(file));
      toast.success('Logo uploaded');
    } catch (err) {
      toast.error('Logo upload failed');
    }
  };

  const addDepartment = () => {
    if (deptInput.trim() && !workforce.departments.includes(deptInput.trim())) {
      setWorkforce(prev => ({ ...prev, departments: [...prev.departments, deptInput.trim()] }));
      setDeptInput('');
    }
  };

  const removeDepartment = (dept) => {
    setWorkforce(prev => ({ ...prev, departments: prev.departments.filter(d => d !== dept) }));
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const payload = {
        company_profile: company,
        workforce_context: workforce,
        appearance_standards: appearance,
        grooming: grooming,
        role_variations: roles,
        output_branding: output,
      };
      const res = await api.post('/api/ewi-code/guides/generate', payload);
      toast.success('Document generated successfully');
      navigate(`/ewi-code/preview/${res.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return company.company_name.trim().length > 0;
    if (step === 1) return workforce.industry.trim().length > 0 && workforce.geography.trim().length > 0;
    return true;
  };

  if (!access) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#C5A880] animate-spin" />
      </div>
    );
  }

  const renderStep = () => {
    switch (step) {
      case 0: return (
        <div className="space-y-8 animate-fadeIn" data-testid="ewi-step-company">
          <div>
            <FieldLabel>Company Name *</FieldLabel>
            <TextInput value={company.company_name} onChange={v => setCompany(p => ({...p, company_name: v}))} placeholder="e.g. Blackstone Group" testId="ewi-company-name" />
          </div>
          <div>
            <FieldLabel>Company Logo</FieldLabel>
            <label className="flex items-center gap-4 cursor-pointer group">
              <div className="w-20 h-20 border border-[#262626] flex items-center justify-center overflow-hidden group-hover:border-[#C5A880] transition-colors">
                {logoPreview ? <img src={logoPreview} alt="Logo" className="w-full h-full object-contain" /> : <Upload className="w-5 h-5 text-[#525252]" />}
              </div>
              <span className="text-sm text-[#a3a3a3]">Upload company logo (PNG, JPG, WebP)</span>
              <input type="file" accept=".png,.jpg,.jpeg,.webp" onChange={handleLogoUpload} className="hidden" data-testid="ewi-logo-upload" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-8">
            <div>
              <FieldLabel>Primary Brand Color</FieldLabel>
              <div className="flex items-center gap-3">
                <input type="color" value={company.brand_colors[0]} onChange={e => setCompany(p => ({...p, brand_colors: [e.target.value, p.brand_colors[1]]}))} className="w-10 h-10 border-0 bg-transparent cursor-pointer" />
                <span className="text-sm text-[#a3a3a3]">{company.brand_colors[0]}</span>
              </div>
            </div>
            <div>
              <FieldLabel>Accent Brand Color</FieldLabel>
              <div className="flex items-center gap-3">
                <input type="color" value={company.brand_colors[1]} onChange={e => setCompany(p => ({...p, brand_colors: [p.brand_colors[0], e.target.value]}))} className="w-10 h-10 border-0 bg-transparent cursor-pointer" />
                <span className="text-sm text-[#a3a3a3]">{company.brand_colors[1]}</span>
              </div>
            </div>
          </div>
          <div>
            <FieldLabel>Company Tagline (Optional)</FieldLabel>
            <TextInput value={company.tagline} onChange={v => setCompany(p => ({...p, tagline: v}))} placeholder="e.g. Excellence in Execution" testId="ewi-tagline" />
          </div>
          <div>
            <FieldLabel>Leadership / HR Introduction (Optional)</FieldLabel>
            <TextArea value={company.leadership_intro} onChange={v => setCompany(p => ({...p, leadership_intro: v}))} placeholder="A brief message from leadership about the importance of professional appearance..." testId="ewi-leadership-intro" />
          </div>
        </div>
      );

      case 1: return (
        <div className="space-y-8 animate-fadeIn" data-testid="ewi-step-workforce">
          <div>
            <FieldLabel>Industry *</FieldLabel>
            <TextInput value={workforce.industry} onChange={v => setWorkforce(p => ({...p, industry: v}))} placeholder="e.g. Financial Services, Law, Technology" testId="ewi-industry" />
          </div>
          <div>
            <FieldLabel>Workplace Type</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {['Corporate Office', 'Hybrid', 'Client Site', 'Field Operations', 'Multi-Location'].map(opt => (
                <button key={opt} type="button" onClick={() => setWorkforce(p => ({...p, workplace_type: opt}))} className={OPTION_CLASSES(workforce.workplace_type === opt)}>
                  {opt}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>Client-Facing</FieldLabel>
            <div className="flex gap-2">
              <button type="button" onClick={() => setWorkforce(p => ({...p, client_facing: true}))} className={OPTION_CLASSES(workforce.client_facing)}>Yes</button>
              <button type="button" onClick={() => setWorkforce(p => ({...p, client_facing: false}))} className={OPTION_CLASSES(!workforce.client_facing)}>No</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8">
            <div>
              <FieldLabel>Geography / Region *</FieldLabel>
              <TextInput value={workforce.geography} onChange={v => setWorkforce(p => ({...p, geography: v}))} placeholder="e.g. North America, EMEA" testId="ewi-geography" />
            </div>
            <div>
              <FieldLabel>Climate</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {['temperate', 'tropical', 'cold', 'arid', 'mixed'].map(opt => (
                  <button key={opt} type="button" onClick={() => setWorkforce(p => ({...p, climate: opt}))} className={OPTION_CLASSES(workforce.climate === opt)}>
                    {opt.charAt(0).toUpperCase() + opt.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div>
            <FieldLabel>Formality Level</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {['business_formal', 'business_professional', 'business_casual', 'smart_casual'].map(opt => (
                <button key={opt} type="button" onClick={() => setWorkforce(p => ({...p, formality_level: opt}))} className={OPTION_CLASSES(workforce.formality_level === opt)}>
                  {opt.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </button>
              ))}
            </div>
          </div>
          <div>
            <FieldLabel>Leadership Expectations</FieldLabel>
            <TextInput value={workforce.leadership_expectations} onChange={v => setWorkforce(p => ({...p, leadership_expectations: v}))} placeholder="e.g. Highest standard of professional presentation at all times" testId="ewi-leadership-exp" />
          </div>
          <div>
            <FieldLabel>Employee Expectations</FieldLabel>
            <TextInput value={workforce.employee_expectations} onChange={v => setWorkforce(p => ({...p, employee_expectations: v}))} placeholder="e.g. Clean, professional attire aligned with department standards" testId="ewi-employee-exp" />
          </div>
          {access?.tier !== 'core' && (
            <div>
              <FieldLabel>Departments</FieldLabel>
              <div className="flex gap-2 mb-3">
                <input type="text" value={deptInput} onChange={e => setDeptInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addDepartment())} placeholder="Add department..." className="flex-1 bg-transparent border-b border-[#262626] px-0 py-3 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors text-sm" data-testid="ewi-dept-input" />
                <button type="button" onClick={addDepartment} className="text-xs text-[#C5A880] tracking-[0.1em] uppercase hover:text-[#A88D66]">Add</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {workforce.departments.map(dept => (
                  <span key={dept} className="flex items-center gap-2 px-3 py-1 border border-[#262626] text-sm text-[#a3a3a3]">
                    {dept}
                    <X className="w-3 h-3 cursor-pointer hover:text-[#C5A880]" onClick={() => removeDepartment(dept)} />
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      );

      case 2: return (
        <div className="space-y-2 animate-fadeIn" data-testid="ewi-step-appearance">
          <TriToggle label="Suits" value={appearance.suits} onChange={v => setAppearance(p => ({...p, suits: v}))} testId="ewi-suits" />
          <TriToggle label="Jackets / Blazers" value={appearance.jackets} onChange={v => setAppearance(p => ({...p, jackets: v}))} testId="ewi-jackets" />
          <TriToggle label="Ties" value={appearance.ties} onChange={v => setAppearance(p => ({...p, ties: v}))} testId="ewi-ties" />
          <TriToggle label="Dress Shirts" value={appearance.dress_shirts} onChange={v => setAppearance(p => ({...p, dress_shirts: v}))} testId="ewi-dress-shirts" />
          <TriToggle label="Polos" value={appearance.polos} onChange={v => setAppearance(p => ({...p, polos: v}))} testId="ewi-polos" />
          <TriToggle label="Knitwear" value={appearance.knitwear} onChange={v => setAppearance(p => ({...p, knitwear: v}))} testId="ewi-knitwear" />
          <TriToggle label="Chinos" value={appearance.chinos} onChange={v => setAppearance(p => ({...p, chinos: v}))} testId="ewi-chinos" />
          <TriToggle label="Denim" value={appearance.denim} onChange={v => setAppearance(p => ({...p, denim: v}))} testId="ewi-denim" />
          <TriToggle label="Sneakers" value={appearance.sneakers} onChange={v => setAppearance(p => ({...p, sneakers: v}))} testId="ewi-sneakers" />
          <TriToggle label="Loafers / Boots" value={appearance.loafers_boots} onChange={v => setAppearance(p => ({...p, loafers_boots: v}))} testId="ewi-loafers" />
          <TriToggle label="Company Logos on Attire" value={appearance.logos} onChange={v => setAppearance(p => ({...p, logos: v}))} testId="ewi-logos" />
          <div className="pt-6 space-y-6">
            <div>
              <FieldLabel>Approved Colors & Patterns</FieldLabel>
              <TextInput value={appearance.colors_patterns} onChange={v => setAppearance(p => ({...p, colors_patterns: v}))} placeholder="e.g. Navy, charcoal, subtle pinstripes" testId="ewi-colors-patterns" />
            </div>
            <div className="flex items-center justify-between py-3 border-b border-[#262626]/50">
              <span className="text-sm text-[#a3a3a3]">Casual Friday Policy</span>
              <button type="button" onClick={() => setAppearance(p => ({...p, casual_friday: !p.casual_friday}))} className={OPTION_CLASSES(appearance.casual_friday)} data-testid="ewi-casual-friday">
                {appearance.casual_friday ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <div className="flex items-center justify-between py-3 border-b border-[#262626]/50">
              <span className="text-sm text-[#a3a3a3]">Seasonal Flexibility</span>
              <button type="button" onClick={() => setAppearance(p => ({...p, seasonal_flexibility: !p.seasonal_flexibility}))} className={OPTION_CLASSES(appearance.seasonal_flexibility)}>
                {appearance.seasonal_flexibility ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <div>
              <FieldLabel>Travel / Event Standards</FieldLabel>
              <TextInput value={appearance.travel_standards} onChange={v => setAppearance(p => ({...p, travel_standards: v}))} placeholder="e.g. Maintain full business professional during client travel" testId="ewi-travel" />
            </div>
          </div>
        </div>
      );

      case 3: return (
        <div className="space-y-6 animate-fadeIn" data-testid="ewi-step-grooming">
          {[
            { key: 'facial_hair', label: 'Facial Hair', options: ['clean_shaven', 'neatly_trimmed', 'well_groomed', 'flexible'] },
            { key: 'hair_standards', label: 'Hair Standards', options: ['conservative', 'professional', 'clean_and_neat', 'flexible'] },
            { key: 'tattoos', label: 'Tattoos', options: ['not_permitted', 'covered', 'discreet', 'flexible'] },
            { key: 'piercings', label: 'Piercings', options: ['none', 'minimal', 'conservative', 'flexible'] },
            { key: 'fragrance', label: 'Fragrance', options: ['none', 'subtle', 'moderate', 'flexible'] },
            { key: 'fit_expectations', label: 'Fit & Tailoring', options: ['tailored', 'well_fitted', 'standard', 'flexible'] },
            { key: 'garment_condition', label: 'Garment Condition', options: ['impeccable', 'well_maintained', 'clean', 'flexible'] },
            { key: 'shoe_condition', label: 'Shoe Condition', options: ['polished', 'clean', 'well_maintained', 'flexible'] },
            { key: 'accessories', label: 'Accessories', options: ['classic_minimal', 'conservative', 'moderate', 'flexible'] },
          ].map(field => (
            <div key={field.key} className="border-b border-[#262626]/50 pb-4">
              <FieldLabel>{field.label}</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {field.options.map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setGrooming(p => ({...p, [field.key]: opt}))}
                    className={OPTION_CLASSES(grooming[field.key] === opt)}
                    data-testid={`ewi-grooming-${field.key}-${opt}`}
                  >
                    {opt.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      );

      case 4: return (
        <div className="space-y-8 animate-fadeIn" data-testid="ewi-step-roles">
          <p className="text-sm text-[#a3a3a3] leading-relaxed">
            Define specific appearance notes for each role category. {access?.tier === 'core' ? 'Your current edition supports basic role distinctions.' : 'Your edition supports expanded role-based standards.'}
          </p>
          {[
            { key: 'executives', label: 'Executives / C-Suite' },
            { key: 'sales', label: 'Sales / Business Development' },
            { key: 'client_facing', label: 'Client-Facing Roles' },
            { key: 'operations', label: 'Operations / Back Office' },
            ...(access?.tier !== 'core' ? [
              { key: 'hospitality', label: 'Hospitality / Reception' },
              { key: 'field_staff', label: 'Field Staff / External' },
            ] : []),
          ].map(role => (
            <div key={role.key}>
              <FieldLabel>{role.label}</FieldLabel>
              <TextArea
                value={roles[role.key]}
                onChange={v => setRoles(p => ({...p, [role.key]: v}))}
                placeholder={`Specific appearance expectations for ${role.label.toLowerCase()}...`}
                testId={`ewi-role-${role.key}`}
              />
            </div>
          ))}
        </div>
      );

      case 5: return (
        <div className="space-y-8 animate-fadeIn" data-testid="ewi-step-output">
          <div>
            <FieldLabel>Document Title</FieldLabel>
            <TextInput
              value={output.document_title}
              onChange={v => setOutput(p => ({...p, document_title: v}))}
              placeholder={`The EWI Code \u2014 ${company.company_name || 'Company Name'}`}
              testId="ewi-doc-title"
            />
          </div>
          <div className="space-y-4">
            <FieldLabel>Document Sections</FieldLabel>
            {[
              { key: 'include_cover_page', label: 'Cover Page' },
              { key: 'include_quick_reference', label: 'Quick Reference Summary' },
              { key: 'include_onboarding_insert', label: 'Onboarding Insert' },
              { key: 'include_enforcement_guide', label: 'Manager Enforcement Guide', gated: access?.tier === 'core' },
              { key: 'include_visual_mockups', label: 'Visual Mockups', desc: 'Premium dark-mode editorial wardrobe imagery' },
            ].map(item => (
              <div key={item.key} className="flex items-center justify-between py-3 border-b border-[#262626]/50">
                <div>
                  <span className={`text-sm ${item.gated ? 'text-[#525252]' : 'text-[#a3a3a3]'}`}>
                    {item.label}
                    {item.gated && <span className="ml-2 text-xs text-[#525252]">(Executive+ Edition)</span>}
                  </span>
                  {item.desc && <p className="text-xs text-[#525252] mt-1">{item.desc}</p>}
                </div>
                <button
                  type="button"
                  disabled={item.gated}
                  onClick={() => setOutput(p => ({...p, [item.key]: !p[item.key]}))}
                  className={`${item.gated ? 'opacity-30 cursor-not-allowed' : ''} ${OPTION_CLASSES(output[item.key])}`}
                  data-testid={`ewi-output-${item.key}`}
                >
                  {output[item.key] ? 'Included' : 'Excluded'}
                </button>
              </div>
            ))}
          </div>
        </div>
      );

      case 6: return (
        <div className="space-y-8 animate-fadeIn" data-testid="ewi-step-review">
          <div className="bg-[#121212] border border-[#262626] p-8">
            <h3 className="text-lg font-medium text-[#e5e5e5] mb-6" style={{ fontFamily: "'Cormorant Garamond', serif" }}>Configuration Summary</h3>
            <div className="space-y-4 text-sm">
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Company</span>
                <span className="text-[#e5e5e5]">{company.company_name || '\u2014'}</span>
              </div>
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Industry</span>
                <span className="text-[#e5e5e5]">{workforce.industry || '\u2014'}</span>
              </div>
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Geography</span>
                <span className="text-[#e5e5e5]">{workforce.geography || '\u2014'}</span>
              </div>
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Formality</span>
                <span className="text-[#e5e5e5]">{workforce.formality_level.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
              </div>
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Edition</span>
                <span className="text-[#C5A880]">{access?.tier_name}</span>
              </div>
              <div className="flex justify-between border-b border-[#262626]/50 pb-3">
                <span className="text-[#a3a3a3]">Revisions Available</span>
                <span className="text-[#e5e5e5]">{access?.max_revisions}</span>
              </div>
              <div className="flex justify-between pb-3">
                <span className="text-[#a3a3a3]">Visual Mockups</span>
                <span className={output.include_visual_mockups ? 'text-[#C5A880]' : 'text-[#525252]'}>{output.include_visual_mockups ? 'Included' : 'Excluded'}</span>
              </div>
            </div>
          </div>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full bg-[#C5A880] text-[#0a0a0a] py-5 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300 flex items-center justify-center gap-3"
            data-testid="ewi-generate-btn"
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Generating Your Document...
              </>
            ) : (
              'Generate The EWI Code\u2122'
            )}
          </button>
          {generating && (
            <p className="text-xs text-[#525252] text-center">
              {output.include_visual_mockups
                ? 'Generating document and visual mockups. This may take up to 2 minutes. Please do not close this page.'
                : 'This may take up to 60 seconds. Please do not close this page.'}
            </p>
          )}
        </div>
      );

      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]" style={{ fontFamily: "'Manrope', sans-serif" }}>
      {/* Top Bar */}
      <div className="fixed top-0 w-full z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-6 md:px-12 h-16 flex items-center justify-between">
          <button onClick={() => navigate('/ewi-code')} className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#C5A880] transition-colors text-sm" data-testid="ewi-builder-back">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-xs tracking-[0.2em] uppercase text-[#C5A880]">The EWI Code&#8482;</span>
          <span className="text-xs text-[#525252]">Step {step + 1} of 7</span>
        </div>
      </div>

      <div className="pt-16 flex">
        {/* Sidebar Steps */}
        <aside className="hidden lg:block w-72 border-r border-[#262626] min-h-screen pt-8 px-6 fixed left-0 top-16">
          <nav className="space-y-1">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                onClick={() => setStep(i)}
                className={`w-full text-left px-4 py-3 flex items-center gap-4 transition-all duration-300 ${
                  i === step ? 'bg-[#1a1a1a] border-l-2 border-[#C5A880]' : 'hover:bg-[#121212] border-l-2 border-transparent'
                }`}
                data-testid={`ewi-step-nav-${s.key}`}
              >
                <span className={`text-xs font-medium ${i === step ? 'text-[#C5A880]' : 'text-[#525252]'}`}>{s.num}</span>
                <span className={`text-sm ${i === step ? 'text-[#e5e5e5]' : 'text-[#a3a3a3]'}`}>{s.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 lg:ml-72 py-12 px-6 md:px-12 lg:px-20 max-w-4xl">
          <div className="mb-12">
            <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-4">Step {STEPS[step].num}</p>
            <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              {STEPS[step].label}
            </h2>
          </div>

          {renderStep()}

          {/* Navigation */}
          {step < 6 && (
            <div className="flex items-center justify-between mt-16 pt-8 border-t border-[#262626]">
              <button
                onClick={() => setStep(Math.max(0, step - 1))}
                disabled={step === 0}
                className={`flex items-center gap-2 text-sm ${step === 0 ? 'text-[#525252] cursor-not-allowed' : 'text-[#a3a3a3] hover:text-[#e5e5e5]'} transition-colors`}
                data-testid="ewi-step-prev"
              >
                <ArrowLeft className="w-4 h-4" /> Previous
              </button>
              <button
                onClick={() => setStep(Math.min(6, step + 1))}
                disabled={!canProceed()}
                className={`flex items-center gap-2 px-8 py-3 text-sm tracking-[0.1em] uppercase transition-all duration-300 ${
                  canProceed()
                    ? 'bg-[#C5A880] text-[#0a0a0a] hover:bg-[#A88D66]'
                    : 'bg-[#262626] text-[#525252] cursor-not-allowed'
                }`}
                data-testid="ewi-step-next"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Mobile Steps */}
          <div className="lg:hidden flex gap-1 mt-8 justify-center">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-1 w-8 transition-colors ${i === step ? 'bg-[#C5A880]' : i < step ? 'bg-[#C5A880]/30' : 'bg-[#262626]'}`} />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
