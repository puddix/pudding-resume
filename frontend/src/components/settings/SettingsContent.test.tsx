import { cleanup, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { loadSettings } from '../../utils/localSettings';
import { ToastProvider } from '../common/Toast';
import { SettingsContent } from './SettingsContent';
import { SETTINGS_SECTION_IDS } from './settingsNavigation';

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('../../api/ai', () => ({ fetchAiModels: async () => ({ models: ['model-a', 'model-b'] }) }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderSettings() {
  render(<ToastProvider><SettingsContent isLoggedIn={false} profile={null} /></ToastProvider>);
  return userEvent.setup();
}

describe('SettingsContent', () => {
  it('keeps the named sections in navigation order and saves interval and export preferences', async () => {
    const user = renderSettings();
    expect(screen.getAllByRole('region').map(section => section.id)).toEqual(SETTINGS_SECTION_IDS);
    const preferences = within(screen.getByRole('region', { name: '偏好设置' }));
    const interval = preferences.getByRole('button', { name: '2 分钟' });
    await user.click(interval);
    expect(preferences.getByRole('option', { selected: true })).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(interval).toHaveTextContent('1 分钟');
    expect(interval).toHaveFocus();
    const toggle = preferences.getByRole('switch', { name: 'JSON 导出携带设置' });
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(loadSettings()).toMatchObject({ auto_save_interval: 60, export_json_with_settings: true });
  });

  it('allows selecting a provider and dismissing or choosing a fetched model', async () => {
    const user = renderSettings();
    const providers = screen.getByRole('button', { name: '选择 AI 服务商' });
    await user.click(providers);
    await user.click(screen.getByRole('button', { name: /DeepSeek/ }));
    expect(screen.getByLabelText('接口地址')).toHaveValue('https://api.deepseek.com/v1');
    expect(providers).toHaveAttribute('aria-expanded', 'false');
    await user.type(screen.getByLabelText('API Key'), 'test-value');
    const fetchModels = screen.getByRole('button', { name: '获取模型' });
    await user.click(fetchModels);
    expect(await screen.findByRole('button', { name: 'model-a' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(fetchModels).toHaveFocus();
    expect(fetchModels).toHaveAttribute('aria-expanded', 'false');
    await user.click(fetchModels);
    await user.click(await screen.findByRole('button', { name: 'model-b' }));
    expect(screen.getByLabelText('模型名称')).toHaveValue('model-b');
    expect(loadSettings()?.ai_service_model).toBe('model-b');
  });
});
