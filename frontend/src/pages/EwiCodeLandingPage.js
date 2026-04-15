import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { ArrowRight, Check, Shield, FileText, Users, Building2, ChevronRight, Sparkles, Mail, Send, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const TIERS = [
  {
    key: 'core',
    name: 'The EWI Code\u2122',
    price: '$6,500',
    priceNum: 6500,
    tag: 'Core Offering',
    features: [
      'Full custom company-branded appearance guide',
      'Role-based variations (basic)',
      'Premium PDF output',
      'Quick reference summary page',
      'Onboarding insert',
      'Up to 2 revisions',
      'Save and regenerate functionality',
    ],
  },
  {
    key: 'executive',
    name: 'The EWI Code\u2122',
    edition: 'Executive Edition',
    price: '$9,500',
    priceNum: 9500,
    tag: 'Most Popular',
    features: [
      'Everything in Core, plus:',
      'Expanded role-based standards (leadership vs staff)',
      'Executive-specific appearance addendum',
      'Manager enforcement guide',
      'Enhanced customization inputs',
      'Multiple export formats (PDF + structured text)',
      'Priority generation speed',
      'Up to 3 revisions',
    ],
  },
];

export default function EwiCodeLandingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [contactForm, setContactForm] = useState({ full_name: '', company: '', email: '', message: '' });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    if (user) {
      api.get('/api/ewi-code/access').then(res => setAccess(res.data)).catch(() => {});
    }
  }, [user]);

  const handleSelectTier = async (tierKey) => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (access?.has_access) {
      navigate('/ewi-code/builder');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/api/ewi-code/checkout', {
        tier: tierKey,
        origin_url: window.location.origin,
      });
      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      console.error('Checkout error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactForm.full_name || !contactForm.email || !contactForm.message) {
      toast.error('Please complete all required fields.');
      return;
    }
    setContactSubmitting(true);
    try {
      await api.post('/api/ewi-code/contact', contactForm);
      setContactSent(true);
      setContactForm({ full_name: '', company: '', email: '', message: '' });
    } catch {
      toast.error('Unable to send inquiry. Please try again.');
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]" style={{ fontFamily: "'Manrope', sans-serif" }}>
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-[#262626]" data-testid="ewi-code-nav">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-24 h-16 flex items-center justify-between">
          <Link to="/" className="text-xs tracking-[0.2em] uppercase text-[#a3a3a3] hover:text-[#C5A880] transition-colors">
            EWI
          </Link>
          <div className="flex items-center gap-6">
            {access?.has_access && (
              <Link to="/ewi-code/dashboard" className="text-xs tracking-[0.15em] uppercase text-[#a3a3a3] hover:text-[#C5A880] transition-colors" data-testid="ewi-code-dashboard-link">
                My Guides
              </Link>
            )}
            {user ? (
              <Link to="/dashboard" className="text-xs tracking-[0.15em] uppercase text-[#a3a3a3] hover:text-[#e5e5e5] transition-colors">
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className="text-xs tracking-[0.15em] uppercase text-[#a3a3a3] hover:text-[#e5e5e5] transition-colors">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-40 pb-32 px-6 md:px-12 lg:px-24" data-testid="ewi-code-hero">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 0%, #1a1a1a 0%, #0a0a0a 70%)' }} />
        <div className="relative max-w-5xl mx-auto text-center">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-8">
            A Premium Enterprise Offering by Executive Wardrobe Intelligence
          </p>
          <h1 className="text-5xl md:text-6xl lg:text-7xl tracking-tighter leading-none font-medium mb-8" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            The EWI Code&#8482;
          </h1>
          <p className="text-lg md:text-xl text-[#a3a3a3] max-w-2xl mx-auto leading-relaxed mb-4">
            A company-issued appearance standard. Not a template. Not a tool. An institutional-grade corporate appearance doctrine built for the world's most discerning organizations.
          </p>
          <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
              className="bg-[#C5A880] text-[#0a0a0a] px-10 py-4 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300"
              data-testid="ewi-code-view-editions-btn"
            >
              View Editions
              <ArrowRight className="inline ml-3 w-4 h-4" />
            </button>
            {access?.has_access && (
              <button
                onClick={() => navigate('/ewi-code/builder')}
                className="border border-[#262626] bg-transparent text-[#e5e5e5] px-10 py-4 text-sm tracking-[0.15em] uppercase hover:bg-[#1a1a1a] transition-all duration-300"
                data-testid="ewi-code-open-builder-btn"
              >
                Open Builder
              </button>
            )}
          </div>
        </div>
      </section>

      {/* What It Is */}
      <section className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">The Doctrine</p>
          <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium mb-16" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Your organization's appearance standard,<br />codified and delivered.
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#262626]">
            {[
              { icon: Shield, title: 'Institutional Standard', desc: 'A company-branded internal policy asset that defines professional appearance across every role and department.' },
              { icon: FileText, title: 'Premium Deliverable', desc: 'An executive-grade document suitable for onboarding, printing, and enterprise-wide distribution.' },
              { icon: Users, title: 'Brand Consistency', desc: 'Role-based variations ensure every team member represents the organization with precision and authority.' },
            ].map((item, i) => (
              <div key={i} className="bg-[#0a0a0a] p-10 md:p-14">
                <item.icon className="w-6 h-6 text-[#C5A880] mb-6" strokeWidth={1.5} />
                <h3 className="text-lg font-medium text-[#e5e5e5] mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  {item.title}
                </h3>
                <p className="text-sm text-[#a3a3a3] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What's Included */}
      <section className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">Document Structure</p>
          <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium mb-16" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Every detail, addressed.
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              'Cover Page', 'Introduction & Philosophy', 'Approved Attire', 'Prohibited Attire',
              'Grooming Standards', 'Fit & Tailoring', 'Footwear Guidance', 'Accessories Guidance',
              'Color & Pattern Rules', 'Role-Based Variations', 'Seasonal Guidance', 'Travel Standards',
              'Quick Reference Card', 'Manager Enforcement Guide', 'Onboarding Insert', 'Closing Statement',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3 py-3">
                <ChevronRight className="w-4 h-4 text-[#C5A880] mt-0.5 flex-shrink-0" />
                <span className="text-sm text-[#a3a3a3]">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing — Core & Executive */}
      <section id="pricing" className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]" data-testid="ewi-code-pricing">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-20">
            <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">Editions</p>
            <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Select Your Edition
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[#262626] mb-0">
            {TIERS.map((tier, index) => (
              <div
                key={tier.key}
                className={`bg-[#121212] p-10 md:p-12 flex flex-col ${index === 1 ? 'ring-1 ring-[#C5A880]/30' : ''}`}
                data-testid={`ewi-code-tier-${tier.key}`}
              >
                <div className="mb-8">
                  <span className="text-xs tracking-[0.2em] uppercase text-[#C5A880]">{tier.tag}</span>
                </div>
                <h3 className="text-2xl font-medium mb-1" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  {tier.name}
                </h3>
                {tier.edition && (
                  <p className="text-sm text-[#a3a3a3] mb-6">{tier.edition}</p>
                )}
                {!tier.edition && <div className="mb-6" />}
                <div className="mb-8">
                  <span className="text-4xl font-medium text-[#e5e5e5]" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                    {tier.price}
                  </span>
                  <span className="text-sm text-[#a3a3a3] ml-2">one-time</span>
                </div>
                <ul className="space-y-3 mb-10 flex-1">
                  {tier.features.map((feature, fi) => (
                    <li key={fi} className="flex items-start gap-3">
                      {fi === 0 && tier.key !== 'core' ? (
                        <Sparkles className="w-4 h-4 text-[#C5A880] mt-0.5 flex-shrink-0" />
                      ) : (
                        <Check className="w-4 h-4 text-[#C5A880] mt-0.5 flex-shrink-0" />
                      )}
                      <span className={`text-sm ${fi === 0 && tier.key !== 'core' ? 'text-[#C5A880]' : 'text-[#a3a3a3]'}`}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleSelectTier(tier.key)}
                  disabled={loading}
                  className={`w-full py-4 text-sm tracking-[0.15em] uppercase font-semibold transition-all duration-300 ${
                    index === 1
                      ? 'bg-[#C5A880] text-[#0a0a0a] hover:bg-[#A88D66]'
                      : 'border border-[#262626] text-[#e5e5e5] hover:bg-[#1a1a1a]'
                  }`}
                  data-testid={`ewi-code-select-${tier.key}-btn`}
                >
                  {access?.has_access ? 'Open Builder' : loading ? 'Processing...' : 'Select Edition'}
                </button>
              </div>
            ))}
          </div>

          {/* Enterprise Protocol Licensing */}
          <div className="bg-[#121212] border border-[#262626] mt-px p-10 md:p-16 text-center" data-testid="ewi-code-tier-institutional">
            <span className="text-xs tracking-[0.2em] uppercase text-[#C5A880] block mb-8">Enterprise</span>
            <h3 className="text-2xl md:text-3xl font-medium mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Enterprise Protocol Licensing
            </h3>
            <div className="w-12 h-px bg-[#C5A880]/40 mx-auto my-8" />
            <p className="text-sm text-[#a3a3a3] leading-relaxed max-w-xl mx-auto mb-10">
              Designed for institutions seeking to implement a fully customized, company-branded executive presentation standard. Each engagement is tailored to the organization's structure, culture, and leadership requirements.
            </p>
            <button
              onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })}
              className="bg-[#C5A880] text-[#0a0a0a] px-10 py-4 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300"
              data-testid="ewi-code-request-briefing-btn"
            >
              Request Private Briefing
            </button>
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-20">
            <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">Process</p>
            <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              How It Works
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            {[
              { step: '01', title: 'Select', desc: 'Choose your edition based on organizational complexity.' },
              { step: '02', title: 'Configure', desc: 'Define your company identity, workforce context, and standards.' },
              { step: '03', title: 'Generate', desc: 'Our engine produces your institutional appearance doctrine.' },
              { step: '04', title: 'Deploy', desc: 'Download, distribute, and integrate into your onboarding.' },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <span className="text-3xl font-medium text-[#C5A880]/30 block mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  {item.step}
                </span>
                <h3 className="text-lg font-medium text-[#e5e5e5] mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  {item.title}
                </h3>
                <p className="text-sm text-[#a3a3a3] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]">
        <div className="max-w-3xl mx-auto text-center">
          <Building2 className="w-8 h-8 text-[#C5A880] mx-auto mb-8" strokeWidth={1} />
          <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium mb-6" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Elevate Your Organization's Image Standard
          </h2>
          <p className="text-[#a3a3a3] mb-10 leading-relaxed">
            The EWI Code&#8482; transforms how your organization presents itself. From the boardroom to the field, every team member aligned under one institutional standard.
          </p>
          <button
            onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
            className="bg-[#C5A880] text-[#0a0a0a] px-12 py-4 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300"
            data-testid="ewi-code-cta-btn"
          >
            Begin Now
          </button>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-24 md:py-32 px-6 md:px-12 lg:px-24 border-t border-[#262626]" data-testid="ewi-code-contact">
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6">Inquiries</p>
          <h2 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium mb-6" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Contact
          </h2>
          <p className="text-sm text-[#a3a3a3] leading-relaxed mb-4">
            For institutional inquiries, partnerships, or general questions, contact us directly.
          </p>
          <a
            href="mailto:inquiries@execwardrobeintel.com"
            className="inline-flex items-center gap-2 text-[#C5A880] hover:text-[#A88D66] transition-colors text-sm tracking-wide mb-16"
            data-testid="ewi-code-contact-email"
          >
            <Mail className="w-4 h-4" />
            inquiries@execwardrobeintel.com
          </a>

          {/* Contact Form */}
          {contactSent ? (
            <div className="bg-[#121212] border border-[#262626] p-12 text-center" data-testid="ewi-code-contact-confirmation">
              <div className="w-12 h-px bg-[#C5A880]/40 mx-auto mb-8" />
              <p className="text-sm text-[#a3a3a3] leading-relaxed">
                Your inquiry has been received. Our team will respond promptly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="text-left space-y-8" data-testid="ewi-code-contact-form">
              <div>
                <label className="block text-xs tracking-[0.1em] uppercase text-[#a3a3a3] mb-3">
                  Full Name <span className="text-[#C5A880]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.full_name}
                  onChange={e => setContactForm(p => ({ ...p, full_name: e.target.value }))}
                  className="w-full bg-transparent border-b border-[#262626] px-0 py-3 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm"
                  placeholder="Your full name"
                  data-testid="ewi-contact-name"
                />
              </div>
              <div>
                <label className="block text-xs tracking-[0.1em] uppercase text-[#a3a3a3] mb-3">
                  Company
                </label>
                <input
                  type="text"
                  value={contactForm.company}
                  onChange={e => setContactForm(p => ({ ...p, company: e.target.value }))}
                  className="w-full bg-transparent border-b border-[#262626] px-0 py-3 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm"
                  placeholder="Organization name (optional)"
                  data-testid="ewi-contact-company"
                />
              </div>
              <div>
                <label className="block text-xs tracking-[0.1em] uppercase text-[#a3a3a3] mb-3">
                  Email <span className="text-[#C5A880]">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={e => setContactForm(p => ({ ...p, email: e.target.value }))}
                  className="w-full bg-transparent border-b border-[#262626] px-0 py-3 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm"
                  placeholder="Your email address"
                  data-testid="ewi-contact-email-input"
                />
              </div>
              <div>
                <label className="block text-xs tracking-[0.1em] uppercase text-[#a3a3a3] mb-3">
                  Message <span className="text-[#C5A880]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={contactForm.message}
                  onChange={e => setContactForm(p => ({ ...p, message: e.target.value }))}
                  className="w-full bg-transparent border border-[#262626] p-4 text-[#e5e5e5] placeholder-[#525252] focus:border-[#C5A880] focus:outline-none transition-colors duration-300 text-sm resize-none"
                  placeholder="How can we assist you?"
                  data-testid="ewi-contact-message"
                />
              </div>
              <div className="text-center pt-4">
                <button
                  type="submit"
                  disabled={contactSubmitting}
                  className="bg-[#C5A880] text-[#0a0a0a] px-10 py-4 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors duration-300 inline-flex items-center gap-3"
                  data-testid="ewi-contact-submit-btn"
                >
                  {contactSubmitting ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</>
                  ) : (
                    <><Send className="w-4 h-4" /> Send Inquiry</>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 md:px-12 lg:px-24 border-t border-[#262626]">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <p className="text-xs text-[#525252]">Executive Wardrobe Intelligence</p>
          <p className="text-xs text-[#525252]">The EWI Code&#8482;</p>
        </div>
      </footer>
    </div>
  );
}
