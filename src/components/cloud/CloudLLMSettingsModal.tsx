import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
  const [profiles, setProfiles] = useState<CloudLLMProfile[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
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
        setSelectedId(next[0].id);
        setApiKey(getSessionKey(next[0].id));
      })
      .catch((error) => setMessage({ ok: false, text: error instanceof Error ? error.message : String(error) }))
      .finally(() => setBusy(false));
  }, [open]);

  const updateSelected = (patch: Partial<CloudLLMProfile>) => {
    if (!selected) return;
    setProfiles((current) => current.map((profile) => profile.id === selected.id ? { ...profile, ...patch } : profile));
  };

  const select = (profileId: string) => {
    setSelectedId(profileId);
    setApiKey(getSessionKey(profileId));
    setMessage(null);
  };

  const add = () => {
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
    setBusy(true);
    setMessage(null);
    try {
      await deleteCloudLLMProfile(selected.id);
      deleteSessionKey(selected.id);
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('cloud.profileTitle', undefined, locale)}
      footer={<Button variant="secondary" onClick={onClose}>{t('backup.close', undefined, locale)}</Button>}
    >
      <div className="cloud-profile-form">
        <div className="cloud-profile-selector">
          <select className="form-input" value={selectedId} onChange={(event) => select(event.target.value)} disabled={busy}>
            {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
          <Button variant="secondary" size="sm" onClick={add} disabled={busy}><Plus size={15} /> {t('prefsLlm.addProfile', undefined, locale)}</Button>
          <Button variant="secondary" size="sm" onClick={() => void remove()} disabled={busy}><Trash2 size={15} /></Button>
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
              label="API Key"
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setSessionKey(selected.id, event.target.value);
              }}
            />
            <p className="cloud-key-note">{t('cloud.sessionKeyNotice', undefined, locale)}</p>
            <div className="cloud-profile-actions">
              <Button variant="secondary" onClick={() => void save()} disabled={busy}>{t('common.save', undefined, locale)}</Button>
              <Button variant="primary" onClick={() => void verify()} disabled={busy}>{t('prefsLlm.verify', undefined, locale)}</Button>
            </div>
          </>
        )}
        {message && <div className={message.ok ? 'cloud-profile-ok' : 'cloud-auth-error'}>{message.text}</div>}
      </div>
    </Modal>
  );
}
