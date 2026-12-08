import { describe, it, expect } from 'vitest';
import type { Session } from '../../types';
import {
  SESSION_TYPES,
  DEFAULT_SESSION_TYPE,
  parseSessionType,
  sessionTypeLabel,
  defaultSessionType,
} from '../sessionTypes';

function session(startTime: string, type?: unknown): Session {
  return {
    id: startTime,
    startTime,
    preSessionData: { goals: [], additionalNotes: '' },
    problems: [],
    type,
  } as Session;
}

describe('sessionTypes', () => {
  it("uses the last session's type", () => {
    const sessions = [
      session('2026-01-03T10:00:00Z', 'competition'),
      session('2026-01-05T10:00:00Z', 'training'),
      session('2026-01-04T10:00:00Z', 'active-rest'),
    ];
    expect(defaultSessionType(sessions)).toBe('training');
  });

  it('falls back to the default', () => {
    expect(defaultSessionType([])).toBe(DEFAULT_SESSION_TYPE);
    expect(defaultSessionType([session('2026-01-01T10:00:00Z')])).toBe(DEFAULT_SESSION_TYPE);
  });

  it('rejects unknown types', () => {
    expect(parseSessionType('yoga')).toBeUndefined();
    expect(parseSessionType(undefined)).toBeUndefined();
    expect(parseSessionType(3)).toBeUndefined();
    expect(parseSessionType('training')).toBe('training');
    expect(sessionTypeLabel('yoga')).toBe('—');
    expect(sessionTypeLabel(undefined)).toBe('—');
    expect(sessionTypeLabel('active-rest')).toBe('Active rest');
  });

  it('does not preselect an unknown type', () => {
    expect(defaultSessionType([session('2026-01-01T10:00:00Z', 'yoga')])).toBe(
      DEFAULT_SESSION_TYPE,
    );
  });

  it('every type has a label, letter and colour', () => {
    for (const t of SESSION_TYPES) {
      expect(t.id).toBeTruthy();
      expect(t.label).toBeTruthy();
      expect(t.letter).toMatch(/^[A-Z]$/);
      expect(t.color).toBeTruthy();
    }
  });

  it('letters are unique', () => {
    const letters = SESSION_TYPES.map((t) => t.letter);
    expect(new Set(letters).size).toBe(letters.length);
  });
});
