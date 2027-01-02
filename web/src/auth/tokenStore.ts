/**
 * The only place that knows where the session token is. Session storage belongs to one tab, so an
 * admin and a recycler can be logged in side by side. The backend will use a secure cookie that
 * scripts cannot read. Then this file goes away.
 */
const key = 'ecovalyze.session';

export const tokenStore = {
  read: (): string | null => sessionStorage.getItem(key),
  save: (token: string): void => sessionStorage.setItem(key, token),
  clear: (): void => sessionStorage.removeItem(key),
};
