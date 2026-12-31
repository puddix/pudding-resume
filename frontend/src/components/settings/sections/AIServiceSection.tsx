import { useRef, useState } from 'react';
import { Boxes, Check, ChevronDown, KeyRound, Link2, Loader2, Plug, RefreshCw, Sparkles } from 'lucide-react';
import { selectOfficialAI, usesOfficialAI } from '../../../api/pudding';
import { SettingsRow, SettingsSection } from '../SettingsSection';
import { AI_PROVIDER_OPTIONS } from '../settingsConstants';
import type { SettingsPreferences } from '../useSettingsPreferences';

export function AIServiceSection({ settings, accountId }: { settings: SettingsPreferences; accountId?: string }) {
  const {
    t, modelDropdownRef, apiUrlRef, handleApiUrlChange, handleApiKeyChange, handleModelChange,
    handleFetchModels, handleSelectModel, aiServiceApiUrl, aiServiceApiKey, aiServiceModel,
    fetchingModels, availableModels, modelDropdownOpen, setModelDropdownOpen,
    apiUrlDropdownOpen, setApiUrlDropdownOpen,
  } = settings;
  const providerButton = useRef<HTMLButtonElement>(null);
  const fetchButton = useRef<HTMLButtonElement>(null);
  const [custom, setCustom] = useState(() => !settings.isLoggedIn || (!!accountId && !usesOfficialAI(accountId)));

  function toggleCustom() {
    if (!accountId) return;
    const enabled = !custom;
    selectOfficialAI(accountId, !enabled);
    setCustom(enabled);
    setApiUrlDropdownOpen(false);
    setModelDropdownOpen(false);
  }

  return (
    <SettingsSection id="ai-service" icon={Sparkles} title={t('aiService.title')} description={t('aiService.desc')}>
      {settings.isLoggedIn && (
        <SettingsRow icon={Plug} title={t('aiService.custom')} description={t(custom ? 'aiService.customHint' : 'aiService.officialHint')}>
          <button type="button" role="switch" className="settings-switch"
            aria-label={t('aiService.custom')} aria-checked={custom} aria-controls="ai-custom-fields"
            disabled={!accountId} onClick={toggleCustom}>
            <span aria-hidden />
          </button>
        </SettingsRow>
      )}
      <fieldset id="ai-custom-fields" disabled={!custom} className="admin-form settings-ai-form">
        <div className="min-w-0">
          <label htmlFor="ai-api-url" className="admin-label">
            <Link2 size={14} aria-hidden />{t('aiService.apiUrl')}
          </label>
          <div
            className="settings-provider"
            ref={apiUrlRef}
            onBlur={event => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setApiUrlDropdownOpen(false);
            }}
            onKeyDown={event => {
              if (apiUrlDropdownOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                event.preventDefault();
                const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('#ai-providers button'));
                const index = options.findIndex(option => option === event.target);
                const next = event.key === 'ArrowDown' ? (index + 1) % options.length : index <= 0 ? options.length - 1 : index - 1;
                options[next]?.focus();
              }
              if (apiUrlDropdownOpen && event.key === 'Escape') {
                setApiUrlDropdownOpen(false);
                if (event.target instanceof HTMLButtonElement) {
                  providerButton.current?.focus({ preventScroll: true });
                }
              }
            }}
          >
            <input
              id="ai-api-url"
              className="admin-input"
              type="url"
              value={aiServiceApiUrl}
              onChange={event => handleApiUrlChange(event.target.value)}
              onFocus={() => setApiUrlDropdownOpen(true)}
              onClick={() => setApiUrlDropdownOpen(true)}
              placeholder="https://api.openai.com/v1"
              autoComplete="off"
            />
            <button
              ref={providerButton}
              tabIndex={-1}
              type="button"
              aria-label={t('aiService.providers')}
              aria-expanded={apiUrlDropdownOpen}
              aria-controls="ai-providers"
              onClick={() => setApiUrlDropdownOpen(open => !open)}
            >
              <ChevronDown size={15} aria-hidden />
            </button>
            <div id="ai-providers" className="admin-list-dropdown" hidden={!apiUrlDropdownOpen}>
              {AI_PROVIDER_OPTIONS.map(provider => {
                const selected = aiServiceApiUrl === provider.url;
                return (
                  <button
                    key={provider.name}
                    tabIndex={-1}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      handleApiUrlChange(provider.url);
                      setApiUrlDropdownOpen(false);
                      providerButton.current?.focus({ preventScroll: true });
                    }}
                  >
                    <img src={provider.icon} alt="" className="h-6 w-6 shrink-0 rounded" />
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block font-medium">{provider.name}</span>
                      <span className="block truncate text-xs text-[var(--list-muted)]">{provider.url}</span>
                    </span>
                    {selected && <Check size={15} aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="admin-label">
            <KeyRound size={14} aria-hidden /><label htmlFor="ai-api-key">API Key</label>
            <small id="ai-api-key-hint">{t('aiService.apiKeyHint')}</small>
          </div>
          <input
            id="ai-api-key"
            aria-describedby="ai-api-key-hint"
            className="admin-input"
            type="password"
            value={aiServiceApiKey}
            onChange={event => handleApiKeyChange(event.target.value)}
            placeholder="sk-..."
          />
        </div>

        <div className="col-span-full min-w-0">
          <label htmlFor="ai-model-name" className="admin-label">
            <Boxes size={14} aria-hidden />{t('aiService.modelName')}
          </label>
          <div
            className="settings-model"
            ref={modelDropdownRef}
            onBlur={event => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setModelDropdownOpen(false);
            }}
            onKeyDown={event => {
              if (modelDropdownOpen && event.key === 'Escape') {
                setModelDropdownOpen(false);
                fetchButton.current?.focus({ preventScroll: true });
              }
            }}
          >
            <input
              id="ai-model-name"
              className="admin-input"
              type="text"
              value={aiServiceModel}
              onChange={event => handleModelChange(event.target.value)}
              placeholder="gpt-3.5-turbo"
            />
            <button
              ref={fetchButton}
              type="button"
              className="admin-list-control"
              onClick={handleFetchModels}
              disabled={fetchingModels}
              aria-expanded={modelDropdownOpen}
            >
              {fetchingModels ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              {t('aiService.fetchModels')}
            </button>
            {custom && modelDropdownOpen && (
              <div className="admin-list-dropdown">
                {availableModels.map((model, index) => (
                  <button
                    key={model}
                    type="button"
                    autoFocus={index === 0}
                    aria-pressed={model === aiServiceModel}
                    onClick={() => {
                      handleSelectModel(model);
                      fetchButton.current?.focus({ preventScroll: true });
                    }}
                  >
                    <span className="flex-1 break-all text-left">{model}</span>
                    {model === aiServiceModel && <Check size={15} aria-hidden />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </fieldset>
    </SettingsSection>
  );
}
