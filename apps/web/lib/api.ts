// The Next.js catch-all route proxies API requests to Fastify on this deployment.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
const trMessages: Record<string, string> = {
  'Email or password is incorrect.': 'E-posta adresi veya şifre hatalı.',
  'This account has been disabled.': 'Bu hesap devre dışı bırakılmış.',
  'Please sign in to continue.': 'Devam etmek için giriş yapmalısın.',
  'Your session has expired. Please sign in again.': 'Oturumunun süresi doldu. Lütfen yeniden giriş yap.',
  'An account with this email already exists.': 'Bu e-posta adresiyle zaten bir hesap bulunuyor.',
  'You can have up to 5 active API keys.': 'En fazla 5 aktif API anahtarın olabilir.',
  'API key was not found or is already revoked.': 'API anahtarı bulunamadı veya zaten iptal edilmiş.',
  'The requested route does not exist.': 'İstenen API yolu bulunamadı.',
  'An unexpected server error occurred.': 'Beklenmeyen bir sunucu hatası oluştu.',
  'A valid API key is required.': 'Geçerli bir API anahtarı gerekli.',
  'This API key has reached its daily request limit.': 'Bu API anahtarının günlük istek kotası doldu.',
  'The API is temporarily unavailable for scheduled maintenance.': 'API planlı bakım nedeniyle geçici olarak kullanılamıyor.'
};
function localizeError(message: string, status: number): string {
  if (typeof window === 'undefined' || window.localStorage.getItem('kaho-language-v2') === 'en') return message;
  if (trMessages[message]) return trMessages[message];
  if (status === 401) return 'Giriş bilgileri geçersiz veya oturumun sona ermiş.';
  if (status === 403) return 'Bu işlemi gerçekleştirmek için yetkin yok.';
  if (status === 404) return 'İstenen kayıt veya sayfa bulunamadı.';
  if (status === 429) return 'Çok fazla istek gönderildi. Biraz sonra tekrar dene.';
  if (status >= 500) return 'Sunucuda bir sorun oluştu. Lütfen daha sonra tekrar dene.';
  return message;
}
export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(API_URL + path, { ...init, credentials: 'include', cache: 'no-store', headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    const message = payload?.error?.message || payload?.message || ('Request failed (' + response.status + ')');
    throw new Error(localizeError(message, response.status));
  }
  return payload as T;
}
