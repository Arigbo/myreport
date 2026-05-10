'use client';

import React from 'react';
import { Home, PlusCircle, Settings, History, Send, BarChart2, LogOut, Users, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';

const Sidebar = ({ isOpen, setIsOpen }: { isOpen?: boolean, setIsOpen?: (v: boolean) => void }) => {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { name: 'Dashboard', icon: Home, path: '/' },
    { name: 'New Entry', icon: PlusCircle, path: '/new-report' },
    { name: 'Analysis', icon: BarChart2, path: '/analysis' },
    { name: 'Bible Students', icon: Users, path: '/students' },
    { name: 'Field Service Report', icon: History, path: '/field-service-report' },
    { name: 'Settings', icon: Settings, path: '/settings' },
  ];

  const { user } = useApp();

  return (
    <aside className={`glass app-sidebar ${isOpen ? 'open' : ''}`} style={{
      width: '280px',
      height: '100dvh',
      position: 'sticky',
      top: 0,
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      padding: '32px 20px',
      zIndex: 100,
      borderRight: '1px solid var(--border)',
      borderLeft: 'none',
      borderTop: 'none',
      borderBottom: 'none',
    }}>
      <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '12px', padding: '0 12px' }}>
        <div style={{ 
          width: '40px', 
          height: '40px', 
          borderRadius: '10px', 
          backgroundImage: 'url(/my_report_logo_1778425308183.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
        }}>
        </div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.5px' }}>MyReport</h1>
        {setIsOpen && (
          <button 
            className="mobile-menu-btn"
            onClick={() => setIsOpen(false)}
            style={{ 
              marginLeft: 'auto', 
              background: 'none', 
              border: 'none', 
              color: 'var(--text-muted)' 
            }}
          >
            <X size={24} />
          </button>
        )}
      </div>

      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          return (
            <Link 
              key={item.path} 
              href={item.path}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '12px',
                color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                backgroundColor: isActive ? 'var(--secondary)' : 'transparent',
                fontWeight: isActive ? 600 : 500,
                transition: 'all 0.2s ease',
              }}
              className="nav-link"
            >
              <item.icon size={20} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="gradient-bg card" style={{ padding: '20px', marginBottom: '16px' }}>
        <p style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '8px' }}>Active Role</p>
        <p style={{ fontSize: '1.125rem', fontWeight: 700, textTransform: 'capitalize' }}>{user?.role?.replace('-', ' ') || 'Baptised'}</p>
      </div>

      <button 
        onClick={async () => {
          await signOut(auth);
          router.push('/login');
        }}
        className="nav-link"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '12px',
          color: '#ef4444',
          backgroundColor: 'transparent',
          fontWeight: 500,
          width: '100%',
          textAlign: 'left',
          marginTop: 'auto'
        }}
      >
        <LogOut size={20} />
        Sign Out
      </button>

      <style jsx>{`
        .nav-link:hover {
          background-color: var(--secondary);
          color: var(--primary);
          transform: translateX(4px);
        }
      `}</style>
    </aside>
  );
};

export default Sidebar;
