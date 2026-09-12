import { useEffect, useMemo, useState } from 'react';
import { CircleHelp, Plus, Trash2 } from 'lucide-react';
import { t } from '../../lib/language-policy';
import { LLM_PROVIDER_DEFAULTS, LLM_PROVIDER_LABELS } from '../../lib/llm-provider-defaults';
import type { LLMProvider } from '../../types';
import {
  deleteCloudLLMProfile,
  listCloudLLMProfiles,
  saveCloudLLMProfile,
  verifyCloudLLMProfile,
  type CloudLLMProfile,
} from '../../lib/cloud/llm-profiles';
import { deleteSessionKey, getSessionKey, setSessionKey } from '../../lib/cloud/session-key-vault';
import {
  decryptApiKey,
  deleteEncryptedApiKey,
  encryptApiKey,
  loadEncryptedApiKey,
  saveEncryptedApiKey,
} from '../../lib/cloud/encrypted-key-store';
import { useCloudAuth } from '../../lib/cloud/auth';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';

interface Props {
  open: boolean;
  onClose(): void;
}

function newProfile(): CloudLLMProfile {
  return {
    id: crypto.randomUUID(),
    name: 'OpenAI',
    provider: 'custom',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    temperature: 0.7,
    maxTokens: 4096,
    timeoutSec: 120,
  };
}

export function CloudLLMSettingsModal({ open, onClose }: Props) {
  const locale = useSettingsStore((state) => state.generalPrefs.interfaceLocale);
  const { user } = useCloudAuth();
  const userId = user?.id ?? null;
  const [profiles, setProfiles] = useState<CloudLLMProfile[]>([]);
  const [savedProfileIds, setSavedProfileIds] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [hasEncryptedKey, setHasEncryptedKey] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const selected = useMemo(
    () => profiles.find((profile) => profile.id === selectedId) ?? null,
    [profiles, selectedId],
  );

  useEffect(() => {
    if (!open) return;
    setBusy(true);
    setMessage(null);
    void listCloudLLMProfiles()
      .then((loaded) => {
        const next = loaded.length > 0 ? loaded : [newProfile()];
        setProfiles(next);
        setSavedProfileIds(new Set(loaded.map((profile) => profile.id)));
        setSelectedId(next[0].id);
        setApiKey(getSessionKey(next[0].id));
        setHasEncryptedKey(Boolean(userId && loadEncryptedApiKey(userId, next[0].id)));
      })
      .catch((error) => setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) }))
      .finally(() => setBusy(false));
  }, [open, userId]);

  const updateSelected = (patch: Partial<CloudLLMProfile>) => {
    if (!selected) return;
    setProfiles((current) => current.map((profile) => profile.id === selected.id ? { ...profile, ...patch } : profile));
  };

  const select = (profileId: string) => {
    setSelectedId(profileId);
    setApiKey(getSessionKey(profileId));
    setHasEncryptedKey(Boolean(userId && loadEncryptedApiKey(userId, profileId)));
    setPassword('');
    setMessage(null);
  };

  const add = () => {
    if (selected && !savedProfileIds.has(selected.id)) {
      setMessage({ ok: false, text: t('cloud.finishDraftFirst', undefined, locale) });
      return;
    }
    const profile = newProfile();
    setProfiles((current) => [...current, profile]);
    select(profile.id);
  };

  const save = async () => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await saveCloudLLMProfile(selected);
      setSavedProfileIds((current) => new Set(current).add(selected.id));
      setMessage({ ok: true, text: t('cloud.profileSaved', undefined, locale) });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await saveCloudLLMProfile(selected);
      setSavedProfileIds((current) => new Set(current).add(selected.id));
      const text = await verifyCloudLLMProfile(selected.id);
      setMessage({ ok: true, text: t('cloud.profileVerified', { response: text }, locale) });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!selected) return;
    const isSaved = savedProfileIds.has(selected.id);
    if (isSaved && !confirm(t('prefsLlm.deleteConfirm', { name: selected.name }, locale))) return;
    setBusy(true);
    setMessage(null);
    try {
      if (isSaved) await deleteCloudLLMProfile(selected.id);
      deleteSessionKey(selected.id);
      if (userId) deleteEncryptedApiKey(userId, selected.id);
      setSavedProfileIds((current) => {
        const nextIds = new Set(current);
        nextIds.delete(selected.id);
        return nextIds;
      });
      const remaining = profiles.filter((profile) => profile.id !== selected.id);
      const next = remaining.length > 0 ? remaining : [newProfile()];
      setProfiles(next);
      select(next[0].id);
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  const remember = async () => {
    if (!selected || !user) return;
    setBusy(true);
    setMessage(null);
    try {
      const encrypted = await encryptApiKey(password, user.id, selected.id, apiKey);
      saveEncryptedApiKey(user.id, selected.id, encrypted);
      setHasEncryptedKey(true);
      setPassword('');
      setMessage({ ok: true, text: t('cloud.keyRemembered', undefined, locale) });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    if (!selected || !user) return;
    const encrypted = loadEncryptedApiKey(user.id, selected.id);
    if (!encrypted) return;
    setBusy(true);
    setMessage(null);
    try {
      const unlocked = await decryptApiKey(encrypted, password, user.id, selected.id);
      setSessionKey(selected.id, unlocked);
      setApiKey(unlocked);
      setPassword('');
      setMessage({ ok: true, text: t('cloud.keyUnlocked', undefined, locale) });
    } catch {
      setMessage({ ok: false, text: t('cloud.keyUnlockFailed', undefined, locale) });
    } finally {
      setBusy(false);
    }
  };

  const forget = () => {
    if (!selected || !user) return;
    deleteEncryptedApiKey(user.id, selected.id);
    setHasEncryptedKey(false);
    setPassword('');
    setMessage({ ok: true, text: t('cloud.keyForgotten', undefined, locale) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('cloud.profileTitle', undefined, locale)}
      footer={<Button variant="secondary" onClick={onClose}>{t('backup.close', undefined, locale)}</Button>}
    >
      <div className="cloud-profile-form">
        <div className="cloud-profile-manager">
          <label className="form-label" htmlFor="cloud-profile-select">{t('cloud.savedProfiles', undefined, locale)}</label>
          <div className="cloud-profile-selector">
            <select id="cloud-profile-select" className="form-input" value={selectedId} onChange={(event) => select(event.target.value)} disabled={busy}>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}{savedProfileIds.has(profile.id) ? '' : ` · ${t('cloud.unsaved', undefined, locale)}`}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void remove()}
              disabled={busy}
              title={savedProfileIds.has(selectedId) ? t('cloud.deleteCurrentProfile', undefined, locale) : t('cloud.discardDraft', undefined, locale)}
              aria-label={savedProfileIds.has(selectedId) ? t('cloud.deleteCurrentProfile', undefined, locale) : t('cloud.discardDraft', undefined, locale)}
            ><Trash2 size={15} /></Button>
          </div>
          <div className="cloud-profile-manager-footer">
            <span className={savedProfileIds.has(selectedId) ? 'cloud-profile-status saved' : 'cloud-profile-status draft'}>
              {savedProfileIds.has(selectedId) ? t('cloud.saved', undefined, locale) : t('cloud.unsavedProfile', undefined, locale)}
            </span>
            <Button variant="text" size="sm" onClick={add} disabled={busy} title={!savedProfileIds.has(selectedId) ? t('cloud.finishDraftFirst', undefined, locale) : undefined}>
              <Plus size={15} /> {t('cloud.addAnotherProfile', undefined, locale)}
            </Button>
          </div>
        </div>
        {selected && (
          <>
            <Input label={t('prefsLlm.profileName', undefined, locale)} value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} />
            <label className="form-label">
              {t('prefsLlm.provider', undefined, locale)}
              <select
                className="form-input"
                value={selected.provider}
                onChange={(event) => {
                  const provider = event.target.value as LLMProvider;
                  const defaults = LLM_PROVIDER_DEFAULTS[provider];
                  updateSelected({ provider, name: defaults.name, baseUrl: defaults.baseUrl, model: defaults.model });
                }}
              >
                {(['custom', 'google', 'grok', 'anthropic'] as LLMProvider[]).map((provider) => (
                  <option key={provider} value={provider}>{LLM_PROVIDER_LABELS[provider]}</option>
                ))}
              </select>
            </label>
            <Input label={t('prefsLlm.baseUrl', undefined, locale)} value={selected.baseUrl} onChange={(event) => updateSelected({ baseUrl: event.target.value })} />
            <Input label={t('prefsLlm.model', undefined, locale)} value={selected.model} onChange={(event) => updateSelected({ model: event.target.value })} />
            <Input
              label={t('prefsLlm.timeout', undefined, locale)}
              type="number"
              min="30"
              max="300"
              value={String(selected.timeoutSec)}
              onChange={(event) => updateSelected({ timeoutSec: Math.max(30, Math.min(300, Number(event.target.value) || 30)) })}
            />
            <Input
              label="API Key"
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setSessionKey(selected.id, event.target.value);
              }}
            />
            <p className="cloud-key-note">{t('cloud.sessionKeyNotice', undefined, locale)}</p>
            <div className="cloud-key-lock">
              <div className="cloud-key-lock-heading">
                <strong>{t('cloud.localEncryptionTitle', undefined, locale)}</strong>
                <span className="cloud-help-icon" title={t('cloud.unlockPasswordHelp', undefined, locale)} aria-label={t('cloud.unlockPasswordHelp', undefined, locale)}>
                  <CircleHelp size={15} />
                </span>
              </div>
              <p className="cloud-key-note">{t('cloud.unlockPasswordHelp', undefined, locale)}</p>
              <Input
                label={t('cloud.unlockPassword', undefined, locale)}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <div className="cloud-profile-actions">
                {hasEncryptedKey && <Button variant="secondary" onClick={() => void unlock()} disabled={busy || !password} title={!password ? t('cloud.passwordRequired', undefined, locale) : undefined}>{t('cloud.unlockKey', undefined, locale)}</Button>}
                <Button variant="secondary" onClick={() => void remember()} disabled={busy || !password || !apiKey} title={!password || !apiKey ? t('cloud.keyAndPasswordRequired', undefined, locale) : undefined}>{t('cloud.rememberKey', undefined, locale)}</Button>
                {hasEncryptedKey && <Button variant="secondary" onClick={forget} disabled={busy}>{t('cloud.forgetKey', undefined, locale)}</Button>}
              </div>
            </div>
            <div className="cloud-profile-actions">
              <Button variant="secondary" onClick={() => void save()} disabled={busy}>{t('cloud.saveOnly', undefined, locale)}</Button>
              <Button variant="primary" onClick={() => void verify()} disabled={busy || !apiKey} title={!apiKey ? t('cloud.keyRequired', undefined, locale) : undefined}>{t('cloud.saveAndVerify', undefined, locale)}</Button>
            </div>
          </>
        )}
        {message && <div className={message.ok ? 'cloud-profile-ok' : 'cloud-auth-error'}>{message.text}</div>}
      </div>
    </Modal>
  );
}
