import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { 
  ArrowLeft, Plus, Shirt, Upload, Loader2, Trash2, Edit2, X, 
  Filter, Image as ImageIcon, Check
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Slider } from '../components/ui/slider';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ITEM_TYPES = ['suit', 'shirt', 'trousers', 'shoes', 'accessories', 'outerwear'];
const COLORS = ['Navy', 'Charcoal', 'Black', 'Grey', 'White', 'Light Blue', 'Burgundy', 'Brown', 'Tan', 'Cream', 'Pink', 'Other'];
const SEASONS = ['all-season', 'summer', 'winter', 'spring/fall'];

const ClosetPage = () => {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ type: '', color: '' });
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter.type) params.append('item_type', filter.type);
      if (filter.color) params.append('color', filter.color);
      
      const response = await axios.get(`${API_URL}/api/closet/items?${params}`, {
        withCredentials: true
      });
      setItems(response.data);
    } catch (err) {
      console.error('Failed to fetch items:', err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/closet/stats`, {
        withCredentials: true
      });
      setStats(response.data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchItems();
    fetchStats();
  }, [fetchItems, fetchStats]);

  const deleteItem = async (id) => {
    if (!window.confirm('Delete this item from your closet?')) return;
    try {
      await axios.delete(`${API_URL}/api/closet/items/${id}`, { withCredentials: true });
      setItems(items.filter(i => i.id !== id));
      fetchStats();
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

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

      <main className="max-w-6xl mx-auto px-6 py-12" data-testid="closet-page">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div className="animate-fade-in">
            <h2 className="font-outfit text-3xl font-light text-[#f5f5f5] mb-2">
              Digital Closet
            </h2>
            <p className="text-[#737373]">
              {stats?.total_items || 0} items in your wardrobe
            </p>
          </div>
          <button
            onClick={() => { setEditingItem(null); setShowAddModal(true); }}
            className="luxury-button-primary flex items-center gap-2"
            data-testid="add-item-btn"
          >
            <Plus size={18} />
            Add Item
          </button>
        </div>

        {/* Stats */}
        {stats && stats.total_items > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8 animate-fade-in-delay-1">
            {ITEM_TYPES.map(type => (
              <div key={type} className="luxury-card text-center py-4">
                <p className="text-[#f5f5f5] text-2xl font-light">{stats.by_type[type] || 0}</p>
                <p className="text-[#737373] text-xs uppercase tracking-wider mt-1">{type}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-4 mb-8 animate-fade-in-delay-2">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-[#737373]" />
            <span className="text-[#737373] text-sm">Filter:</span>
          </div>
          <Select value={filter.type} onValueChange={(v) => setFilter(prev => ({ ...prev, type: v === 'all' ? '' : v }))}>
            <SelectTrigger className="luxury-input w-40" data-testid="filter-type">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent className="bg-[#141414] border-[#262626]">
              <SelectItem value="all" className="text-[#f5f5f5] focus:bg-[#262626]">All Types</SelectItem>
              {ITEM_TYPES.map(t => (
                <SelectItem key={t} value={t} className="text-[#f5f5f5] focus:bg-[#262626] capitalize">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filter.color} onValueChange={(v) => setFilter(prev => ({ ...prev, color: v === 'all' ? '' : v }))}>
            <SelectTrigger className="luxury-input w-40" data-testid="filter-color">
              <SelectValue placeholder="All Colors" />
            </SelectTrigger>
            <SelectContent className="bg-[#141414] border-[#262626]">
              <SelectItem value="all" className="text-[#f5f5f5] focus:bg-[#262626]">All Colors</SelectItem>
              {COLORS.map(c => (
                <SelectItem key={c} value={c} className="text-[#f5f5f5] focus:bg-[#262626]">{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Items Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-[#a3a3a3]" size={32} />
          </div>
        ) : items.length === 0 ? (
          <div className="luxury-card text-center py-16">
            <Shirt className="text-[#737373] mx-auto mb-4" size={48} strokeWidth={1} />
            <p className="text-[#a3a3a3] mb-2">Your closet is empty</p>
            <p className="text-[#737373] text-sm mb-6">Start adding items to build your digital wardrobe</p>
            <button
              onClick={() => { setEditingItem(null); setShowAddModal(true); }}
              className="luxury-button-secondary inline-flex items-center gap-2"
            >
              <Plus size={16} />
              Add Your First Item
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map(item => (
              <ClosetItemCard 
                key={item.id} 
                item={item} 
                onEdit={() => { setEditingItem(item); setShowAddModal(true); }}
                onDelete={() => deleteItem(item.id)}
                onImageUpload={() => setUploadingImage(item.id)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Add/Edit Modal */}
      <ItemModal 
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingItem(null); }}
        item={editingItem}
        onSave={() => { fetchItems(); fetchStats(); }}
      />

      {/* Image Upload Modal */}
      <ImageUploadModal
        itemId={uploadingImage}
        onClose={() => setUploadingImage(null)}
        onUpload={() => fetchItems()}
      />
    </div>
  );
};

const ClosetItemCard = ({ item, onEdit, onDelete, onImageUpload }) => {
  const [imageUrl, setImageUrl] = useState(null);
  const [loadingImage, setLoadingImage] = useState(false);

  const loadImage = useCallback(async () => {
    setLoadingImage(true);
    try {
      const response = await axios.get(`${API_URL}/api/closet/items/${item.id}/image`, {
        withCredentials: true,
        responseType: 'blob'
      });
      setImageUrl(URL.createObjectURL(response.data));
    } catch (err) {
      console.error('Failed to load image:', err);
    } finally {
      setLoadingImage(false);
    }
  }, [item.id]);

  useEffect(() => {
    if (item.has_image) {
      loadImage();
    }
  }, [item.has_image, loadImage]);

  useEffect(() => {
    const currentUrl = imageUrl;
    return () => {
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [imageUrl]);

  const renderImageContent = () => {
    if (loadingImage) {
      return (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="animate-spin text-[#737373]" size={24} />
        </div>
      );
    }
    if (imageUrl) {
      return <img src={imageUrl} alt={item.name} className="w-full h-full object-cover" />;
    }
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Shirt className="text-[#404040]" size={40} strokeWidth={1} />
        <button 
          onClick={onImageUpload}
          className="mt-2 text-[#737373] hover:text-[#a3a3a3] text-xs flex items-center gap-1 transition-colors"
        >
          <Upload size={12} /> Add photo
        </button>
      </div>
    );
  };

  return (
    <div className="luxury-card p-0 overflow-hidden group" data-testid={`closet-item-${item.id}`}>
      {/* Image */}
      <div className="aspect-square bg-[#0a0a0a] relative">
        {renderImageContent()}
        
        {/* Hover Actions */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <button 
            onClick={onEdit}
            className="p-2 bg-[#262626] hover:bg-[#404040] rounded-sm transition-colors"
          >
            <Edit2 size={16} className="text-[#f5f5f5]" />
          </button>
          <button 
            onClick={onImageUpload}
            className="p-2 bg-[#262626] hover:bg-[#404040] rounded-sm transition-colors"
          >
            <ImageIcon size={16} className="text-[#f5f5f5]" />
          </button>
          <button 
            onClick={onDelete}
            className="p-2 bg-[#262626] hover:bg-red-900/50 rounded-sm transition-colors"
          >
            <Trash2 size={16} className="text-[#f5f5f5]" />
          </button>
        </div>
      </div>
      
      {/* Info */}
      <div className="p-4">
        <p className="text-[#f5f5f5] text-sm font-medium truncate">{item.name}</p>
        <div className="flex items-center justify-between mt-2">
          <span className="text-[#737373] text-xs capitalize">{item.item_type}</span>
          <span className="text-[#737373] text-xs">{item.color}</span>
        </div>
        {item.brand && (
          <p className="text-[#737373] text-xs mt-1 truncate">{item.brand}</p>
        )}
      </div>
    </div>
  );
};

const ItemModal = ({ isOpen, onClose, item, onSave }) => {
  const [saving, setSaving] = useState(false);
  const initialFormData = useMemo(() => ({
    name: '',
    item_type: 'shirt',
    color: 'Navy',
    formality: 7,
    season: 'all-season',
    brand: '',
    notes: ''
  }), []);

  const [formData, setFormData] = useState(initialFormData);

  useEffect(() => {
    if (item) {
      setFormData({
        name: item.name,
        item_type: item.item_type,
        color: item.color,
        formality: item.formality,
        season: item.season || 'all-season',
        brand: item.brand || '',
        notes: item.notes || ''
      });
    } else {
      setFormData(initialFormData);
    }
  }, [item, isOpen, initialFormData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return;
    
    setSaving(true);
    try {
      if (item) {
        await axios.put(`${API_URL}/api/closet/items/${item.id}`, formData, { withCredentials: true });
      } else {
        await axios.post(`${API_URL}/api/closet/items`, formData, { withCredentials: true });
      }
      onSave();
      onClose();
    } catch (err) {
      console.error('Failed to save item:', err);
    } finally {
      setSaving(false);
    }
  };

  const formalityValue = useMemo(() => [formData.formality], [formData.formality]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />
      <div className="relative bg-[#141414] border border-[#262626] w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto" data-testid="item-modal">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">
            {item ? 'Edit Item' : 'Add New Item'}
          </h3>
          <button onClick={onClose} className="text-[#737373] hover:text-[#f5f5f5] transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[#a3a3a3] text-sm mb-2">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              className="luxury-input w-full"
              placeholder="Navy Wool Suit"
              required
              data-testid="item-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[#a3a3a3] text-sm mb-2">Type *</label>
              <Select value={formData.item_type} onValueChange={(v) => setFormData(prev => ({ ...prev, item_type: v }))}>
                <SelectTrigger className="luxury-input w-full" data-testid="item-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#141414] border-[#262626]">
                  {ITEM_TYPES.map(t => (
                    <SelectItem key={t} value={t} className="text-[#f5f5f5] focus:bg-[#262626] capitalize">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[#a3a3a3] text-sm mb-2">Color *</label>
              <Select value={formData.color} onValueChange={(v) => setFormData(prev => ({ ...prev, color: v }))}>
                <SelectTrigger className="luxury-input w-full" data-testid="item-color">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#141414] border-[#262626]">
                  {COLORS.map(c => (
                    <SelectItem key={c} value={c} className="text-[#f5f5f5] focus:bg-[#262626]">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-[#a3a3a3] text-sm mb-4">
              Formality: <span className="text-[#f5f5f5]">{formData.formality}/10</span>
            </label>
            <Slider
              value={formalityValue}
              onValueChange={([v]) => setFormData(prev => ({ ...prev, formality: v }))}
              min={1}
              max={10}
              step={1}
              className="w-full"
            />
            <div className="flex justify-between text-[#737373] text-xs mt-2">
              <span>Casual</span>
              <span>Formal</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[#a3a3a3] text-sm mb-2">Season</label>
              <Select value={formData.season} onValueChange={(v) => setFormData(prev => ({ ...prev, season: v }))}>
                <SelectTrigger className="luxury-input w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#141414] border-[#262626]">
                  {SEASONS.map(s => (
                    <SelectItem key={s} value={s} className="text-[#f5f5f5] focus:bg-[#262626] capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[#a3a3a3] text-sm mb-2">Brand</label>
              <input
                type="text"
                value={formData.brand}
                onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                className="luxury-input w-full"
                placeholder="Optional"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#a3a3a3] text-sm mb-2">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              className="luxury-input w-full h-20 resize-none"
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={onClose}
              className="luxury-button-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !formData.name}
              className="luxury-button-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
              data-testid="save-item"
            >
              {saving ? <Loader2 className="animate-spin" size={18} /> : <Check size={18} />}
              {item ? 'Update' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ImageUploadModal = ({ itemId, onClose, onUpload }) => {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result);
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file || !itemId) return;
    
    setUploading(true);
    try {
      const uploadFormData = new FormData();
      uploadFormData.append('file', file);
      
      await axios.post(`${API_URL}/api/closet/items/${itemId}/image`, uploadFormData, {
        withCredentials: true,
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      onUpload();
      onClose();
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  if (!itemId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />
      <div className="relative bg-[#141414] border border-[#262626] w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-outfit text-xl font-light text-[#f5f5f5]">Upload Photo</h3>
          <button onClick={onClose} className="text-[#737373] hover:text-[#f5f5f5] transition-colors">
            <X size={20} />
          </button>
        </div>

        <div 
          className="aspect-square bg-[#0a0a0a] border border-[#262626] border-dashed flex items-center justify-center cursor-pointer hover:border-[#404040] transition-colors mb-6"
          onClick={() => fileInputRef.current?.click()}
        >
          {preview ? (
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center">
              <Upload className="text-[#737373] mx-auto mb-2" size={32} />
              <p className="text-[#737373] text-sm">Click to select image</p>
              <p className="text-[#737373] text-xs mt-1">JPG, PNG, WebP up to 5MB</p>
            </div>
          )}
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileSelect}
          className="hidden"
        />

        <div className="flex gap-4">
          <button
            type="button"
            onClick={onClose}
            className="luxury-button-secondary flex-1"
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={uploading || !file}
            className="luxury-button-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="animate-spin" size={18} /> : <Upload size={18} />}
            Upload
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClosetPage;
