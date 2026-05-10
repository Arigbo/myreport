'use client';

import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import { useApp } from '@/context/AppContext';
import { useRouter, usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';

const LayoutWrapper = ({ children }: { children: React.ReactNode }) => {
  const { fbUser, isInitialized } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isInitialized && !fbUser && !isAuthPage) {
      router.push('/login');
    }
    if (isInitialized && fbUser && isAuthPage) {
      router.push('/');
    }
  }, [fbUser, isInitialized, isAuthPage, router]);

  if (!isInitialized) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--primary)' }}>
        <div style={{ width: '40px', height: '40px', border: '4px solid var(--secondary)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <style jsx>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!fbUser && !isAuthPage) return null;
  if (fbUser && isAuthPage) return null;

  if (isAuthPage) return <>{children}</>;

  return (
    <div className="app-layout" style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
      <div className={`overlay ${isSidebarOpen ? 'open' : ''}`} onClick={() => setIsSidebarOpen(false)} />
      <main className="app-main animate-fade" style={{ 
        flex: 1, 
        padding: '40px 60px',
        maxWidth: 'calc(100vw - 280px)',
        backgroundColor: '#f9fafb'
      }}>
        <button 
          className="mobile-menu-btn" 
          onClick={() => setIsSidebarOpen(true)}
          style={{ 
            marginBottom: '20px', 
            background: 'white', 
            border: '1px solid var(--border)', 
            padding: '8px',
            borderRadius: '8px',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
            color: 'var(--text)'
          }}
        >
          <Menu size={24} />
        </button>
        {children}
      </main>
    </div>
  );
};

export default LayoutWrapper;
