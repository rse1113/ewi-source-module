import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowRight, Briefcase, Sparkles, Shield, Download } from 'lucide-react';

const LandingPage = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Navigation */}
      <nav className="glass-header fixed top-0 left-0 right-0 z-50" data-testid="landing-nav">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img 
              src="/ewi-logo.png" 
              alt="EWI" 
              className="h-10 w-10 object-contain opacity-90"
            />
            <div className="hidden sm:block">
              <span className="text-[#737373] text-xs uppercase tracking-widest">Executive Wardrobe Intelligence</span>
            </div>
          </Link>
          <div className="flex items-center gap-4">
            {user ? (
              <Link to="/dashboard" className="luxury-button-primary flex items-center gap-2" data-testid="dashboard-link">
                Dashboard <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/pricing" className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors text-sm" data-testid="nav-pricing">
                  Pricing
                </Link>
                <Link to="/login" className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors text-sm" data-testid="nav-login">
                  Sign In
                </Link>
                <Link to="/register" className="luxury-button-primary flex items-center gap-2 text-sm" data-testid="nav-register">
                  Get Started <ArrowRight size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6" data-testid="hero-section">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div className="animate-fade-in">
              <img 
                src="/ewi-logo.png" 
                alt="EWI Logo" 
                className="h-20 w-20 object-contain opacity-80 mb-8"
              />
              <h2 className="font-outfit text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-[#f5f5f5] leading-tight mb-6">
                The $50,000 Wardrobe Consultant
                <span className="text-[#737373]">—</span>
                <br />
                <span className="text-[#a3a3a3]">Distilled Into Software</span>
              </h2>
              <p className="text-[#737373] text-lg mb-8 max-w-xl leading-relaxed">
                AI-powered wardrobe systems for law partners, managing directors, and C-suite executives. 
                Timeless authority. Effortless precision.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link 
                  to={user ? "/wardrobe-generator" : "/register"} 
                  className="luxury-button-primary flex items-center gap-2"
                  data-testid="hero-cta"
                >
                  Generate Your System <ArrowRight size={18} />
                </Link>
                <Link 
                  to={user ? "/outfit-generator" : "/register"} 
                  className="luxury-button-secondary flex items-center gap-2"
                  data-testid="hero-secondary-cta"
                >
                  Daily Outfit Engine
                </Link>
              </div>
            </div>
            <div className="relative animate-fade-in-delay-2">
              <div className="aspect-[4/5] rounded-sm overflow-hidden border border-[#262626]">
                <img 
                  src="/hero-image.jpeg"
                  alt="Executive professional"
                  className="w-full h-full object-cover opacity-80"
                />
              </div>
              <div className="absolute -bottom-6 -left-6 bg-[#141414] border border-[#262626] p-6 max-w-xs">
                <p className="text-[#a3a3a3] text-sm italic">
                  "Simplicity over variety. Authority through restraint."
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-6 border-t border-[#262626]" data-testid="features-section">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-[#737373] text-sm uppercase tracking-widest mb-4">Core Systems</p>
            <h3 className="font-outfit text-3xl font-light text-[#f5f5f5]">
              Institutional-Grade Wardrobe Intelligence
            </h3>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Briefcase,
                title: "Wardrobe System",
                description: "Complete 30-piece executive wardrobes tailored to your industry and seniority"
              },
              {
                icon: Sparkles,
                title: "Outfit Engine",
                description: "Daily outfit generation based on occasion, weather, and formality requirements"
              },
              {
                icon: Shield,
                title: "EWI Protocol",
                description: "Executive presence principles embedded in every recommendation"
              },
              {
                icon: Download,
                title: "PDF Guides",
                description: "Luxury-grade downloadable wardrobe documents for reference"
              }
            ].map((feature) => (
              <div 
                key={feature.title} 
                className="luxury-card hover:border-[#404040] transition-all duration-300 animate-fade-in"
                data-testid={`feature-card-${feature.title.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <feature.icon className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                <h4 className="font-outfit text-lg font-light text-[#f5f5f5] mb-2">{feature.title}</h4>
                <p className="text-[#737373] text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Target Industries */}
      <section className="py-20 px-6 border-t border-[#262626]" data-testid="industries-section">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-[#737373] text-sm uppercase tracking-widest mb-4">Built For</p>
              <h3 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-8">
                High-Stakes Professionals
              </h3>
              <div className="space-y-4">
                {[
                  { title: "Law", desc: "Partners, Senior Associates, General Counsel" },
                  { title: "Finance", desc: "Managing Directors, VPs, Portfolio Managers" },
                  { title: "Consulting", desc: "Partners, Principals, Engagement Managers" },
                  { title: "Corporate", desc: "C-Suite Executives, Board Members" }
                ].map((industry) => (
                  <div key={industry.title} className="flex items-start gap-4 py-4 border-b border-[#262626]">
                    <div className="w-24 text-[#a3a3a3] text-sm uppercase tracking-wider">{industry.title}</div>
                    <div className="text-[#737373] text-sm">{industry.desc}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 items-stretch">
              <div className="aspect-[3/4] rounded-sm overflow-hidden border border-[#262626]">
                <img 
                  src="/industry-left.jpeg"
                  alt="Executive style"
                  className="w-full h-full object-cover opacity-70"
                />
              </div>
              <div className="aspect-[3/4] rounded-sm overflow-hidden border border-[#262626]">
                <img 
                  src="/industry-right.jpeg"
                  alt="Professional attire"
                  className="w-full h-full object-cover opacity-70"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The EWI Code */}
      <section className="py-20 px-6 border-t border-[#262626]" data-testid="ewi-code-section">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-6" style={{ fontFamily: "'Manrope', sans-serif" }}>Enterprise Offering</p>
          <h3 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            The EWI Code&#8482;
          </h3>
          <p className="text-[#737373] mb-10 max-w-xl mx-auto leading-relaxed">
            A company-issued appearance doctrine for organizations that demand institutional-grade standards. Custom-branded, role-specific, and built for enterprise distribution.
          </p>
          <Link
            to="/ewi-code"
            className="inline-flex items-center gap-3 border border-[#C5A880] text-[#C5A880] px-10 py-4 text-sm uppercase tracking-widest hover:bg-[#C5A880] hover:text-[#0a0a0a] transition-all duration-300"
            data-testid="landing-ewi-code-link"
          >
            Explore The EWI Code&#8482; <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 border-t border-[#262626]" data-testid="cta-section">
        <div className="max-w-3xl mx-auto text-center">
          <h3 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-6">
            Elevate Your Executive Presence
          </h3>
          <p className="text-[#737373] mb-8">
            Join professionals who have optimized their wardrobe for authority and credibility.
          </p>
          <Link 
            to={user ? "/dashboard" : "/register"} 
            className="luxury-button-primary inline-flex items-center gap-2"
            data-testid="footer-cta"
          >
            {user ? 'Go to Dashboard' : 'Get Started'} <ArrowRight size={18} />
          </Link>
          {!user && (
            <Link 
              to="/pricing"
              className="luxury-button-secondary inline-flex items-center gap-2 ml-4"
              data-testid="footer-pricing-cta"
            >
              View Plans
            </Link>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 border-t border-[#262626]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <img 
                src="/ewi-logo.png" 
                alt="EWI" 
                className="h-12 w-12 object-contain opacity-70"
              />
              <div>
                <p className="text-[#a3a3a3] text-sm font-medium">Executive Wardrobe Intelligence</p>
                <p className="text-[#737373] text-xs">Institutional-Grade Style Systems</p>
              </div>
            </div>
            <p className="text-[#737373] text-sm">© 2025 EWI. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
