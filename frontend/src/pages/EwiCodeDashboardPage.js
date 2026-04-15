import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { Plus, FileText, Trash2, Copy, ChevronRight, Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

export default function EwiCodeDashboardPage() {
  const navigate = useNavigate();
  const [guides, setGuides] = useState([]);
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [guidesRes, accessRes] = await Promise.all([
        api.get('/api/ewi-code/guides'),
        api.get('/api/ewi-code/access'),
      ]);
      setGuides(guidesRes.data);
      setAccess(accessRes.data);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this guide? This cannot be undone.')) return;
    try {
      await api.delete(`/api/ewi-code/guides/${id}`);
      setGuides(prev => prev.filter(g => g.id !== id));
      toast.success('Guide deleted');
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const res = await api.post(`/api/ewi-code/guides/${id}/duplicate`);
      toast.success('Guide duplicated');
      fetchData();
    } catch {
      toast.error('Duplication failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#C5A880] animate-spin" />
      </div>
    );
  }

  if (!access?.has_access) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6" style={{ fontFamily: "'Manrope', sans-serif" }}>
        <div className="text-center">
          <h1 className="text-3xl font-medium text-[#e5e5e5] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Access Required
          </h1>
          <p className="text-[#a3a3a3] mb-8">Purchase an edition of The EWI Code&#8482; to access this area.</p>
          <button
            onClick={() => navigate('/ewi-code')}
            className="bg-[#C5A880] text-[#0a0a0a] px-8 py-3 text-sm tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors"
          >
            View Editions
          </button>
        </div>
      </div>
    );
  }

  const tierLabel = {
    core: 'Core',
    executive: 'Executive Edition',
    institutional: 'Institutional Edition',
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e5e5e5]" style={{ fontFamily: "'Manrope', sans-serif" }} data-testid="ewi-code-dashboard">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-6 md:px-12 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/ewi-code" className="flex items-center gap-2 text-[#a3a3a3] hover:text-[#C5A880] transition-colors text-sm">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <span className="text-xs tracking-[0.2em] uppercase text-[#C5A880]">The EWI Code&#8482;</span>
          </div>
          <Link to="/dashboard" className="text-xs tracking-[0.15em] uppercase text-[#a3a3a3] hover:text-[#e5e5e5] transition-colors">
            Main Dashboard
          </Link>
        </div>
      </nav>

      <div className="pt-28 pb-20 px-6 md:px-12 lg:px-24 max-w-5xl mx-auto">
        <div className="flex items-end justify-between mb-16">
          <div>
            <p className="text-xs tracking-[0.3em] uppercase text-[#C5A880] mb-4">Your Documents</p>
            <h1 className="text-3xl md:text-4xl tracking-tight leading-snug font-medium" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Saved Guides
            </h1>
          </div>
          <button
            onClick={() => navigate('/ewi-code/builder')}
            className="flex items-center gap-2 bg-[#C5A880] text-[#0a0a0a] px-6 py-3 text-xs tracking-[0.1em] uppercase font-semibold hover:bg-[#A88D66] transition-colors"
            data-testid="ewi-new-guide-btn"
          >
            <Plus className="w-4 h-4" /> New Guide
          </button>
        </div>

        {/* Access Info */}
        <div className="bg-[#121212] border border-[#262626] p-6 mb-12 flex items-center justify-between">
          <div>
            <span className="text-xs tracking-[0.15em] uppercase text-[#C5A880]">{access.tier_name}</span>
            <p className="text-sm text-[#a3a3a3] mt-1">Purchased {new Date(access.purchased_at).toLocaleDateString()}</p>
          </div>
          <div className="text-right">
            <span className="text-sm text-[#a3a3a3]">{guides.length} guide{guides.length !== 1 ? 's' : ''} created</span>
          </div>
        </div>

        {/* Guide List */}
        {guides.length === 0 ? (
          <div className="text-center py-20 border border-[#262626] bg-[#121212]">
            <FileText className="w-8 h-8 text-[#525252] mx-auto mb-4" />
            <p className="text-[#a3a3a3] mb-6">No guides created yet</p>
            <button
              onClick={() => navigate('/ewi-code/builder')}
              className="bg-[#C5A880] text-[#0a0a0a] px-8 py-3 text-xs tracking-[0.15em] uppercase font-semibold hover:bg-[#A88D66] transition-colors"
            >
              Create Your First Guide
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {guides.map(guide => (
              <div
                key={guide.id}
                className="bg-[#121212] border border-[#262626] p-6 flex items-center justify-between group hover:border-[#C5A880]/20 transition-all duration-300"
                data-testid={`ewi-guide-${guide.id}`}
              >
                <div className="flex items-center gap-6 flex-1 cursor-pointer" onClick={() => navigate(`/ewi-code/preview/${guide.id}`)}>
                  <FileText className="w-5 h-5 text-[#C5A880]" strokeWidth={1.5} />
                  <div>
                    <h3 className="text-sm font-medium text-[#e5e5e5]">{guide.company_name}</h3>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-[#C5A880]">{tierLabel[guide.tier] || guide.tier}</span>
                      <span className="text-xs text-[#525252]">&middot;</span>
                      <span className="text-xs text-[#525252]">Rev {guide.revision_number}/{guide.max_revisions}</span>
                      <span className="text-xs text-[#525252]">&middot;</span>
                      <span className="text-xs text-[#525252]">{new Date(guide.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleDuplicate(guide.id)} className="p-2 text-[#a3a3a3] hover:text-[#C5A880] transition-colors" title="Duplicate" data-testid={`ewi-dup-${guide.id}`}>
                    <Copy className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(guide.id)} className="p-2 text-[#a3a3a3] hover:text-red-400 transition-colors" title="Delete" data-testid={`ewi-del-${guide.id}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => navigate(`/ewi-code/preview/${guide.id}`)} className="p-2 text-[#a3a3a3] hover:text-[#C5A880] transition-colors" title="View">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
