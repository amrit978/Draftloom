import { useEffect, useState } from 'react';
import { getBackend } from '../backend';
import type { AiProviderId } from '../core/ai/engine';
import type { ThemeMode } from '../core/model/types';
import { useAppStore } from '../store/useAppStore';
import { Modal } from './ui/Modal';

const THEMES: Array<{ id: ThemeMode; label: string; desc: string }> = [
  { id: 'light', label: 'Light (Drafting paper)', desc: 'Warm neutral surface with teal accent' },
  { id: 'dark', label: 'Dark (Matte slate)', desc: 'Low-glare charcoal surface' },
  { id: 'high-contrast', label: 'High contrast', desc: 'Pure black/white with amber focus rings' },
  { id: 'colorblind', label: 'Color-blind safe', desc: 'Okabe-Ito palette with distinct borders' },
];

export function SettingsModal() {
  const {
    activeModal,
    closeModal,
    theme,
    setTheme,
    reducedMotion,
    setReducedMotion,
    workspacePath,
  } = useAppStore();
  const open = activeModal === 'settings';

  const [keyStatus, setKeyStatus] = useState<Record<AiProviderId, boolean>>({
    ollama: true,
    openai: false,
    anthropic: false,
    gemini: false,
  });
  const [selectedProvider, setSelectedProvider] = useState<AiProviderId>('openai');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadKeys = async () => {
    const backend = getBackend();
    const [openai, anthropic, gemini] = await Promise.all([
      backend.getKeychainStatus('openai'),
      backend.getKeychainStatus('anthropic'),
      backend.getKeychainStatus('gemini'),
    ]);
    setKeyStatus({
      ollama: true,
      openai: openai.hasKey,
      anthropic: anthropic.hasKey,
      gemini: gemini.hasKey,
    });
  };

  useEffect(() => {
    if (open) {
      setStatusMsg(null);
      void loadKeys();
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Settings & accessibility"
      description="Local-only preferences. API keys are stored in the OS keychain and never written to SQLite or workspace files."
      widthClass="max-w-xl"
    >
      <div className="space-y-5 text-xs">
        <div>
          <h3 className="font-semibold mb-2">Theme</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Color theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={theme === t.id}
                className="dl-card p-2.5 text-left"
                style={{
                  borderColor: theme === t.id ? 'var(--accent)' : 'var(--border)',
                  background: theme === t.id ? 'var(--bg-active)' : 'var(--bg-surface)',
                }}
                onClick={() => setTheme(t.id)}
              >
                <div className="font-semibold">{t.label}</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {t.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="dl-card p-3 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold">Reduced motion</div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Disables UI transitions (also follows OS prefers-reduced-motion)
            </div>
          </div>
          <input
            id="reduced-motion-toggle"
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            aria-label="Enable reduced motion"
          />
        </div>

        <div className="dl-card p-3 space-y-2">
          <div className="font-semibold">Workspace folder</div>
          <div className="font-mono text-[11px] break-all" style={{ color: 'var(--ink-muted)' }}>
            {workspacePath}
          </div>
          <button
            type="button"
            className="dl-btn text-xs"
            onClick={async () => {
              const res = await getBackend().rebuildIndex();
              setStatusMsg(`Rebuilt index (${res.indexedCount} files in ${res.durationMs} ms).`);
            }}
          >
            Rebuild search index
          </button>
        </div>

        <div className="dl-card p-3 space-y-2.5">
          <div className="font-semibold">AI API keys (OS keychain)</div>
          <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
            {(['openai', 'anthropic', 'gemini'] as const).map((p) => (
              <div key={p} className="p-1.5 rounded border text-center" style={{ borderColor: 'var(--border)' }}>
                {p}: {keyStatus[p] ? 'stored' : 'not set'}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="keychain-provider" className="sr-only">
              AI provider
            </label>
            <select
              id="keychain-provider"
              className="dl-input text-xs"
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value as AiProviderId)}
            >
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="gemini">Gemini</option>
            </select>
            <label htmlFor="keychain-value" className="sr-only">
              API key
            </label>
            <input
              id="keychain-value"
              type="password"
              className="dl-input flex-1 min-w-36 text-xs"
              placeholder="Paste API key..."
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
            />
            <button
              type="button"
              className="dl-btn dl-btn-primary text-xs"
              disabled={!apiKeyInput.trim()}
              onClick={async () => {
                await getBackend().setApiKey(selectedProvider, apiKeyInput.trim());
                setApiKeyInput('');
                setStatusMsg(`Saved ${selectedProvider} key to keychain.`);
                await loadKeys();
              }}
            >
              Save key
            </button>
            {keyStatus[selectedProvider] && (
              <button
                type="button"
                className="dl-btn dl-btn-danger text-xs"
                onClick={async () => {
                  await getBackend().deleteApiKey(selectedProvider);
                  setStatusMsg(`Removed ${selectedProvider} key from keychain.`);
                  await loadKeys();
                }}
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {statusMsg && (
          <div
            className="p-2 rounded border text-xs"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
            role="status"
          >
            {statusMsg}
          </div>
        )}
      </div>
    </Modal>
  );
}
