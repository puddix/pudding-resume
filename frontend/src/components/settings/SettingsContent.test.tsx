import { cleanup, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../utils/i18n';
import { api } from '../../utils/api';
import { loadSettings } from '../../utils/localSettings';
import { usesOfficialAI } from '../../api/pudding';
import type { UserProfile } from '../../types/auth';
import { ToastProvider } from '../common/Toast';
import { SettingsContent } from './SettingsContent';
import { SETTINGS_SECTION_IDS } from './settingsNavigation';

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('../../api/ai', () => ({ fetchAiModels: async () => ({ models: ['model-a', 'model-b'] }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

function renderSettings() {
  render(<ToastProvider><SettingsContent isLoggedIn={false} profile={null} /></ToastProvider>);
  return userEvent.setup();
}

describe('SettingsContent', () => {
  it('defaults to scrolling and remembers a guest opting out', async () => {
    const user = renderSettings();
    const toggle = () => screen.getByRole('switch', { name: '模块展开自动置顶' });
    expect(toggle()).toBeChecked();
    await user.click(toggle());
    expect(loadSettings()?.auto_scroll_section).toBe(false);
    cleanup();
    renderSettings();
    expect(toggle()).not.toBeChecked();
  });

  it('sends an explicit false value for an account without the new preference', async () => {
    const put = vi.spyOn(api, 'put').mockResolvedValue({});
    const user = userEvent.setup();
    render(<ToastProvider><SettingsContent isLoggedIn profile={{ id: 'alice' } as UserProfile} /></ToastProvider>);
    const toggle = screen.getByRole('switch', { name: '模块展开自动置顶' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(put).toHaveBeenCalledWith('/api/user/preferences', { auto_scroll_section: false });
    expect(loadSettings()?.auto_scroll_section).toBe(false);
  });

  it('switches between official and custom AI without clearing the saved key', async () => {
    const user = userEvent.setup();
    const profile = { id: 'alice' } as UserProfile;
    const view = <ToastProvider><SettingsContent isLoggedIn profile={profile} /></ToastProvider>;
    const { unmount } = render(view);
    const toggle = screen.getByRole('switch', { name: '启用自定义 AI 服务商' });
    const fields = [
      screen.getByLabelText('接口地址'), screen.getByLabelText('API Key'), screen.getByLabelText('模型名称'),
      screen.getByRole('button', { name: '选择 AI 服务商' }), screen.getByRole('button', { name: '获取模型' }),
    ];
    expect(toggle).not.toBeChecked();
    expect(usesOfficialAI('alice')).toBe(true);
    fields.forEach(field => expect(field).toBeDisabled());
    await user.click(toggle);
    fields.forEach(field => expect(field).toBeEnabled());
    expect(usesOfficialAI('alice')).toBe(false);
    await user.type(screen.getByLabelText('API Key'), 'test-value');
    await user.click(toggle);
    fields.forEach(field => expect(field).toBeDisabled());
    expect(usesOfficialAI('alice')).toBe(true);
    unmount();
    render(view);
    expect(screen.getByLabelText('API Key')).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: '启用自定义 AI 服务商' }));
    expect(screen.getByLabelText('API Key')).toHaveValue('test-value');
  });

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

  it('tabs directly from the API URL to the key and keeps providers accessible with arrow keys', async () => {
    const user = renderSettings();
    const url = screen.getByLabelText('接口地址');
    await user.click(url);
    await user.tab();
    expect(screen.getByLabelText('API Key')).toHaveFocus();
    expect(screen.getByRole('button', { name: '选择 AI 服务商' })).toHaveAttribute('aria-expanded', 'false');
    await user.tab({ shift: true });
    expect(url).toHaveFocus();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(url).toHaveValue('https://api.deepseek.com/v1');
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
