"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/providers";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileJson,
  Globe2,
  KeyRound,
  LockKeyhole,
  Server,
  ShieldCheck,
  Terminal,
  Zap
} from "lucide-react";

const BASE = "https://kahogameapi.vercel.app";
const CURL = [
  'curl "https://kahogameapi.vercel.app/api/v1/minecraft/server/mc.hypixel.net" \\',
  '  -H "Authorization: Bearer kaho_live_YOUR_SECRET"'
].join("\n");

type CopyStatus = "idle" | "copied" | "error";

function CopyButton({
  value,
  label,
  copiedLabel,
  errorLabel
}: {
  value: string;
  label: string;
  copiedLabel: string;
  errorLabel: string;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    window.setTimeout(() => setStatus("idle"), 2200);
  }

  return (
    <button
      className={`docs-copy ${status === "copied" ? "is-copied" : ""} ${status === "error" ? "has-error" : ""}`}
      type="button"
      onClick={copyValue}
      aria-live="polite"
    >
      {status === "copied" ? <Check size={15} /> : <Copy size={15} />}
      {status === "copied" ? copiedLabel : status === "error" ? errorLabel : label}
    </button>
  );
}

function Code({
  label,
  value,
  children,
  tr
}: {
  label: string;
  value?: string;
  children: ReactNode;
  tr: boolean;
}) {
  return (
    <div className="docs-code">
      <div className="docs-code-head">
        <span><Terminal size={15} />{label}</span>
        {value && (
          <CopyButton
            value={value}
            label={tr ? "Kodu kopyala" : "Copy code"}
            copiedLabel={tr ? "Kopyalandı" : "Copied"}
            errorLabel={tr ? "Kopyalanamadı" : "Copy failed"}
          />
        )}
      </div>
      <pre>{children}</pre>
    </div>
  );
}

function Endpoint({
  path,
  title,
  desc,
  tr
}: {
  path: string;
  title: string;
  desc: string;
  tr: boolean;
}) {
  return (
    <article className="docs-endpoint">
      <div className="docs-endpoint-top">
        <span className="docs-method">GET</span>
        <code>{path}</code>
      </div>
      <div className="docs-endpoint-copy">
        <h3>{title}</h3>
        <p>{desc}</p>
      </div>
      <span className="docs-auth"><LockKeyhole size={13} />{tr ? "API anahtarı gerekli" : "API key required"}</span>
    </article>
  );
}

const SECTION_IDS = ["overview", "quick-start", "endpoints", "responses", "security"] as const;

export default function DocsPage() {
  const { language } = useLanguage();
  const tr = language === "tr";
  const [activeSection, setActiveSection] = useState<string>("overview");

  useEffect(() => {
    const elements = SECTION_IDS
      .map(id => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-16% 0px -70% 0px", threshold: 0 }
    );

    elements.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const navItems = [
    { id: "overview", label: tr ? "Genel bakış" : "Overview", icon: BookOpen },
    { id: "quick-start", label: tr ? "Hızlı başlangıç" : "Quick start", icon: Zap },
    { id: "endpoints", label: tr ? "Endpoint'ler" : "Endpoints", icon: Globe2 },
    { id: "responses", label: tr ? "Yanıt formatı" : "Responses", icon: FileJson },
    { id: "security", label: tr ? "Güvenlik" : "Security", icon: ShieldCheck }
  ];

  const endpoints = [
    {
      path: "/games",
      title: tr ? "Oyun sağlayıcıları" : "Game providers",
      desc: tr ? "Platformda kullanılabilir oyun sağlayıcılarını listeler." : "Lists the game providers currently available on the platform."
    },
    {
      path: "/minecraft/server/:host",
      title: tr ? "Minecraft sunucu durumu" : "Minecraft server status",
      desc: tr ? "Java sunucusunun çevrimiçi durumunu, oyuncu sayısını ve gecikmesini getirir." : "Returns Java server availability, player counts and latency."
    },
    {
      path: "/minecraft/player/:username",
      title: tr ? "Oyuncu profili" : "Player profile",
      desc: tr ? "Kullanıcı adına göre Mojang oyuncu profilini getirir." : "Fetches a Mojang player profile by username."
    },
    {
      path: "/minecraft/uuid/:username",
      title: tr ? "Oyuncu UUID" : "Player UUID",
      desc: tr ? "Oyuncunun UUID ve güncel kullanıcı adını döndürür." : "Returns the player's UUID and current username."
    }
  ];

  const responseExample = JSON.stringify({
    success: true,
    game: "minecraft",
    data: {
      edition: "java",
      online: true,
      players: { online: 42, max: 100 },
      latency: 38
    },
    meta: { cached: false, responseTime: 85 }
  }, null, 2);

  return (
    <div className="docs-page">
      <aside className="docs-sidebar">
        <div className="docs-sidebar-label">{tr ? "DOKÜMANTASYON" : "DOCUMENTATION"}</div>
        <nav aria-label={tr ? "Dokümantasyon bölümleri" : "Documentation sections"}>
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`docs-side-link ${activeSection === item.id ? "active" : ""}`}
                aria-current={activeSection === item.id ? "location" : undefined}
              >
                <Icon size={16} />
                <span>{item.label}</span>
                {activeSection === item.id && <span className="docs-side-indicator" />}
              </a>
            );
          })}
        </nav>
        <div className="docs-sidebar-bottom">
          <div className="docs-sidebar-note">
            <span className="status-dot" />
            <div>
              <strong>v0.1.0</strong>
              <small>{tr ? "İlk API sürümü" : "Initial API release"}</small>
            </div>
          </div>
          <a href="/reference" target="_blank" rel="noreferrer" className="docs-sidebar-reference">
            {tr ? "Etkileşimli API referansı" : "Interactive API reference"}
            <ExternalLink size={14} />
          </a>
        </div>
      </aside>

      <main className="docs-main">
        <section id="overview" className="docs-hero docs-anchor-section">
          <div className="docs-breadcrumb">
            <span>{tr ? "Geliştirici kaynakları" : "Developer resources"}</span>
            <span aria-hidden="true">/</span>
            <strong>{tr ? "Dokümantasyon" : "Documentation"}</strong>
          </div>

          <div className="docs-hero-kicker"><span className="status-dot" />{tr ? "GELİŞTİRİCİ MERKEZİ" : "DEVELOPER HUB"}</div>
          <h1>{tr ? <>Geliştirmeye <span>buradan başla.</span></> : <>Build with <span>clarity.</span></>}</h1>
          <p>
            {tr
              ? "Kaho Game API'yi uygulamana entegre etmek için ihtiyacın olan temel bilgiler. Kimlik doğrulamadan ilk isteğine kadar her şey tek bir yerde."
              : "Everything you need to integrate Kaho Game API into your application, from authentication to your first request."}
          </p>

          <div className="docs-hero-meta">
            <span><ShieldCheck size={15} /> REST API</span>
            <span><FileJson size={15} /> {tr ? 'JSON yanıtları' : 'JSON responses'}</span>
            <span><Globe2 size={15} /> HTTPS</span>
          </div>

          <div className="docs-base-card">
            <div>
              <span className="docs-label">{tr ? "TEMEL API ADRESİ" : "BASE URL"}</span>
              <code>{BASE}/api/v1</code>
            </div>
            <CopyButton
              value={BASE + "/api/v1"}
              label={tr ? "Adresi kopyala" : "Copy URL"}
              copiedLabel={tr ? "Kopyalandı" : "Copied"}
              errorLabel={tr ? "Kopyalanamadı" : "Copy failed"}
            />
          </div>
        </section>

        <section id="quick-start" className="docs-section docs-anchor-section">
          <div className="docs-section-heading">
            <div>
              <span className="docs-section-index">{tr ? '01 / BAŞLANGIÇ' : '01 / GET STARTED'}</span>
              <h2>{tr ? "İlk isteğini gönder." : "Make your first request."}</h2>
              <p>{tr ? "Üç basit adımda API'ye bağlan." : "Connect to the API in three simple steps."}</p>
            </div>
            <span className="docs-heading-icon"><Zap size={20} /></span>
          </div>

          <div className="docs-steps">
            <article className="docs-step">
              <span className="docs-step-number">01</span>
              <div>
                <h3>{tr ? "API anahtarı oluştur" : "Create an API key"}</h3>
                <p>{tr ? "Hesap oluştur ve panelinden yeni bir anahtar üret." : "Create an account and generate a key from your dashboard."}</p>
                <Link href="/dashboard/keys">{tr ? "Anahtar yönetimine git" : "Manage API keys"} <ArrowRight size={14} /></Link>
              </div>
            </article>
            <article className="docs-step">
              <span className="docs-step-number">02</span>
              <div>
                <h3>{tr ? "İsteğini doğrula" : "Authenticate your request"}</h3>
                <p>{tr ? "Anahtarını Authorization başlığıyla gönder." : "Send your key in the Authorization header."}</p>
                <code>Bearer kaho_live_YOUR_SECRET</code>
              </div>
            </article>
            <article className="docs-step">
              <span className="docs-step-number">03</span>
              <div>
                <h3>{tr ? "Yanıtı işle" : "Work with the response"}</h3>
                <p>{tr ? "İlgili endpoint'e GET isteği gönder ve JSON verisini kullan." : "Call an endpoint with GET and use the returned JSON data."}</p>
                <code>GET /minecraft/server/:host</code>
              </div>
            </article>
          </div>

          <Code label="CURL · MINECRAFT SERVER" value={CURL} tr={tr}>{CURL}</Code>
        </section>

        <section id="endpoints" className="docs-section docs-anchor-section">
          <div className="docs-section-heading">
            <div>
              <span className="docs-section-index">{tr ? '02 / API REFERANSI' : '02 / API REFERENCE'}</span>
              <h2>{tr ? "Endpoint kataloğu." : "Explore the endpoints."}</h2>
              <p>{tr ? "v0.1.0 sürümünde kullanılabilen istek yolları." : "Request paths available in v0.1.0."}</p>
            </div>
            <span className="docs-heading-icon"><Server size={20} /></span>
          </div>

          <div className="docs-auth-note">
            <LockKeyhole size={17} />
            <p>{tr ? "Bu bölümdeki tüm endpoint'ler API anahtarı gerektirir. Anahtarını Authorization: Bearer başlığıyla gönder." : "All endpoints in this section require an API key. Send it using the Authorization: Bearer header."}</p>
          </div>

          <div className="docs-endpoints-list">
            {endpoints.map(endpoint => (
              <Endpoint key={endpoint.path} {...endpoint} tr={tr} />
            ))}
          </div>

          <div className="docs-inline-tip">
            <span className="docs-tip-icon">i</span>
            <p>
              {tr
                ? "Tüm yollar /api/v1 önekiyle çağrılır. Minecraft sunucu sorgularında isteğe bağlı port parametresi de kullanabilirsin."
                : "Prefix every path with /api/v1. Minecraft server lookups also support an optional port parameter."}
            </p>
          </div>
        </section>

        <section id="responses" className="docs-section docs-anchor-section">
          <div className="docs-section-heading">
            <div>
              <span className="docs-section-index">{tr ? '03 / VERİ FORMATI' : '03 / DATA FORMAT'}</span>
              <h2>{tr ? "Tutarlı JSON yanıtları." : "Consistent JSON responses."}</h2>
              <p>{tr ? "Başarılı bir isteğin örnek yanıt yapısı." : "An example of the response structure returned by a successful request."}</p>
            </div>
            <span className="docs-heading-icon"><FileJson size={20} /></span>
          </div>

          <Code
            label="200 · APPLICATION/JSON"
            value={responseExample}
            tr={tr}
          >
            {responseExample}
          </Code>

          <div className="docs-response-grid">
            <article>
              <span className="docs-type type-bool">BOOLEAN</span>
              <h3>success</h3>
              <p>{tr ? "İsteğin başarılı olup olmadığını belirtir." : "Indicates whether the request succeeded."}</p>
            </article>
            <article>
              <span className="docs-type type-object">OBJECT</span>
              <h3>data</h3>
              <p>{tr ? "Endpoint'e özel oyun verilerini içerir." : "Contains endpoint-specific game data."}</p>
            </article>
            <article>
              <span className="docs-type type-object">OBJECT</span>
              <h3>meta</h3>
              <p>{tr ? "Önbellek ve yanıt süresi gibi ek bilgileri içerir." : "Contains cache and response-time metadata."}</p>
            </article>
          </div>
        </section>

        <section id="security" className="docs-section docs-anchor-section">
          <div className="docs-section-heading">
            <div>
              <span className="docs-section-index">{tr ? '04 / GÜVENLİK' : '04 / SECURITY'}</span>
              <h2>{tr ? "Anahtarını güvende tut." : "Keep your key secure."}</h2>
              <p>{tr ? "Kimlik bilgilerini doğru şekilde sakla ve kullan." : "Store and use your credentials safely."}</p>
            </div>
            <span className="docs-heading-icon"><KeyRound size={20} /></span>
          </div>

          <div className="docs-security-card">
            <div className="docs-security-icon"><LockKeyhole size={20} /></div>
            <div>
              <h3>{tr ? "Gizli anahtarını istemci tarafında yayınlama." : "Never expose your secret key in client-side code."}</h3>
              <p>
                {tr
                  ? "API anahtarını backend ortam değişkeninde sakla. Her istekte Authorization: Bearer başlığını gönder. Anahtarın açığa çıktıysa panelden iptal edip yenisini oluştur."
                  : "Store your API key in a backend environment variable. Send it using the Authorization: Bearer header. If a key is exposed, revoke it in your dashboard and create a new one."}
              </p>
            </div>
          </div>

          <div className="docs-planned">
            <div>
              <span className="docs-section-index">{tr ? "YOL HARİTASI" : "ROADMAP"}</span>
              <h3>{tr ? "Geliştirme planında" : "On the roadmap"}</h3>
              <p>
                {tr
                  ? "Minecraft Bedrock, Steam, CS2 ve Valorant entegrasyonları planlanıyor. Bunlar henüz kullanılabilir endpoint'ler değil."
                  : "Minecraft Bedrock, Steam, CS2 and Valorant integrations are planned, but are not available endpoints yet."}
              </p>
            </div>
            <span className="docs-planned-pill">{tr ? "PLANLANIYOR" : "PLANNED"}</span>
          </div>
        </section>

        <footer className="docs-footer">
          <Link href="/dashboard"><ArrowLeft size={15} />{tr ? "Panele dön" : "Back to dashboard"}</Link>
          <a href="/reference" target="_blank" rel="noreferrer">{tr ? "OpenAPI referansı" : "OpenAPI reference"} <ExternalLink size={14} /></a>
          <span>© 2026 Kaho Game API</span>
        </footer>
      </main>
    </div>
  );
}
