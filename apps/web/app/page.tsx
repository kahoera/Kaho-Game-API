"use client";
import Link from 'next/link';
import { useLanguage } from '@/components/providers';
import { ArrowRight, ArrowUpRight, Check, Code2, Database, Gamepad2, Globe2, KeyRound, ShieldCheck, Zap } from 'lucide-react';
import { LanguageSwitch } from '@/components/language-switch';


export default function HomePage() {
  const { language } = useLanguage();
  const tr = language === 'tr';
  const features = tr ? [
    { icon: Gamepad2, title: 'Çoklu oyun altyapısı', body: 'Yeni oyun sağlayıcılarıyla büyüyebilen tutarlı bir REST API.' },
    { icon: KeyRound, title: 'Güvenli API anahtarları', body: 'Kişisel API anahtarlarını tek panelden oluştur, iptal et ve izle.' },
    { icon: Zap, title: 'Hızlı yanıtlar', body: 'Kısa süreli önbellek ve net istek limitleriyle öngörülebilir entegrasyonlar.' },
    { icon: ShieldCheck, title: 'Geliştiriciler için', body: 'Hesap erişimi, kullanım geçmişi ve OpenAPI dokümantasyonu.' }
  ] : [
    { icon: Gamepad2, title: 'Multi-game foundation', body: 'A consistent REST interface designed to grow with new game providers.' },
    { icon: KeyRound, title: 'Secure API keys', body: 'Create, revoke and monitor personal API keys from one dashboard.' },
    { icon: Zap, title: 'Fast responses', body: 'Short-lived response caching and clear request limits keep integrations predictable.' },
    { icon: ShieldCheck, title: 'Built for developers', body: 'Account-based access, usage history and an OpenAPI reference.' }
  ];
  return <main className="landing"><header className="landing-nav"><Link href="/" className="brand"><span className="brand-mark"><Gamepad2 size={20}/></span><span>KAHO<span className="brand-light">GAME</span><small>API PLATFORM</small></span></Link><nav><a href="#features">{tr?"Özellikler":"Features"}</a><a href="#start">{tr?"Başlayın":"Get started"}</a></nav><div className="landing-actions"><LanguageSwitch/><Link className="button button-quiet" href="/login">{tr?"Giriş yap":"Sign in"}</Link><Link className="button button-primary" href="/register">{tr?"Hesap oluştur":"Create account"} <ArrowUpRight size={15}/></Link></div></header>
    <section className="hero"><div className="hero-glow"/><div className="eyebrow"><span className="status-dot"/> {tr?"AÇIK KAYNAK GELİŞTİRİCİ PLATFORMU":"OPEN-SOURCE DEVELOPER PLATFORM"} <span className="version-pill">v0.1.0</span></div><h1>{tr?<>Tek API.<br/><span>Birçok Oyun.</span></>:<>One API.<br/><span>Multiple Games.</span></>}</h1><p className="hero-copy">{tr?"Geliştiriciler için birleşik oyun verisi API’si. Bugün Minecraft sunucu durumunu ve oyuncu profillerini sorgula; yeni oyun sağlayıcıları için hazır modüler altyapıyı kullan.":"A unified gaming data API for builders. Query Minecraft server status and player profiles today, with a modular foundation for more game providers."}</p><div className="hero-actions"><Link className="button button-primary button-large" href="/register">{tr?"Hemen başla":"Start building"} <ArrowRight size={17}/></Link><Link className="button button-outline button-large" href="/docs">{tr?"Dokümantasyonu incele":"Explore documentation"}</Link></div><div className="hero-meta"><span><Check size={14}/> {tr?"Ücretsiz self-host":"Free to self-host"}</span><span><Check size={14}/> REST + JSON</span><span><Check size={14}/> MIT license</span></div>
      <div className="terminal-card"><div className="terminal-top"><div className="terminal-dots"><i/><i/><i/></div><span>{tr?"İSTEK ÖNİZLEMESİ":"REQUEST PREVIEW"}</span><span className="terminal-live"><span className="status-dot"/> {tr?"CANLI ÖRNEK":"LIVE EXAMPLE"}</span></div><div className="terminal-line"><span className="method">GET</span><code>/api/v1/minecraft/server/mc.hypixel.net</code></div><div className="terminal-auth"><span>Authorization:</span> Bearer <span className="blurred">kaho_live_••••••••••••••••</span></div><div className="terminal-response"><div><span className="response-label">RESPONSE</span><span className="response-status">200 OK</span></div><pre>{`{
  "success": true,
  "game": "minecraft",
  "data": {
    "online": true,
    "players": { "online": 120000 },
    "latency": 42
  }
}`}</pre></div></div>
    </section>
    <section id="features" className="features-section"><div className="section-kicker">{tr?"PLATFORM":"THE PLATFORM"}</div><h2>{tr?<>Entegrasyonunu yayınlamak için<br/><span>ihtiyacın olan her şey.</span></>:<>Everything you need to<br/><span>ship your integration.</span></>}</h2><div className="feature-grid">{features.map((feature) => <article className="feature-card" key={feature.title}><div className="feature-icon"><feature.icon size={19}/></div><h3>{feature.title}</h3><p>{feature.body}</p></article>)}</div></section>
    <section id="start" className="start-section"><div><div className="section-kicker">{tr?"DAKİKALAR İÇİNDE BAŞLA":"START IN MINUTES"}</div><h2>{tr?"Kaho Game API ile geliştir.":"Build with Kaho Game API."}</h2><p>{tr?"Hesap oluştur, API anahtarı üret ve ilk isteğini gönder. Hazır olduğunda platformun tamamını Docker ile kendi sunucunda çalıştır.":"Create an account, generate an API key and make your first request. Self-host the full platform with Docker when you're ready."}</p></div><div className="start-code"><div className="code-top"><Code2 size={15}/> {tr?"İLK API İSTEĞİN":"YOUR FIRST REQUEST"}</div><code>curl https://YOUR-VERCEL-DOMAIN.vercel.app/api/v1/games \<br/>&nbsp; -H "Authorization: Bearer YOUR_KEY"</code><div className="code-foot"><Database size={14}/> PostgreSQL <Globe2 size={14}/> OpenAPI reference</div></div></section>
    <footer className="landing-footer"><span>© 2026 Kaho Game API</span><span>{tr?"Açık kaynak, geliştirici odaklı.":"Open source, developer-first."}</span><span>Built by Kahoera</span></footer>
  </main>;
}
