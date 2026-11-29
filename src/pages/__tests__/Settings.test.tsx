import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { AppThemeProvider } from '../../theme/AppThemeProvider';
import Settings from '../Settings';

vi.mock('../../components/DataCard', () => ({ default: () => <div>DataCard stub</div> }));

function renderSettings() {
  return render(
    <AppThemeProvider>
      <Settings />
    </AppThemeProvider>,
  );
}

describe('Settings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows the heading and the data card', () => {
    renderSettings();
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('DataCard stub')).toBeInTheDocument();
  });

  it('reduce motion shows the stored pref', () => {
    localStorage.setItem('matside.reduceMotion', 'off');
    renderSettings();
    expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('choosing On saves and selects it', async () => {
    const user = userEvent.setup();
    renderSettings();
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'On' }));
    expect(screen.getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('matside.reduceMotion')).toBe('on');
  });

  it('keeps the selection when the selected option is clicked again', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(screen.getByRole('button', { name: 'On' }));
    await user.click(screen.getByRole('button', { name: 'On' }));
    expect(screen.getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('matside.reduceMotion')).toBe('on');
  });
});
