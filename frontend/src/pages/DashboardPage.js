import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { 
  Plus, FileText, Shirt, LogOut, User, ArrowRight, 
  Calendar, Trash2, ChevronRight, Briefcase, Clock
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const DashboardPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [guides, setGuides] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [guidesRes, outfitsRes] = await Promise.all([
        axios.get(`${API_URL}/api/wardrobe/guides`, { withCredentials: true }),
        axios.get(`${API_URL}/api/outfit/history`, { withCredentials: true })
      ]);
      setGuides(guidesRes.data);
      setOutfits(outfitsRes.data);
    } catch (err) {
      console.error('Failed to fetch data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const deleteGuide = async (id) => {
    if (!window.confirm('Delete this wardrobe guide?')) return;
    try {
      await axios.delete(`${API_URL}/api/wardrobe/guides/${id}`, { withCredentials: true });
      setGuides(guides.filter(g => g.id !== id));
    } catch (err) {
      console.error('Failed to delete', err);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <header className="glass-header sticky top-0 z-50" data-testid="dashboard-header">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <h1 className="font-outfit text-xl font-light tracking-tight text-[#f5f5f5]">EWI</h1>
          </Link>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-[#a3a3a3]">
              <User size={16} />
              <span className="text-sm">{user?.name}</span>
            </div>
            <button 
              onClick={handleLogout}
              className="text-[#737373] hover:text-[#f5f5f5] transition-colors"
              data-testid="logout-btn"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Welcome */}
        <div className="mb-12 animate-fade-in" data-testid="welcome-section">
          <h2 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-2">
            Welcome back, {user?.name?.split(' ')[0]}
          </h2>
          <p className="text-[#737373]">Your executive wardrobe intelligence dashboard</p>
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <Link 
            to="/wardrobe-generator"
            className="luxury-card hover:border-[#404040] transition-all duration-300 group"
            data-testid="quick-action-wardrobe"
          >
            <div className="flex items-start justify-between">
              <div>
                <FileText className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                <h3 className="font-outfit text-xl font-light text-[#f5f5f5] mb-2">
                  Generate Wardrobe System
                </h3>
                <p className="text-[#737373] text-sm">
                  Create a comprehensive 30-piece executive wardrobe guide
                </p>
              </div>
              <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
            </div>
          </Link>

          <Link 
            to="/outfit-generator"
            className="luxury-card hover:border-[#404040] transition-all duration-300 group"
            data-testid="quick-action-outfit"
          >
            <div className="flex items-start justify-between">
              <div>
                <Shirt className="text-[#a3a3a3] mb-4" size={24} strokeWidth={1} />
                <h3 className="font-outfit text-xl font-light text-[#f5f5f5] mb-2">
                  Daily Outfit Engine
                </h3>
                <p className="text-[#737373] text-sm">
                  Generate complete outfit recommendations for any occasion
                </p>
              </div>
              <ArrowRight className="text-[#737373] group-hover:text-[#f5f5f5] group-hover:translate-x-1 transition-all" size={20} />
            </div>
          </Link>
        </div>

        {/* Content Grid */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Wardrobe Guides */}
          <div data-testid="guides-section">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">Wardrobe Guides</h3>
              <Link 
                to="/wardrobe-generator" 
                className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              >
                <Plus size={16} /> New Guide
              </Link>
            </div>
            
            {loading ? (
              <div className="luxury-card">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-[#262626] rounded w-3/4"></div>
                  <div className="h-4 bg-[#262626] rounded w-1/2"></div>
                </div>
              </div>
            ) : guides.length === 0 ? (
              <div className="luxury-card text-center py-12">
                <FileText className="text-[#737373] mx-auto mb-4" size={32} strokeWidth={1} />
                <p className="text-[#737373]">No wardrobe guides yet</p>
                <Link to="/wardrobe-generator" className="text-[#e5e5e5] hover:text-white text-sm mt-2 inline-block">
                  Create your first guide
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {guides.slice(0, 5).map((guide) => (
                  <div 
                    key={guide.id} 
                    className="luxury-card hover:border-[#404040] transition-all duration-300"
                    data-testid={`guide-card-${guide.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Briefcase size={14} className="text-[#737373]" />
                          <span className="text-[#a3a3a3] text-sm capitalize">
                            {guide.input_data.industry} · {guide.input_data.seniority_level}
                          </span>
                        </div>
                        <p className="text-[#f5f5f5] text-sm mb-1">
                          {guide.input_data.dress_culture} · {guide.input_data.geography}
                        </p>
                        <div className="flex items-center gap-1 text-[#737373] text-xs">
                          <Calendar size={12} />
                          {formatDate(guide.created_at)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link 
                          to={`/guide/${guide.id}`}
                          className="p-2 text-[#737373] hover:text-[#f5f5f5] transition-colors"
                          data-testid={`view-guide-${guide.id}`}
                        >
                          <ChevronRight size={18} />
                        </Link>
                        <button 
                          onClick={() => deleteGuide(guide.id)}
                          className="p-2 text-[#737373] hover:text-red-400 transition-colors"
                          data-testid={`delete-guide-${guide.id}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Outfits */}
          <div data-testid="outfits-section">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">Recent Outfits</h3>
              <Link 
                to="/outfit-generator" 
                className="text-[#a3a3a3] hover:text-[#f5f5f5] transition-colors flex items-center gap-1 text-sm"
              >
                <Plus size={16} /> New Outfit
              </Link>
            </div>
            
            {loading ? (
              <div className="luxury-card">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-[#262626] rounded w-3/4"></div>
                  <div className="h-4 bg-[#262626] rounded w-1/2"></div>
                </div>
              </div>
            ) : outfits.length === 0 ? (
              <div className="luxury-card text-center py-12">
                <Shirt className="text-[#737373] mx-auto mb-4" size={32} strokeWidth={1} />
                <p className="text-[#737373]">No outfits generated yet</p>
                <Link to="/outfit-generator" className="text-[#e5e5e5] hover:text-white text-sm mt-2 inline-block">
                  Generate your first outfit
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {outfits.slice(0, 5).map((outfit) => (
                  <div 
                    key={outfit.id} 
                    className="luxury-card hover:border-[#404040] transition-all duration-300"
                    data-testid={`outfit-card-${outfit.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <Shirt size={14} className="text-[#737373]" />
                          <span className="text-[#a3a3a3] text-sm capitalize">
                            {outfit.input_data.occasion}
                          </span>
                        </div>
                        <p className="text-[#f5f5f5] text-sm mb-1">
                          {outfit.input_data.dress_code_level} · Formality {outfit.input_data.formality}/10
                        </p>
                        <div className="flex items-center gap-1 text-[#737373] text-xs">
                          <Clock size={12} />
                          {formatDate(outfit.created_at)}
                        </div>
                      </div>
                      <Link 
                        to={`/outfit/${outfit.id}`}
                        className="p-2 text-[#737373] hover:text-[#f5f5f5] transition-colors"
                        data-testid={`view-outfit-${outfit.id}`}
                      >
                        <ChevronRight size={18} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardPage;
