export type SessionUser = { id: string; role: 'USER' | 'ADMIN' };
export type AuthenticatedApiKey = { id: string; userId: string; dailyLimit: number };
