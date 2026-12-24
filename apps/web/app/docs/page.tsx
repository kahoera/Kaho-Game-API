"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLanguage } from "@/components/providers";
import { ArrowLeft, ArrowRight, BookOpen, Code2, Copy, ExternalLink, FileJson, Globe2, KeyRound, LockKeyhole, Server, ShieldCheck, Terminal, Zap } from "lucide-react";
const BASE = "https://kahogameapi.vercel.app";
const CURL = 'curl "https://kahogameapi.vercel.app/api/v1/minecraft/server/mc.hypixel.net" \\\n  -H "Authorization: Bearer kaho_live_YOUR_SECRET"';
function CopyButton({value,label}:{value:string;label:string}) { return <button className="docs-copy" onClick={()=>navigator.clipboard.writeText(value)}><Copy size={13}/>{label}</button>; }
function Code({label,value,children}:{label:string;value?:string;children:ReactNode}) { return <div className="docs-code"><div className="docs-code-head"><span><Terminal size={13}/>{label}</span>{value&&<CopyButton value={value} label="Copy"/>}</div><pre>{children}</pre></div>; }
function Endpoint({path,title,desc,tr}:{path:string;title:string;desc:string;tr:boolean}) { return <article className="docs-endpoint"><div className="docs-endpoint-top"><span className="docs-method">GET</span><code>{path}</code><span className="docs-auth"><LockKeyhole size={11}/>{tr?"API anahtarı":"API key"}</span></div><h3>{title}</h3><p>{desc}</p></article>; }
export default function DocsPage() {
 const {language}=useLanguage(); const tr=language==="tr";
 return <div className="docs-layout">
  <aside className="docs-sidebar"><div className="docs-sidebar-label">{tr?"BU SAYFADA":"ON THIS PAGE"}</div>
   <a href="#overview" className="docs-side-link active"><BookOpen size={14}/>{tr?"Genel bakış":"Overview"}</a>
   <a href="#quick-start" className="docs-side-link"><Zap size={14}/>{tr?"Hızlı başlangıç":"Quick start"}</a>
   <a href="#endpoints" className="docs-side-link"><Globe2 size={14}/>{tr?"Endpoint kataloğu":"Endpoints"}</a>
   <a href="#responses" className="docs-side-link"><FileJson size={14}/>{tr?"Yanıt formatı":"Responses"}</a>
   <a href="#security" className="docs-side-link"><ShieldCheck size={14}/>{tr?"Güvenlik":"Security"}</a>
   <div className="docs-sidebar-bottom"><div className="docs-sidebar-note"><span className="status-dot"/><div><strong>v0.1.0</strong><small>{tr?"İlk API sürümü":"Initial API release"}</small></div></div><a href="/reference" target="_blank" rel="noreferrer" className="docs-sidebar-reference">{tr?"Etkileşimli API referansı":"Interactive API reference"}<ExternalLink size={12}/></a></div>
  </aside>
  <div className="docs-main">
   <section id="overview" className="docs-hero"><div className="docs-breadcrumb"><span>{tr?"Geliştirici kaynakları":"Developer resources"}</span><span>/</span><strong>{tr?"Dokümantasyon":"Documentation"}</strong></div>
    <div className="docs-hero-kicker"><span className="status-dot"/>{tr?"GELİŞTİRİCİ MERKEZİ":"DEVELOPER HUB"}</div>
    <h1>{tr?"Dokümantasyon.":"Documentation."}</h1><p>{tr?"Kaho Game API'yi dakikalar içinde entegre et. Kimlik doğrulamadan ilk isteğine kadar ihtiyacın olan her şey burada.":"Integrate Kaho Game API in minutes. Everything from authentication to your first request, in one place."}</p>
    <div className="docs-hero-meta"><span><ShieldCheck size={13}/> REST API</span><span><FileJson size={13}/> JSON</span><span><Globe2 size={13}/> HTTPS</span></div>
    <div className="docs-base-card"><div><span className="docs-label">{tr?"TEMEL ADRES":"BASE URL"}</span><code>{BASE}/api/v1</code></div><CopyButton value={BASE+"/api/v1"} label={tr?"Adresi kopyala":"Copy URL"}/></div>
   </section>
   <section id="quick-start" className="docs-section"><div className="docs-section-heading"><div><span className="docs-section-index">01 / GET STARTED</span><h2>{tr?"Hızlı başlangıç":"Quick start"}</h2><p>{tr?"İlk isteğini üç adımda gönder.":"Make your first request in three steps."}</p></div><span className="docs-heading-icon"><Zap size={18}/></span></div>
    <div className="docs-steps">
     <div className="docs-step"><span>01</span><div><strong>{tr?"API anahtarı oluştur":"Create an API key"}</strong><p>{tr?"Hesap oluştur ve panelden yeni bir anahtar üret.":"Create an account and generate a key from your dashboard."}</p><Link href="/dashboard/keys">{tr?"Anahtar yönetimine git":"Open API keys"} <ArrowRight size={12}/></Link></div></div>
     <div className="docs-step"><span>02</span><div><strong>{tr?"İsteğini doğrula":"Authenticate your request"}</strong><p>{tr?"Anahtarını Authorization başlığına ekle.":"Add your key to the Authorization header."}</p><code>Bearer kaho_live_YOUR_SECRET</code></div></div>
     <div className="docs-step"><span>03</span><div><strong>{tr?"Veriyi al":"Get your data"}</strong><p>{tr?"İlgili endpoint'e GET isteği gönder.":"Send a GET request to an endpoint."}</p><code>GET /minecraft/server/:host</code></div></div>
    </div><Code label="CURL · MINECRAFT SERVER" value={CURL}>{CURL}</Code>
   </section>
   <section id="endpoints" className="docs-section"><div className="docs-section-heading"><div><span className="docs-section-index">02 / API REFERENCE</span><h2>{tr?"Endpoint kataloğu":"Endpoint catalogue"}</h2><p>{tr?"v0.1.0 sürümünde kullanılabilen endpoint'ler.":"Endpoints currently available in v0.1.0."}</p></div><span className="docs-heading-icon"><Server size={18}/></span></div>
    <div className="docs-endpoints-grid">
     <Endpoint tr={tr} path="/games" title={tr?"Oyun sağlayıcıları":"Game providers"} desc={tr?"Kullanılabilir oyun sağlayıcılarını listeler.":"Lists available game providers."}/>
     <Endpoint tr={tr} path="/minecraft/server/:host" title={tr?"Minecraft sunucu durumu":"Minecraft server status"} desc={tr?"Java sunucusunun çevrimiçi durumunu, oyuncu sayısını ve gecikmesini getirir.":"Returns Java server status, player counts and latency."}/>
     <Endpoint tr={tr} path="/minecraft/player/:username" title={tr?"Oyuncu profili":"Player profile"} desc={tr?"Kullanıcı adına göre Mojang oyuncu profilini getirir.":"Fetches a Mojang player profile by username."}/>
     <Endpoint tr={tr} path="/minecraft/uuid/:username" title={tr?"Oyuncu UUID":"Player UUID"} desc={tr?"Oyuncunun UUID ve güncel kullanıcı adını döndürür.":"Returns the player's UUID and current username."}/>
    </div><div className="docs-inline-tip">ⓘ {tr?"Tüm endpoint yolları /api/v1 önekiyle çağrılır. Minecraft sunucu sorgusunda isteğe bağlı port parametresi kullanabilirsin.":"Prefix endpoint paths with /api/v1. Minecraft server lookups also accept an optional port query parameter."}</div>
   </section>
   <section id="responses" className="docs-section"><div className="docs-section-heading"><div><span className="docs-section-index">03 / DATA FORMAT</span><h2>{tr?"Yanıt formatı":"Response format"}</h2><p>{tr?"Başarılı istekler standart bir JSON yanıtı döndürür.":"Successful requests return a consistent JSON response."}</p></div><span className="docs-heading-icon"><Code2 size={18}/></span></div>
    <Code label="200 · APPLICATION/JSON">{JSON.stringify({success:true,game:"minecraft",data:{edition:"java",online:true,players:{online:42,max:100},latency:38},meta:{cached:false,responseTime:85}},null,2)}</Code>
    <div className="docs-response-grid"><div><strong><span className="docs-type type-bool">boolean</span> success</strong><p>{tr?"İsteğin başarılı olup olmadığını belirtir.":"Indicates whether the request succeeded."}</p></div><div><strong><span className="docs-type type-object">object</span> data</strong><p>{tr?"Endpoint'e özel oyun verilerini içerir.":"Contains endpoint-specific game data."}</p></div><div><strong><span className="docs-type type-object">object</span> meta</strong><p>{tr?"Önbellek ve yanıt süresi bilgilerini içerir.":"Contains cache and response-time metadata."}</p></div></div>
   </section>
   <section id="security" className="docs-section"><div className="docs-section-heading"><div><span className="docs-section-index">04 / SECURITY</span><h2>{tr?"Güvenlik ve kimlik doğrulama":"Security & authentication"}</h2><p>{tr?"API anahtarını güvenli şekilde sakla ve her istekte gönder.":"Store your API key securely and send it with every request."}</p></div><span className="docs-heading-icon"><KeyRound size={18}/></span></div>
    <div className="docs-security-card"><div className="docs-security-icon"><LockKeyhole size={18}/></div><div><strong>{tr?"Anahtarını istemci tarafında yayınlama.":"Never expose your API key in client-side code."}</strong><p>{tr?"API anahtarını backend ortam değişkeninde sakla. Her istekte Authorization: Bearer başlığını gönder. Anahtarın açığa çıktıysa panelden iptal edip yenisini oluştur.":"Store your API key in a backend environment variable. Send it using the Authorization: Bearer header. If a key is exposed, revoke it in your dashboard and create a new one."}</p></div></div>
    <div className="docs-planned"><div><span className="docs-section-index">{tr?"YOL HARİTASI":"ROADMAP"}</span><strong>{tr?"Sıradaki sağlayıcılar":"On the roadmap"}</strong><p>{tr?"Minecraft Bedrock, Steam, CS2 ve Valorant entegrasyonları planlanıyor; henüz kullanılabilir endpoint değiller.":"Minecraft Bedrock, Steam, CS2 and Valorant integrations are planned, but are not available endpoints yet."}</p></div><span className="docs-planned-pill">IN DEVELOPMENT</span></div>
   </section>
   <footer className="docs-footer"><Link href="/dashboard"><ArrowLeft size={14}/>{tr?"Panele dön":"Back to dashboard"}</Link><a href="/reference" target="_blank" rel="noreferrer">{tr?"OpenAPI referansı":"OpenAPI reference"}<ExternalLink size={13}/></a><span>© 2026 Kaho Game API</span></footer>
  </div>
 </div>;
}