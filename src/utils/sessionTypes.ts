import type { Session } from '../types';

export const SESSION_TYPES = [
  { id: 'bouldering', label: 'Bouldering', letter: 'B', color: 'primary' },
  { id: 'training', label: 'Training', letter: 'T', color: 'secondary' },
  { id: 'complementary', label: 'Complementary', letter: 'M', color: 'success' },
  { id: 'competition', label: 'Competition', letter: 'C', color: 'warning' },
  { id: 'active-rest', label: 'Active rest', letter: 'R', color: 'info' },
] as const;

export type SessionTypeId = (typeof SESSION_TYPES)[number]['id'];

export const DEFAULT_SESSION_TYPE: SessionTypeId = 'bouldering';

export function parseSessionType(value: unknown): SessionTypeId | undefined {
  return SESSION_TYPES.find((t) => t.id === value)?.id;
}

export function sessionTypeLabel(value: unknown): string {
  return SESSION_TYPES.find((t) => t.id === value)?.label ?? '—';
}

export function defaultSessionType(sessions: Session[]): SessionTypeId {
  let latest: Session | undefined;
  for (const s of sessions) {
    if (!latest || s.startTime > latest.startTime) latest = s;
  }
  return parseSessionType(latest?.type) ?? DEFAULT_SESSION_TYPE;
}
