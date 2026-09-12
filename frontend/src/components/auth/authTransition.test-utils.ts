import { fireEvent, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

export function finishAuthTransition() {
  const content = document.querySelector('.pudding-auth-content.is-exiting');
  expect(content).not.toBeNull();
  expect(document.querySelector('.pudding-auth-card.is-exiting')).toBeNull();
  // jsdom has no AnimationEvent constructor.
  fireEvent(content!, Object.assign(new Event('animationend', { bubbles: true }), {
    animationName: 'pudding-auth-slide-out-left',
  }));
  const incoming = document.querySelector('.pudding-auth-content.is-entering');
  if (incoming) fireEvent(incoming, Object.assign(new Event('animationend', { bubbles: true }), {
    animationName: 'pudding-auth-slide-in-from-right',
  }));
}

export async function waitForAuthTransition() {
  await waitFor(() => expect(document.querySelector('.pudding-auth-content.is-exiting')).not.toBeNull());
  finishAuthTransition();
}
