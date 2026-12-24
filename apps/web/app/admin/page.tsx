"use client";

import { useEffect, useState } from "react";
import { Activity, KeyRound, Users, Zap, Shield, AlertCircle, ShieldAlert } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/components/providers";
import { Modal } from "@/components/modal";

type AdminData = {
  users: number;
  activeKeys: number;
  requests: number;
  todayRequests: number;
  recentRequests: { method: string; path: string; statusCode: number; durationMs: number; createdAt: string }[];
  popularPaths: { path: string; count: number }[];
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  isDisabled: boolean;
  createdAt: string;
  _count: { apiKeys: number; requests: number };
};

type PendingAction =
  | { type: "limit"; user: UserRow }
  | { type: "disable"; user: UserRow; disabled: boolean };

export default function AdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [error, setError] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [dailyLimit, setDailyLimit] = useState("1000");
  const [busy, setBusy] = useState(false);
  const { language } = useLanguage();
  const tr = language === "tr";

  useEffect(() => {
    Promise.all([
      api<{ data: AdminData }>("/admin/overview"),
      api<{ data: UserRow[] }>("/admin/users")
    ])
      .then(([overview, accountList]) => {
        setData(overview.data);
        setUsers(accountList.data);
      })
      .catch(e => setError(e instanceof Error ? e.message : "Could not load admin data."));
  }, []);

  async function update(id: string, body: Record<string, unknown>): Promise<boolean> {
    try {
      await api(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      const response = await api<{ data: UserRow[] }>("/admin/users");
      setUsers(response.data);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
      return false;
    }
  }

  async function confirmAction() {
    if (!pendingAction) return;
    setBusy(true);
    setError("");

    let succeeded = false;
    if (pendingAction.type === "limit") {
      const value = Number(dailyLimit);
      if (!Number.isInteger(value) || value < 100 || value > 1_000_000) {
        setError(tr ? "100 ile 1.000.000 arasında geçerli bir limit gir." : "Enter a whole number between 100 and 1,000,000.");
        setBusy(false);
        return;
      }
      succeeded = await update(pendingAction.user.id, { dailyLimit: value });
    } else {
      succeeded = await update(pendingAction.user.id, { isDisabled: pendingAction.disabled });
    }

    if (succeeded) setPendingAction(null);
    setBusy(false);
  }

  const isLimitAction = pendingAction?.type === "limit";
  const isDisabling = pendingAction?.type === "disable" && pendingAction.disabled;

  return (
    <div className="content-stack">
      <div className="page-heading">
        <div>
          <div className="section-kicker">PLATFORM CONTROL</div>
          <h1>{tr ? "Yönetim paneli" : "Admin overview"}</h1>
          <p>{tr ? "Kaho Game API kullanıcılarını ve genel kullanımı yönet." : "Monitor platform activity and manage user access."}</p>
        </div>
        <span className="admin-pill"><Shield size={14} /> ADMIN</span>
      </div>

      {error && <div className="notice notice-error"><AlertCircle size={16} />{error}</div>}

      <div className="stats-grid four-stats">
        <AdminStat icon={Users} label={tr ? "Kullanıcılar" : "Users"} value={data?.users ?? "—"} />
        <AdminStat icon={KeyRound} label={tr ? "Aktif anahtarlar" : "Active keys"} value={data?.activeKeys ?? "—"} />
        <AdminStat icon={Activity} label={tr ? "Toplam istek" : "Total requests"} value={data?.requests ?? "—"} />
        <AdminStat icon={Zap} label={tr ? "Bugünkü istekler" : "Requests today"} value={data?.todayRequests ?? "—"} />
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{tr ? "Kullanıcı yönetimi" : "User management"}</h2>
            <p>{tr ? "İlk 100 hesap" : "Latest 100 accounts"}</p>
          </div>
          <span className="panel-chip"><Users size={13} />{users.length}</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{tr ? "KULLANICI" : "USER"}</th>
                <th>{tr ? "ROL" : "ROLE"}</th>
                <th>{tr ? "ANAHTAR" : "KEYS"}</th>
                <th>{tr ? "İSTEK" : "REQUESTS"}</th>
                <th>{tr ? "DURUM" : "STATUS"}</th>
                <th>{tr ? "İŞLEM" : "ACTION"}</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.name}</strong>
                    <small className="table-subline">{user.email}</small>
                  </td>
                  <td>{user.role}</td>
                  <td>{user._count.apiKeys}</td>
                  <td>{user._count.requests}</td>
                  <td><span className={user.isDisabled ? "status-failed" : "status-success"}>{user.isDisabled ? (tr ? "Devre dışı" : "Disabled") : (tr ? "Aktif" : "Active")}</span></td>
                  <td>
                    {user.role !== "ADMIN" && (
                      <div className="admin-actions">
                        <button
                          className="small-action"
                          type="button"
                          onClick={() => {
                            setError("");
                            setDailyLimit("1000");
                            setPendingAction({ type: "limit", user });
                          }}
                        >
                          {tr ? "Limit" : "Set limit"}
                        </button>
                        <button
                          className="small-action"
                          type="button"
                          onClick={() => {
                            setError("");
                            setPendingAction({ type: "disable", user, disabled: !user.isDisabled });
                          }}
                        >
                          {user.isDisabled ? (tr ? "Etkinleştir" : "Enable") : (tr ? "Devre dışı bırak" : "Disable")}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{tr ? "En çok kullanılan endpoint’ler" : "Popular endpoints"}</h2>
            <p>{tr ? "İstek günlüklerine göre" : "Based on recorded API requests"}</p>
          </div>
        </div>
        {!data ? (
          <div className="empty-state">Loading…</div>
        ) : data.popularPaths.length === 0 ? (
          <div className="empty-state">{tr ? "Henüz istek verisi yok." : "No request data yet."}</div>
        ) : (
          <div className="popular-list">
            {data.popularPaths.map((item, index) => (
              <div className="popular-row" key={item.path}>
                <span className="popular-rank">0{index + 1}</span>
                <code>{item.path}</code>
                <strong>{item.count.toLocaleString()}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(pendingAction)}
        eyebrow="USER ACCESS"
        title={isLimitAction
          ? (tr ? "Günlük istek limitini ayarla" : "Set daily request limit")
          : (isDisabling ? (tr ? "Kullanıcı devre dışı bırakılsın mı?" : "Disable this user?")
            : (tr ? "Kullanıcı yeniden etkinleştirilsin mi?" : "Enable this user?"))}
        description={isLimitAction
          ? (tr ? `${pendingAction?.user.name ?? "Kullanıcı"} için aktif API anahtarlarının günlük istek sınırını belirle.` : `Set the daily request quota for active API keys owned by ${pendingAction?.user.name ?? "this user"}.`)
          : (isDisabling
            ? (tr ? `${pendingAction?.user.name ?? "Bu kullanıcı"} hesabı devre dışı bırakılacak ve API erişimi engellenecek.` : `${pendingAction?.user.name ?? "This user"} will lose access to the platform and API.`)
            : (tr ? `${pendingAction?.user.name ?? "Bu kullanıcı"} hesabının erişimi yeniden açılacak.` : `${pendingAction?.user.name ?? "This user"} will regain platform and API access.`))}
        onClose={() => !busy && setPendingAction(null)}
        size="sm"
      >
        {isLimitAction ? (
          <form className="modal-form" onSubmit={event => { event.preventDefault(); void confirmAction(); }}>
            <label className="grow-field">
              {tr ? "Günlük istek limiti" : "Daily request limit"}
              <input type="number" min={100} max={1000000} step={1} value={dailyLimit} onChange={event => setDailyLimit(event.target.value)} required autoFocus />
            </label>
            <div className="modal-note"><ShieldAlert size={15} />{tr ? "İzin verilen aralık: 100 – 1.000.000 istek/gün." : "Allowed range: 100 – 1,000,000 requests per day."}</div>
            <div className="modal-actions">
              <button className="button button-quiet" type="button" onClick={() => setPendingAction(null)} disabled={busy}>{tr ? "Vazgeç" : "Cancel"}</button>
              <button className="button button-primary" type="submit" disabled={busy}>{busy ? (tr ? "Kaydediliyor…" : "Saving…") : (tr ? "Limiti kaydet" : "Save limit")}</button>
            </div>
          </form>
        ) : (
          <div className="modal-actions">
            <button className="button button-quiet" type="button" onClick={() => setPendingAction(null)} disabled={busy}>{tr ? "Vazgeç" : "Cancel"}</button>
            <button className={isDisabling ? "button button-danger" : "button button-primary"} type="button" onClick={() => void confirmAction()} disabled={busy}>
              {busy ? (tr ? "İşleniyor…" : "Applying…") : (isDisabling ? (tr ? "Hesabı devre dışı bırak" : "Disable user") : (tr ? "Hesabı etkinleştir" : "Enable user"))}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function AdminStat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) {
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17} /></span></div>
      <strong>{value}</strong>
      <small>Platform-wide</small>
    </article>
  );
}
