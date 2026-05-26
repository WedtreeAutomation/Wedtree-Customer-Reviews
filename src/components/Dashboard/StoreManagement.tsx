import React, { useState, useEffect } from 'react';
import { 
  Store, Edit2, Save, X, Search, Plus, Trash2, CheckCircle, AlertCircle, ExternalLink as UserIcon, MapPin, Loader2
} from 'lucide-react';

interface FabricAdminUser {
  user_id: string;
  username: string;
  useremail: string;
  userphone: string;
  userrole: string;
  store: string;
  GoogleReviewLink?: string | null;
}

interface ShopifyLocation {
  id: string;
  name: string;
  address: {
    address1?: string;
    city?: string;
    province?: string;
    country?: string;
    zip?: string;
  };
}

const StoreManagement: React.FC = () => {
  const [admins, setAdmins] = useState<FabricAdminUser[]>([]);
  const [filteredAdmins, setFilteredAdmins] = useState<FabricAdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingAdmin, setEditingAdmin] = useState<FabricAdminUser | null>(null);
  const [editForm, setEditForm] = useState<Partial<FabricAdminUser>>({});
  const [newAdminForm, setNewAdminForm] = useState<Partial<FabricAdminUser>>({});
  const [showNewForm, setShowNewForm] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  
  // Exclusively using Shopify Locations now
  const [shopifyLocations, setShopifyLocations] = useState<ShopifyLocation[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(false);

  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    loadAdmins();
    loadShopifyLocations();
  }, []);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/store-admins`);
      if (!response.ok) throw new Error('Failed to load');
      const data = await response.json();
      setAdmins(data);
      setFilteredAdmins(data);
    } catch (error) {
      setErrorMessage('Failed to load store admins');
    } finally {
      setLoading(false);
    }
  };

  const loadShopifyLocations = async () => {
    setLoadingLocations(true);
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/shopify/locations`, {
        credentials: 'include',
      });
      if (response.ok) {
        const locations = await response.json();
        setShopifyLocations(locations);
      }
    } catch (error) {
      console.error('Error loading Shopify locations:', error);
    } finally {
      setLoadingLocations(false);
    }
  };

  useEffect(() => {
    const filtered = admins.filter(admin =>
      admin.store.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.useremail.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredAdmins(filtered);
  }, [searchTerm, admins]);

  // --- Handlers ---
  const handleEdit = (admin: FabricAdminUser) => {
    setEditingAdmin(admin);
    setEditForm({
      username: admin.username,
      useremail: admin.useremail,
      userphone: admin.userphone,
      store: admin.store,
      GoogleReviewLink: admin.GoogleReviewLink || '' 
    });
  };

  const handleSaveEdit = async () => {
    if (!editingAdmin) return;
    setSaving(true);
    
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/store-admins/${editingAdmin.user_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: editForm.username || editingAdmin.username,
          useremail: editForm.useremail || editingAdmin.useremail,
          userphone: editForm.userphone || editingAdmin.userphone,
          store: editForm.store || editingAdmin.store,
          GoogleReviewLink: editForm.GoogleReviewLink || editingAdmin.GoogleReviewLink
        })
      });
      
      if (!response.ok) throw new Error('Update failed');
      await loadAdmins();
      setEditingAdmin(null);
      setEditForm({});
      setSuccessMessage('✅ Admin updated successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      setErrorMessage('❌ Update failed');
      setTimeout(() => setErrorMessage(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user_id: string) => {
    if (!window.confirm('Are you sure you want to delete this store admin?')) return;
    
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/store-admins/${user_id}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Delete failed');
      await loadAdmins();
      setSuccessMessage('✅ Admin removed successfully');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      setErrorMessage('❌ Delete failed');
      setTimeout(() => setErrorMessage(''), 3000);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminForm.username || !newAdminForm.useremail || !newAdminForm.store) {
      setErrorMessage('Please fill in all required fields');
      setTimeout(() => setErrorMessage(''), 3000);
      return;
    }
    
    setSaving(true);
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/store-admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAdminForm)
      });
      
      if (!response.ok) throw new Error('Add failed');
      await loadAdmins();
      setNewAdminForm({});
      setShowNewForm(false);
      setSuccessMessage('✅ New store admin added!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      setErrorMessage('❌ Failed to add admin');
      setTimeout(() => setErrorMessage(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingAdmin(null);
    setEditForm({});
  };

  const handleCancelNew = () => {
    setShowNewForm(false);
    setNewAdminForm({});
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-purple-700">
        <Loader2 size={40} className="animate-spin mb-4" />
        <p className="font-medium">Loading store admins...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Store Management</h1>
          <p className="text-gray-500 mt-1">{admins.length} active admins mapped to Shopify locations</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search admins or stores..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
            />
          </div>
          <button
            onClick={() => setShowNewForm(true)}
            className="w-full sm:w-auto px-6 py-2 bg-gradient-to-r from-purple-700 to-purple-600 text-white rounded-lg hover:from-purple-800 hover:to-purple-700 flex items-center justify-center gap-2 font-medium transition-all shadow-sm"
          >
            <Plus size={18} />
            Add Admin
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-r-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <CheckCircle size={20} className="text-green-500" />
          <p className="text-green-700 font-medium">{successMessage}</p>
        </div>
      )}
      {errorMessage && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={20} className="text-red-500" />
          <p className="text-red-700 font-medium">{errorMessage}</p>
        </div>
      )}

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm shadow-sm">
        <div className="flex items-start gap-3">
          <MapPin className="text-blue-600 mt-0.5 flex-shrink-0" size={18} />
          <p className="text-blue-800 leading-relaxed">
            <strong>Strict Location Mapping:</strong> Store admins must be assigned to an official Shopify Location. 
            This ensures that order validations and analytics are perfectly synced with your live Shopify data.
          </p>
        </div>
      </div>

      {/* Add New Admin Form */}
      {showNewForm && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-lg animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-2 mb-6 border-b pb-4">
            <UserIcon className="text-purple-700" size={24} />
            <h3 className="text-xl font-bold text-gray-800">Register New Admin</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">User ID <span className="text-red-500">*</span></label>
              <input
                value={newAdminForm.user_id || ''}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, user_id: e.target.value })}
                placeholder="Unique Employee ID"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Full Name <span className="text-red-500">*</span></label>
              <input
                value={newAdminForm.username || ''}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, username: e.target.value })}
                placeholder="Jane Doe"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email Address <span className="text-red-500">*</span></label>
              <input
                type="email"
                value={newAdminForm.useremail || ''}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, useremail: e.target.value })}
                placeholder="jane@maatshi.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Phone Number</label>
              <input
                type="tel"
                value={newAdminForm.userphone || ''}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, userphone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-2">
                Official Shopify Store <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={newAdminForm.store || ''}
                  onChange={(e) => setNewAdminForm({ ...newAdminForm, store: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 appearance-none bg-white disabled:bg-gray-100"
                  disabled={loadingLocations}
                >
                  <option value="" disabled>Select a location...</option>
                  {shopifyLocations.map(location => (
                    <option key={location.id} value={location.name}>
                      {location.name} {location.address?.city ? `- ${location.address.city}` : ''}
                    </option>
                  ))}
                </select>
                {loadingLocations && (
                  <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 animate-spin text-purple-600" size={16} />
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Google Review Link</label>
              <input
                type="url"
                value={newAdminForm.GoogleReviewLink || ''}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, GoogleReviewLink: e.target.value })}
                placeholder="https://g.page/r/..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-8 pt-4 border-t">
            <button
              onClick={handleAddAdmin}
              disabled={saving}
              className="w-full sm:w-auto px-8 py-2.5 bg-purple-700 text-white rounded-lg hover:bg-purple-800 font-medium disabled:opacity-70 flex justify-center"
            >
              {saving ? <Loader2 className="animate-spin" size={20} /> : 'Save Admin'}
            </button>
            <button
              onClick={handleCancelNew}
              disabled={saving}
              className="w-full sm:w-auto px-8 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Admin Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-6 py-4 font-bold text-gray-700 text-sm uppercase tracking-wider">Store Location</th>
                <th className="text-left px-6 py-4 font-bold text-gray-700 text-sm uppercase tracking-wider">Admin Name</th>
                <th className="text-left px-6 py-4 font-bold text-gray-700 text-sm uppercase tracking-wider">Contact Info</th>
                <th className="text-left px-6 py-4 font-bold text-gray-700 text-sm uppercase tracking-wider">Google Review</th>
                <th className="text-right px-6 py-4 font-bold text-gray-700 text-sm uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredAdmins.map((admin) => (
                <tr key={admin.user_id} className="hover:bg-gray-50 transition-colors group">
                  {editingAdmin?.user_id === admin.user_id ? (
                    /* Edit Mode Row */
                    <>
                      <td className="px-6 py-4">
                        <select
                          value={editForm.store || admin.store}
                          onChange={(e) => setEditForm({...editForm, store: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500 bg-white"
                        >
                          {shopifyLocations.map(location => (
                            <option key={location.id} value={location.name}>
                              {location.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <input
                          value={editForm.username || admin.username}
                          onChange={(e) => setEditForm({...editForm, username: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500"
                        />
                       </td>
                      <td className="px-6 py-4 space-y-2">
                        <input
                          type="email"
                          placeholder="Email"
                          value={editForm.useremail || admin.useremail}
                          onChange={(e) => setEditForm({...editForm, useremail: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500 text-sm"
                        />
                        <input
                          type="tel"
                          placeholder="Phone"
                          value={editForm.userphone || admin.userphone}
                          onChange={(e) => setEditForm({...editForm, userphone: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500 text-sm"
                        />
                       </td>
                      <td className="px-6 py-4">
                        <input
                          type="url"
                          value={editForm.GoogleReviewLink || admin.GoogleReviewLink || ''}
                          onChange={(e) => setEditForm({...editForm, GoogleReviewLink: e.target.value})}
                          placeholder="https://g.page/..."
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500 text-sm"
                        />
                       </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={handleSaveEdit}
                            disabled={saving}
                            className="p-2 bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50 transition-colors"
                            title="Save"
                          >
                            <Save size={18} />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="p-2 bg-gray-100 text-gray-600 rounded hover:bg-gray-200 transition-colors"
                            title="Cancel"
                          >
                            <X size={18} />
                          </button>
                        </div>
                       </td>
                    </>
                  ) : (
                    /* Read Mode Row */
                    <>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Store size={16} className="text-purple-600" />
                          <span className="font-semibold text-gray-800">{admin.store}</span>
                        </div>
                       </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-medium text-gray-900">{admin.username}</span>
                          <span className="text-xs text-gray-400 font-mono mt-0.5">ID: {admin.user_id}</span>
                        </div>
                       </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col space-y-1">
                          <span className="text-sm text-gray-600">{admin.useremail}</span>
                          {admin.userphone && <span className="text-sm text-gray-500">{admin.userphone}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        {admin.GoogleReviewLink ? (
                          <a 
                            href={admin.GoogleReviewLink} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800 font-medium truncate"
                            title={admin.GoogleReviewLink}
                          >
                            <span>🔗</span> Google Review Link
                          </a>
                        ) : (
                          <span className="text-sm text-gray-400 italic">Not configured</span>
                        )}
                       </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleEdit(admin)}
                            className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                            title="Edit Admin"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(admin.user_id)}
                            className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                            title="Delete Admin"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                       </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Empty State */}
      {filteredAdmins.length === 0 && !loading && (
        <div className="text-center py-16 px-4 bg-white border-2 border-dashed border-gray-200 rounded-2xl">
          <div className="mx-auto h-16 w-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <Store className="h-8 w-8 text-gray-400" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">No admins found</h3>
          <p className="text-gray-500 mb-6 max-w-sm mx-auto">
            {searchTerm 
              ? "We couldn't find any admins matching your search criteria." 
              : "You haven't assigned any admins to your Shopify locations yet."}
          </p>
          <button
            onClick={() => setShowNewForm(true)}
            className="px-6 py-2.5 bg-purple-700 text-white rounded-lg hover:bg-purple-800 font-medium transition-all shadow-sm"
          >
            + Register First Admin
          </button>
        </div>
      )}
    </div>
  );
};

export default StoreManagement;