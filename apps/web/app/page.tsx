"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/components/providers";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Database,
  Gamepad2,
  Github,
  Globe2,
  KeyRound,
  Menu,
  X
} from "lucide-react";
import { LanguageSwitch } from "@/components/language-switch";
import { BrandMark } from "@/components/brand-mark";

export default function HomePage() {
  const { language } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const tr = language === "tr";
  const responseExample = JSON.stringify({
    success: true,
    game: "minecraft",
    data: {
      edition: "java",
      online: true,
      players: { online: 42, max: 100 },
      latency: 38
    }
  }, null, 2);

  const features = tr
    ? [
        {
          icon: Gamepad2,
          title: "Minecraft verisi",
          body: "Java sunucu durumu, oyuncu profili ve UUID sorguları tek noktada."
        },
        {
          icon: Code2,
          title: "Tutarlı REST API",
          body: "Basit endpoint yolları ve uygulamalar arasında tekrar kullanabileceğin JSON yanıtları."
        },
        {
          icon: KeyRound,
          title: "Kontrol sende",
          body: "API anahtarlarını oluştur, kullanımını izle ve ihtiyaç duymadıklarını iptal et."
        },
        {
          icon: Github,
          title: "Açık kaynak",
          body: "Projeyi incele, geliştir ve Docker ile kendi sunucunda çalıştır."
        }
      ]
    : [
        {
          icon: Gamepad2,
          title: "Minecraft data",
          body: "Java server status, player profiles and UUID lookups in one place."
        },
        {
          icon: Code2,
          title: "Consistent REST API",
          body: "Simple endpoint paths and predictable JSON responses across your app."
        },
        {
          icon: KeyRound,
          title: "You stay in control",
          body: "Create API keys, monitor usage and revoke credentials whenever needed."
        },
        {
          icon: Github,
          title: "Open source",
          body: "Explore the code, contribute and self-host the platform with Docker."
        }
      ];

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <main className="landing">
      <header className={`landing-nav ${menuOpen ? "nav-open" : ""}`}>
        <Link href="/" className="brand" onClick={closeMenu} aria-label="Kaho Game API home">
          <BrandMark />
          <span>KAHO<span className="brand-light">GAME</span><small>API PLATFORM</small></span>
        </Link>

        <nav id="landing-navigation" aria-label={tr ? "Ana navigasyon" : "Main navigation"}>
          <a href="#features" onClick={closeMenu}>{tr ? "Özellikler" : "Features"}</a>
          <Link href="/docs" onClick={closeMenu}>{tr ? "Dokümantasyon" : "Documentation"}</Link>
          <a href="https://github.com/kahoera/Kaho-Game-API" target="_blank" rel="noreferrer" onClick={closeMenu}>
            GitHub <ArrowUpRight size={13} />
          </a>
        </nav>

        <div className="landing-actions">
          <LanguageSwitch />
          <Link className="button button-quiet nav-sign-in" href="/login">
            {tr ? "Giriş yap" : "Sign in"}
          </Link>
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={menuOpen ? (tr ? "Menüyü kapat" : "Close menu") : (tr ? "Menüyü aç" : "Open menu")}
            aria-expanded={menuOpen}
            aria-controls="landing-navigation"
            onClick={() => setMenuOpen(value => !value)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-glow" />
        <div className="eyebrow">
          <span className="status-dot" />
          {tr ? "AÇIK KAYNAK OYUN VERİSİ API'Sİ" : "OPEN-SOURCE GAME DATA API"}
          <span className="version-pill">v0.1.0</span>
        </div>

        <h1>
          {tr ? <>Tek API.<br /><span>Oyun verisi.</span></> : <>Game data.<br /><span>One API.</span></>}
        </h1>

        <p className="hero-copy">
          {tr
            ? "Minecraft Java sunucu durumunu ve oyuncu profillerini tek, tutarlı bir REST API üzerinden sorgula. Anahtarlarını ve kullanımını tek bir panelden yönet."
            : "Query Minecraft Java server status and player profiles through one consistent REST API. Manage your credentials and usage from a single developer workspace."}
        </p>

        <div className="hero-actions">
          <Link className="button button-primary button-large" href="/register">
            {tr ? "Hemen başla" : "Get started"} <ArrowRight size={17} />
          </Link>
          <Link className="button button-outline button-large" href="/docs">
            {tr ? "Dokümantasyonu incele" : "Explore documentation"}
          </Link>
        </div>

        <div className="hero-meta">
          <span><Check size={14} /> REST + JSON</span>
          <span><Check size={14} /> {tr ? "API anahtarı ile koruma" : "API key authentication"}</span>
          <span><Check size={14} /> {tr ? "Kendi sunucunda çalıştır" : "Self-hostable"}</span>
        </div>

        <div className="terminal-card" aria-label={tr ? "Örnek API yanıtı" : "Example API response"}>
          <div className="terminal-top">
            <div className="terminal-dots"><i /><i /><i /></div>
            <span>{tr ? "İSTEK ÖRNEĞİ" : "REQUEST EXAMPLE"}</span>
            <span className="terminal-live"><span className="status-dot" /> {tr ? "ÖRNEK YANIT" : "SAMPLE RESPONSE"}</span>
          </div>
          <div className="terminal-line">
            <span className="method">GET</span>
            <code>/api/v1/minecraft/server/mc.hypixel.net</code>
          </div>
          <div className="terminal-auth">
            <span>Authorization:</span> Bearer <span className="blurred">kaho_live_••••••••••••••••</span>
          </div>
          <div className="terminal-response">
            <div>
              <span className="response-label">{tr ? "YANIT ÖRNEĞİ" : "RESPONSE EXAMPLE"}</span>
              <span className="response-status">{tr ? "JSON" : "APPLICATION/JSON"}</span>
            </div>
            <pre>{responseExample}</pre>
          </div>
          <div className="terminal-footnote">
            {tr ? "Statik dokümantasyon örneği · Canlı sunucu verisi değildir" : "Static documentation example · Not live server data"}
          </div>
        </div>
      </section>

      <section id="features" className="features-section">
        <div className="section-kicker">{tr ? "PLATFORM" : "THE PLATFORM"}</div>
        <h2>
          {tr
            ? <>İhtiyacın olan oyun verisi.<br /><span>Gereksiz karmaşa olmadan.</span></>
            : <>The game data you need.<br /><span>Without the extra complexity.</span></>}
        </h2>
        <p className="section-intro">
          {tr
            ? "İlk entegrasyonundan günlük kullanımına kadar ihtiyacın olan temel araçlar."
            : "The essentials you need, from your first request to everyday integrations."}
        </p>
        <div className="feature-grid">
          {features.map(feature => (
            <article className="feature-card" key={feature.title}>
              <div className="feature-icon"><feature.icon size={20} strokeWidth={1.8} /></div>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="start" className="start-section">
        <div className="start-copy">
          <div className="section-kicker">{tr ? "İLK İSTEĞİNİ GÖNDER" : "YOUR FIRST REQUEST"}</div>
          <h2>{tr ? "Fikrine odaklan. API işini kolaylaştırsın." : "Focus on your idea. Let the API do the rest."}</h2>
          <p>
            {tr
              ? "Hesap oluştur, API anahtarını üret ve dokümantasyondaki endpoint'lerden birini çağır. Platformu Docker ile kendi sunucunda da çalıştırabilirsin."
              : "Create an account, generate an API key and call an endpoint from the docs. You can also run the platform on your own server with Docker."}
          </p>
          <Link className="text-link start-docs-link" href="/docs">
            {tr ? "Hızlı başlangıç rehberi" : "Read the quickstart guide"} <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="start-code">
          <div className="code-top"><Code2 size={15} /> {tr ? "İLK API İSTEĞİN" : "YOUR FIRST API REQUEST"}</div>
          <pre><code>{[
            'curl "https://kahogameapi.vercel.app/api/v1/minecraft/server/mc.hypixel.net" \\',
            '  -H "Authorization: Bearer YOUR_KEY"'
          ].join("\n")}</code></pre>
          <div className="code-foot">
            <span><Database size={14} /> PostgreSQL</span>
            <span><Globe2 size={14} /> OpenAPI</span>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <span>© 2026 Kaho Game API</span>
        <span>{tr ? "Açık kaynak. Geliştirici odaklı." : "Open source. Developer-first."}</span>
        <a href="https://github.com/kahoera/Kaho-Game-API" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={12} /></a>
      </footer>
    </main>
  );
}
