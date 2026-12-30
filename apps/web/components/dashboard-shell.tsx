import type { ReactNode } from 'react';
"use client";

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Activity, BookOpen, ChevronDown, KeyRound, LayoutDashboard, LogOut, Shield, UserRound } from 'lucide-react';
import { api } from '@/lib/api';
import { LanguageSwitch } from './language-switch';
import { BrandMark } from './brand-mark';
import { useLanguage } from './providers';

type User = { id: string; name: string; email: string; role: 'USER' | 'ADMIN' };
const text = {
  en: { overview: 'Overview', keys: 'API keys', docs: 'Documentation', admin: 'Admin panel', workspace: 'WORKSPACE', platform: 'PLATFORM', loading: 'Loading your workspace…', logout: 'Sign out' },
  tr: { overview: 'Genel bakış', keys: 'API anahtarları', docs: 'Dokümantasyon', admin: 'Yönetim paneli', workspace: 'ÇALIŞMA ALANI', platform: 'PLATFORM', loading: 'Çalışma alanın yükleniyor…', logout: 'Çıkış yap' }
};

export function DashboardShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { language } = useLanguage();
  const t = text[language];

  useEffect(() => {
    let alive = true;
    api<{ user: User }>('/auth/me').then((result) => {
      if (!alive) return;
      setUser(result.user);
      if (pathname === '/admin' && result.user.role !== 'ADMIN') router.replace('/dashboard');
    }).catch(() => { if (alive) router.replace('/login'); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [pathname, router]);

  async function signOut() {
    try { await api('/auth/logout', { method: 'POST', body: '{}' }); } finally { router.replace('/login'); }
  }

  if (loading || !user) return <main className="loading-screen"><div className="spinner"/><span>{t.loading}</span></main>;
  const nav = [
    { href: '/dashboard', label: t.overview, icon: LayoutDashboard },
    { href: '/dashboard/keys', label: t.keys, icon: KeyRound },
    { href: '/docs', label: t.docs, icon: BookOpen }
  ];
  return <div className="dashboard-layout">
    <aside className="sidebar">
      <Link href="/" className="brand"><BrandMark /><span>KAHO<span className="brand-light">GAME</span><small>API PLATFORM</small></span></Link>
      <div className="side-label">{t.workspace}</div>
      <nav className="side-nav" aria-label={t.workspace}>{nav.map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? 'active' : ''}><item.icon size={17}/>{item.label}</Link>)}</nav>
      {user.role === 'ADMIN' && <><div className="side-label platform-label">{t.platform}</div><nav className="side-nav" aria-label={t.platform}><Link href="/admin" className={pathname === '/admin' ? 'active' : ''}><Shield size={17}/>{t.admin}</Link></nav></>}
      <div className="sidebar-bottom"><div className="sidebar-status"><span className="status-dot"/>{language === 'tr' ? 'Korumalı çalışma alanı' : 'Protected workspace'}</div><div className="profile-row"><div className="avatar"><UserRound size={17}/></div><div className="profile-copy"><strong>{user.name}</strong><span>{user.email}</span></div><button onClick={signOut} className="icon-button" title={t.logout}><LogOut size={16}/></button></div></div>
    </aside>
    <div className="main-column"><header className="topbar"><div className="breadcrumb"><span>{language === 'tr' ? 'Çalışma alanı' : 'Workspace'}</span><ChevronDown size={13}/><strong>{pathname === '/admin' ? t.admin : pathname === '/dashboard/keys' ? t.keys : pathname === '/docs' ? t.docs : t.overview}</strong></div><div className="top-actions"><span className="secure-label"><Activity size={14}/> {language === 'tr' ? 'Güvenli oturum' : 'Secure session'}</span><LanguageSwitch/></div></header><main className="page-content">{children}</main></div>
  </div>;
}
