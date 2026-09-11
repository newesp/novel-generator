import { useState, type ReactNode } from 'react';
import { Cloud, LogIn, LogOut } from 'lucide-react';
import { useCloudAuth } from '../../lib/cloud/auth';
import { cloudClient } from '../../lib/cloud/client';
import { t } from '../../lib/language-policy';
import { useSettingsStore } from '../../stores/settingsStore';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../common/Button';
import { clearSessionKeys } from '../../lib/cloud/session-key-vault';

export function CloudAuthGate({ children }: { children: ReactNode }) {
  const { status, user, error, signInWithGoogle, signOut } = useCloudAuth();
  const locale = useSettingsStore((state) => state.generalPrefs.interfaceLocale);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!cloudClient) return children;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  if (status !== 'allowed') {
    const denied = status === 'denied';
    return (
      <main className="cloud-auth-page">
        <section className="cloud-auth-card" aria-live="polite">
          <Cloud size={34} strokeWidth={1.6} />
          <h1>{t('cloud.signInTitle', undefined, locale)}</h1>
          <p>{denied ? t('cloud.notAllowed', undefined, locale) : t('cloud.signInDescription', undefined, locale)}</p>
          {status === 'loading' ? (
            <span className="cloud-auth-status">{t('common.loading', undefined, locale)}</span>
          ) : (
            <Button variant="primary" disabled={busy} onClick={() => void run(signInWithGoogle)}>
              <LogIn size={16} /> {t('cloud.signInWithGoogle', undefined, locale)}
            </Button>
          )}
          {(error || actionError) && <div className="cloud-auth-error">{error || actionError}</div>}
        </section>
      </main>
    );
  }

  const handleSignOut = async () => {
    clearSessionKeys();
    await signOut();
    useProjectStore.setState({ books: [], project: null, chapters: [], characters: [], currentChapterVersions: [] });
    useUIStore.getState().setView('home');
  };

  return (
    <>
      {children}
      <div className="cloud-session-pill">
        <span title={user?.email}>{user?.email}</span>
        <button type="button" disabled={busy} onClick={() => void run(handleSignOut)} title={t('cloud.signOut', undefined, locale)} aria-label={t('cloud.signOut', undefined, locale)}>
          <LogOut size={15} />
        </button>
      </div>
    </>
  );
}
