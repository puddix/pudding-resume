import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ExitConfirmProvider } from '../../components/common/ExitConfirmDialog';
import { triggerSave } from '../../components/common/SaveSync';
import { isLocalStorageEnabled } from '../../context/AuthContext';
import { useEditorLeaveGuard } from './useEditorLeaveGuard';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../components/common/SaveSync', () => ({ triggerSave: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ isLocalStorageEnabled: vi.fn() }));

const navigate = vi.fn();
function Editor({ loggedIn }: { loggedIn: boolean }) {
  const { navigateBackFromToolbar } = useEditorLeaveGuard({ isDirty: true, isLoggedIn: loggedIn, navigate });
  return <button onClick={navigateBackFromToolbar}>Back</button>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window.history, 'pushState').mockImplementation(() => {});
  vi.spyOn(window.history, 'forward').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each([false, true])('offers guests only discard and continue with local storage %s', async enabled => {
  vi.mocked(isLocalStorageEnabled).mockReturnValue(enabled);
  render(<ExitConfirmProvider><Editor loggedIn={false} /></ExitConfirmProvider>);
  fireEvent.click(screen.getByText('Back'));
  expect(screen.queryByText('button.saveAndExit')).toBeNull();
  expect(document.activeElement).toBe(screen.getByText('button.continueEditing'));
  await act(async () => { fireEvent.click(screen.getByText('button.continueEditing')); });
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Back'));
  fireEvent.click(screen.getByText('button.exitWithoutSaving'));
  await waitFor(() => expect(navigate).toHaveBeenCalledOnce());
  expect(triggerSave).not.toHaveBeenCalled();
});

it('leaves the editor only after a successful save', async () => {
  vi.mocked(triggerSave).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<ExitConfirmProvider><Editor loggedIn /></ExitConfirmProvider>);
  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByText('button.exitWithoutSaving')).toBeTruthy();
  expect(screen.getByText('button.continueEditing')).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByText('button.saveAndExit')); });
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Back'));
  fireEvent.click(screen.getByText('button.saveAndExit'));
  await waitFor(() => expect(navigate).toHaveBeenCalledOnce());
  expect(triggerSave).toHaveBeenCalledTimes(2);
});

it('does not reopen the dialog when restoring history after a failed save', async () => {
  vi.mocked(triggerSave).mockResolvedValueOnce(false);
  render(<ExitConfirmProvider><Editor loggedIn /></ExitConfirmProvider>);
  fireEvent(window, new PopStateEvent('popstate'));
  fireEvent.click(screen.getByText('button.saveAndExit'));
  await waitFor(() => expect(window.history.forward).toHaveBeenCalledOnce());
  fireEvent(window, new PopStateEvent('popstate', { state: { __exitGuard: true } }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});
