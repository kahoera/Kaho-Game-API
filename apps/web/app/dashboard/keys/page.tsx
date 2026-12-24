"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers";
import { Modal } from "@/components/modal";

type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  dailyLimit: number;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export default function KeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("Production");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);
  const { language } = useLanguage();
  const tr = language === "tr";

  async function load() {
    try {
      const response = await api<{ data: ApiKey[] }>("/account/keys");
      setKeys(response.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load keys.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await api<{ data: { secret: string } }>("/account/keys", {
        method: "POST",
        body: JSON.stringify({ name })
      });
      setSecret(response.data.secret);
      setShowCreate(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create key.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmRevoke() {
    if (!revokeTarget) return;
    setBusy(true);
    setError("");
    try {
      await api(`/account/keys/${revokeTarget.id}`, { method: "DELETE" });
      setRevokeTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not revoke key.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError(tr ? "Panoya kopyalanamadı." : "Could not copy to clipboard.");
    }
  }

  return (
    <div className="content-stack">
      <div className="page-heading">
        <div>
          <div className="section-kicker">ACCESS MANAGEMENT</div>
          <h1>{tr ? "API anahtarları" : "API keys"}</h1>
          <p>{tr ? "Uygulamalarını Kaho Game API platformuna güvenli şekilde bağla." : "Create and manage the credentials used by your integrations."}</p>
        </div>
        <span className="count-pill">{keys.filter(key => !key.revokedAt).length} / 5 {tr ? "aktif" : "active"}</span>
      </div>

      {error && <div className="notice notice-error">{error}</div>}

      <section className="panel create-key-panel">
        <div className="panel-heading">
          <div>
            <h2>{tr ? "Yeni anahtar oluştur" : "Generate a new key"}</h2>
            <p>{tr ? "Her entegrasyon için ayrı bir anahtar kullan." : "Use a separate credential for each integration."}</p>
          </div>
          <span className="feature-icon"><Plus size={18} /></span>
        </div>
        <div className="key-create-cta">
          <div className="field-hint">
            <ShieldCheck size={14} />
            {tr ? "Gizli anahtar yalnızca oluşturulduğunda bir kez gösterilir." : "Your secret is shown only once, immediately after creation."}
          </div>
          <button className="button button-primary" type="button" onClick={() => { setError(""); setShowCreate(true); }}>
            <Plus size={16} />{tr ? "Anahtar oluştur" : "Create API key"}
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{tr ? "Anahtarların" : "Your keys"}</h2>
            <p>{tr ? "Aktif ve iptal edilmiş API anahtarları" : "Active and revoked API credentials"}</p>
          </div>
          <span className="panel-chip"><KeyRound size={13} /> {keys.length} {tr ? "toplam" : "total"}</span>
        </div>
        {keys.length === 0 ? (
          <div className="empty-state">
            <KeyRound size={24} />
            <strong>{tr ? "Henüz API anahtarı oluşturmadın" : "No API keys yet"}</strong>
            <span>{tr ? "İlk anahtarını yukarıdaki düğmeden oluştur." : "Generate your first key using the button above."}</span>
          </div>
        ) : (
          <div className="key-list">
            {keys.map(key => (
              <div className={`key-row ${key.revokedAt ? "revoked" : ""}`} key={key.id}>
                <div className="key-icon"><KeyRound size={18} /></div>
                <div className="key-info">
                  <strong>{key.name}</strong>
                  <code>{key.prefix}••••••••••••</code>
                  <small>{tr ? "Oluşturuldu" : "Created"} {new Date(key.createdAt).toLocaleDateString()} · {key.dailyLimit.toLocaleString()} {tr ? "istek/gün" : "requests/day"}</small>
                </div>
                <div className="key-state">
                  {key.revokedAt
                    ? <span className="status-failed">{tr ? "İptal edildi" : "Revoked"}</span>
                    : <span className="system-state">{tr ? "Aktif" : "Active"}</span>}
                </div>
                {!key.revokedAt && (
                  <button className="icon-button danger-button" type="button" title={tr ? "Anahtarı iptal et" : "Revoke key"} onClick={() => setRevokeTarget(key)}>
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={showCreate}
        eyebrow="NEW CREDENTIAL"
        title={tr ? "API anahtarı oluştur" : "Create API key"}
        description={tr ? "Anahtarını hangi uygulama veya proje için kullandığını belirten bir isim ver." : "Choose a name that identifies the app or project using this key."}
        onClose={() => !busy && setShowCreate(false)}
      >
        <form className="modal-form" onSubmit={create}>
          <label className="grow-field">
            {tr ? "Anahtar adı" : "Key name"}
            <input value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={40} required placeholder="Production app" autoFocus />
          </label>
          <div className="modal-note"><ShieldCheck size={15} />{tr ? "Gizli anahtarın tam değeri yalnızca bir kez gösterilir." : "The full secret value will only be shown once."}</div>
          <div className="modal-actions">
            <button className="button button-quiet" type="button" onClick={() => setShowCreate(false)} disabled={busy}>{tr ? "Vazgeç" : "Cancel"}</button>
            <button className="button button-primary" type="submit" disabled={busy}><Plus size={15} />{busy ? (tr ? "Oluşturuluyor…" : "Generating…") : (tr ? "Oluştur" : "Generate key")}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(secret)}
        eyebrow="ONE-TIME SECRET"
        title={tr ? "Yeni anahtarın hazır" : "Your new key is ready"}
        description={tr ? "Bu gizli anahtar yalnızca bir kez gösterilir. Pencereyi kapatmadan önce güvenli bir yere kaydet." : "This secret is shown only once. Save it somewhere safe before closing this dialog."}
        onClose={() => setSecret("")}
      >
        <div className="modal-warning"><AlertTriangle size={16} />{tr ? "Sayfadan ayrıldıktan sonra bu değeri tekrar görüntüleyemezsin." : "You will not be able to view this value again later."}</div>
        <div className="secret-copy modal-secret-copy">
          <code>{secret}</code>
          <button className="button button-primary" type="button" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? (tr ? "Kopyalandı" : "Copied") : (tr ? "Kopyala" : "Copy")}</button>
        </div>
        <div className="modal-actions">
          <button className="button button-primary" type="button" onClick={() => setSecret("")}>{tr ? "Kaydettim, kapat" : "I've saved it, close"}</button>
        </div>
      </Modal>

      <Modal
        open={Boolean(revokeTarget)}
        eyebrow="SECURITY CONFIRMATION"
        title={tr ? "API anahtarı iptal edilsin mi?" : "Revoke this API key?"}
        description={tr ? `“${revokeTarget?.name ?? ""}” anahtarı iptal edildiğinde bu anahtarı kullanan istekler artık çalışmaz.` : `Requests using “${revokeTarget?.name ?? ""}” will stop working immediately after revocation.`}
        onClose={() => !busy && setRevokeTarget(null)}
        size="sm"
      >
        <div className="modal-actions">
          <button className="button button-quiet" type="button" onClick={() => setRevokeTarget(null)} disabled={busy}>{tr ? "Vazgeç" : "Cancel"}</button>
          <button className="button button-danger" type="button" onClick={confirmRevoke} disabled={busy}>{busy ? (tr ? "İptal ediliyor…" : "Revoking…") : (tr ? "Anahtarı iptal et" : "Revoke key")}</button>
        </div>
      </Modal>
    </div>
  );
}
