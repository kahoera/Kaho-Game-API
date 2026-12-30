"use client";
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LockKeyhole, Mail } from 'lucide-react';
import { api } from '@/lib/api';
import { LanguageSwitch } from '@/components/language-switch';
import { useLanguage } from '@/components/providers';
import { BrandMark } from '@/components/brand-mark';
export default function LoginPage() {
  const router = useRouter(); const { language } = useLanguage();
  const [email,setEmail] = useState(''); const [password,setPassword] = useState(''); const [error,setError] = useState(''); const [busy,setBusy] = useState(false);
  const tr = language === 'tr';
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await api('/auth/login',{method:'POST',body:JSON.stringify({email,password})}); router.replace('/dashboard'); } catch(e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); } finally { setBusy(false); } }
  return <main className="auth-page"><div className="auth-orb"/><div className="auth-head"><Link href="/" className="brand"><BrandMark /><span>KAHO<span className="brand-light">GAME</span><small>API PLATFORM</small></span></Link><LanguageSwitch/></div><section className="auth-card"><Link href="/" className="back-link"><ArrowLeft size={14}/> {tr?'Ana sayfa':'Back to home'}</Link><div className="auth-icon"><LockKeyhole size={21}/></div><div className="section-kicker">{tr?'GELİŞTİRİCİ GİRİŞİ':'DEVELOPER ACCESS'}</div><h1>{tr?'Tekrar hoş geldin':'Welcome back'}</h1><p>{tr?'Çalışma alanına devam etmek için giriş yap.':'Sign in to access your developer workspace.'}</p><form onSubmit={submit} className="auth-form"><label>{tr?'E-posta':'Email address'}<span className="input-wrap"><Mail size={16}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></span></label><label>{tr?'Şifre':'Password'}<span className="input-wrap"><LockKeyhole size={16}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" required autoComplete="current-password"/></span></label>{error&&<div className="form-error">{error}</div>}<button className="button button-primary button-full" disabled={busy}>{busy?(tr?'Giriş yapılıyor…':'Signing in…'):(tr?'Giriş yap':'Sign in')}</button></form><div className="auth-switch">{tr?'Hesabın yok mu?':'New to Kaho Game API?'} <Link href="/register">{tr?'Hesap oluştur':'Create an account'}</Link></div></section><div className="auth-foot">{tr?'Güvenli geliştirici erişimi · Kaho Game API':'Protected developer access · Kaho Game API'}</div></main>;
}
