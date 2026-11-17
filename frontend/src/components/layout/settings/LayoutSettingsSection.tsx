
import type { SettingsPanelModel } from './useSettingsPanelModel';

export function LayoutSettingsSection({ model }: { model: SettingsPanelModel }) {
  const { t, theme, uiDispatch } = model;
  return (
    <>
        {/* Layout */}
        <div className="settings-card bg-white rounded-[22px] shadow-sm border border-gray-100 p-3">
          <h4 className="text-sm font-semibold text-gray-800 mb-3">{t('document.layout.title')}</h4>
          <div className="space-y-3">
            {/* 字段标签 */}
            <div>
              <span className="text-xs text-gray-500 font-medium mb-1.5 block">{t('document.layout.fieldLabel')}</span>
              <div className="flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'icon' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'icon'
                      ? 'bg-white text-gray-800 shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-gray-500 hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
                  }`}
                >
                  {t('document.layout.iconMode')}
                </button>
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'text' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'text'
                      ? 'bg-white text-gray-800 shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-gray-500 hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
                  }`}
                >
                  {t('document.layout.textMode')}
                </button>
                <button
                  onClick={() => uiDispatch({ type: 'SET_PERSONAL_HEADER', payload: { fieldDisplayMode: 'none' } })}
                  className={`theme-color-transition flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium ${
                    theme.personalHeader.fieldDisplayMode === 'none'
                      ? 'bg-white text-gray-800 shadow-sm hover:!text-[var(--theme-accent)]'
                      : 'text-gray-500 hover:text-[var(--theme-accent)] dark:hover:!text-[var(--theme-accent)]'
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
