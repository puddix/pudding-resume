
import type { SettingsPanelModel } from './useSettingsPanelModel';

export function LayoutSettingsSection({ model }: { model: SettingsPanelModel }) {
  const { t, theme, uiDispatch } = model;
  return (
    <>
        {/* Layout */}
        <div className="settings-card bg-white rounded-[22px] shadow-sm border border-gray-100 p-3">
          <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-3">{t('document.layout.title')}</h4>
          <div className="space-y-3">
            {/* 字段标签 */}
            <div>
              <span className="text-xs text-[var(--text-secondary)] font-medium mb-1.5 block">{t('document.layout.fieldLabel')}</span>
              <div className="flex rounded-lg border border-[var(--border-soft)] bg-[var(--bg-card-muted)] p-0.5">
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'icon' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'icon'
                      ? 'bg-white text-[var(--text-primary)] shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
                  }`}
                >
                  {t('document.layout.iconMode')}
                </button>
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'text' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'text'
                      ? 'bg-white text-[var(--text-primary)] shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
                  }`}
                >
                  {t('document.layout.textMode')}
                </button>
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'none' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'none'
                      ? 'bg-white text-[var(--text-primary)] shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
                  }`}
                >
                  {t('document.layout.noneMode')}
                </button>
              </div>
            </div>

          </div>
        </div>

    </>
  );
}
