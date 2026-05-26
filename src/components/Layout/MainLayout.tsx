// src/components/Layout/MainLayout.tsx
import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

interface MainLayoutProps {
  user: {
    email: string;
    role: string;
    name: string;
    profilePic?: string;
    store?: string;
    user_id?: string;
    userphone?: string;
  };
  children?: React.ReactNode;
  onLogout: () => void;
  onUserUpdate?: (updatedUser: any) => void; // ✅ Add this prop
}

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/reviews': 'Reviews Mgmt',
  '/customerfeedback': 'Feedback',
  '/orders': 'Orders Overview',
  '/stores': 'Store Management',
  '/questionnaire': 'Questionnaire Builder',
  '/analytics': 'Analytics & Reports',
  '/customers': 'Customer Insights',
  '/settings': 'Settings',
};

function getTitle(pathname: string): string {
  return ROUTE_TITLES[pathname] || 'Wedtree eStore';
}

export const MainLayout: React.FC<MainLayoutProps> = ({ user, onLogout, onUserUpdate, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const isCustomerFeedbackRoute = location.pathname.includes('/customerfeedback');

  if (isCustomerFeedbackRoute) {
    // Render without sidebar, header, and constraints
    return (
      <div className="min-h-screen">
        {children || <Outlet />}
      </div>
    );
  }
  
  return (
    <div className="flex h-screen w-full overflow-hidden bg-gray-50">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          title={getTitle(location.pathname)}
          user={user}
          onLogout={onLogout}
          onUserUpdate={onUserUpdate} // ✅ Pass the update handler to Header
        />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto">
            {children || <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;