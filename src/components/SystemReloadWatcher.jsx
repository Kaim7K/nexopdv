import { useEffect } from 'react';
import { nexoApi } from '@/api/nexoApi';
import { useAuth } from '@/lib/AuthContext';

const RELOAD_TOKEN_KEY = 'nexo:system-reload-token';
const CHECK_INTERVAL_MS = 60_000;
const ERROR_RETRY_MS = 5 * 60_000;

export default function SystemReloadWatcher() {
  const { user } = useAuth();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return undefined;

    let disposed = false;
    let checking = false;
    let reloadTimer;
    let nextCheckAt = 0;

    const checkForReload = async () => {
      const now = Date.now();
      if (
        document.visibilityState !== 'visible' ||
        checking ||
        reloadTimer ||
        now < nextCheckAt
      ) return;

      checking = true;
      nextCheckAt = now + CHECK_INTERVAL_MS;
      try {
        const status = await nexoApi.system.reloadStatus();
        if (disposed) return;

        const nextToken = String(status?.reload_token || '0');
        const currentToken = window.sessionStorage.getItem(RELOAD_TOKEN_KEY);
        if (currentToken === nextToken) return;

        window.sessionStorage.setItem(RELOAD_TOKEN_KEY, nextToken);
        if (currentToken !== null) {
          reloadTimer = window.setTimeout(() => window.location.reload(), 1_000);
        }
      } catch {
        nextCheckAt = Date.now() + ERROR_RETRY_MS;
      } finally {
        checking = false;
      }
    };

    // A checagem acompanha o uso da aba para o banco poder suspender quando o PDV está parado.
    void checkForReload();
    window.addEventListener('focus', checkForReload);
    document.addEventListener('visibilitychange', checkForReload);
    window.addEventListener('pointerdown', checkForReload, true);
    window.addEventListener('keydown', checkForReload, true);

    return () => {
      disposed = true;
      window.clearTimeout(reloadTimer);
      window.removeEventListener('focus', checkForReload);
      document.removeEventListener('visibilitychange', checkForReload);
      window.removeEventListener('pointerdown', checkForReload, true);
      window.removeEventListener('keydown', checkForReload, true);
    };
  }, [userId]);

  return null;
}
