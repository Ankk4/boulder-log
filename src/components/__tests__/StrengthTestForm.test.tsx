import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StrengthTestForm from '../StrengthTestForm';
import type { StrengthTest } from '../../types';

const last: StrengthTest = {
  id: 'a',
  testedAt: '2026-11-03T12:00:00.000Z',
  protocol: 'max-hang-5s',
  edgeMm: 18,
  grip: 'open',
  bodyweightKg: 70,
  addedKg: 10,
  hands: 'one-left',
};

const setup = (lastTest?: StrengthTest) => {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(<StrengthTestForm lastTest={lastTest} onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel, user: userEvent.setup() };
};

describe('StrengthTestForm', () => {
  it('defaults to last edge and grip', () => {
    setup(last);
    expect(screen.getByLabelText('Edge (mm)')).toHaveValue('18');
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Left' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('bodyweight is not prefilled', () => {
    setup(last);
    expect(screen.getByLabelText('Bodyweight (kg)')).toHaveValue('');
  });

  it('shows range errors', async () => {
    const { onSave, user } = setup();
    await user.clear(screen.getByLabelText('Edge (mm)'));
    await user.type(screen.getByLabelText('Edge (mm)'), '3');
    await user.type(screen.getByLabelText('Bodyweight (kg)'), '500');
    await user.clear(screen.getByLabelText('Added load (kg)'));
    await user.type(screen.getByLabelText('Added load (kg)'), '-150');
    expect(screen.getByText('Enter a number from 6 to 40')).toBeInTheDocument();
    expect(screen.getByText('Enter a number from 20 to 200')).toBeInTheDocument();
    expect(screen.getByText('Enter a number from -100 to 200')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('requires bodyweight on save', async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a number from 20 to 200')).toBeInTheDocument();
  });

  it('saves raw values with a negative added load', async () => {
    const { onSave, user } = setup(last);
    await user.type(screen.getByLabelText('Bodyweight (kg)'), '72.5');
    await user.clear(screen.getByLabelText('Added load (kg)'));
    await user.type(screen.getByLabelText('Added load (kg)'), '-5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({
      testedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) as string,
      protocol: 'max-hang-5s',
      edgeMm: 18,
      grip: 'open',
      bodyweightKg: 72.5,
      addedKg: -5,
      hands: 'one-left',
    });
  });

  it('cancel calls onCancel and shows the indicative note', async () => {
    const { onCancel, user } = setup();
    expect(screen.getByText(/Indicative only\./)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
});
