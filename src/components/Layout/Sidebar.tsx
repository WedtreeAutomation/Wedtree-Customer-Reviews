import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  Star,
  X,
  Store,
  FileText,
  UserPlus
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    email: string;
    role: string;
    name: string;
    profilePic?: string;
  };
}

type AppRole = 'Super Admin' | 'Admin';

const NAV_ITEMS: {
  to: string;
  icon: React.ElementType;
  label: string;
  roles: AppRole[];
}[] = [
  { to: '/dashboard', icon: Home, label: 'Dashboard', roles: ['Super Admin'] },
  { to: '/reviews', icon: Star, label: 'Reviews', roles: ['Super Admin', 'Admin'] },
  { to: '/customerfeedback', icon: UserPlus, label: 'Feedback', roles: ['Admin'] },
  { to: '/stores', icon: Store, label: 'Stores', roles: ['Super Admin'] },
  { to: '/questionnaire', icon: FileText, label: 'Questionnaire', roles: ['Super Admin'] },
  // { to: '/settings', icon: Settings, label: 'Settings', roles: ['Super Admin', 'Admin'] },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, user }) => {
  const visibleItems = NAV_ITEMS.filter(item => item.roles.includes(user.role as AppRole));
   const getInitials = () =>
    user.name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  return (
    <>
      {/* Mobile Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/50 backdrop-blur-sm transition-opacity lg:hidden ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white border-r border-gray-200 transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo Section */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">W</span>
            </div>
            <div>
              <p className="font-bold text-gray-800 text-sm">Wedtree</p>
              <p className="text-xs text-gray-500">Admin Portal</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 text-gray-500"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-6 px-4">
          <div className="space-y-1">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-50 to-pink-50 text-purple-700 border-r-2 border-purple-600'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon size={20} className={isActive ? 'text-purple-600' : 'text-gray-400'} />
                    <span className="font-medium text-sm">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        {/* User Profile Section */}
        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-purple-50 to-pink-50">
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center ring-2 ring-purple-200">
                    <span className="text-white font-bold text-xs">{getInitials()}</span>
                  </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-800 text-sm truncate">{user.name}</p>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full">
                {user.role}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

const UserAvatar: React.FC<{ name: string; profilePic?: string }> = ({ name, profilePic }) => {
  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  
  if (profilePic) {
    return (
      <img 
        src={profilePic} 
        alt={name} 
        className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-200"
      />
    );
  }
  
  return (
    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center ring-2 ring-purple-200">
      <span className="text-white font-bold text-sm">{initials}</span>
    </div>
  );
};

export default Sidebar;