import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.unmock('dexie');

const { default: Dexie } = await import('dexie');
const { BoulderLogDatabase } = await import('../database');

const DB_NAME = 'boulderLog';

// setupTests defines a non-configurable window.indexedDB, so hand Dexie the fake directly.
Dexie.dependencies.indexedDB = new IDBFactory();
Dexie.dependencies.IDBKeyRange = IDBKeyRange;

describe('BoulderLogDatabase schema v3', () => {
  afterEach(async () => {
    await Dexie.delete(DB_NAME);
  });

  it('adds the projects table', async () => {
    const database = new BoulderLogDatabase();
    await database.open();
    expect(database.tables.map((t) => t.name)).toContain('projects');
    expect(database.projects.schema.indexes.map((i) => i.name)).toEqual(['status', 'updatedAt']);
    expect(database.problems.schema.indexes.map((i) => i.name)).toContain('projectId');

    const now = new Date().toISOString();
    await database.projects.add({
      id: 'p1',
      name: 'Blue slab',
      frenchGrade: '6a',
      colorGrade: 'blue',
      status: 'wishlist',
      createdAt: now,
      updatedAt: now,
    });
    expect((await database.projects.get('p1'))?.name).toBe('Blue slab');
    database.close();
  });

  it('v3 upgrade keeps v2 data', async () => {
    const old = new Dexie(DB_NAME);
    old.version(2).stores({
      sessions: 'id, startTime, endTime',
      problems: 'id, sessionId, name, frenchGrade, colorGrade, flash, send, createdAt',
      attempts: 'id, problemId, sessionId, timestamp, type',
      intervalWorkouts: 'id, name, updatedAt',
      intervalRuns: 'id, workoutId, startedAt, status',
    });
    await old.open();
    await old.table('sessions').add({ id: 's1', startTime: '2026-01-01T10:00:00Z', endTime: null });
    await old.table('problems').add({
      id: 'pr1',
      sessionId: 's1',
      name: 'Crimpy',
      frenchGrade: '6b',
      colorGrade: 'red',
      createdAt: '2026-01-01T10:05:00Z',
    });
    await old.table('intervalWorkouts').add({
      id: 'w1',
      name: 'Hangs',
      updatedAt: '2026-01-02T00:00:00Z',
    });
    old.close();

    const database = new BoulderLogDatabase();
    await database.open();
    expect(await database.sessions.get('s1')).toMatchObject({ id: 's1' });
    expect(await database.problems.get('pr1')).toMatchObject({ name: 'Crimpy' });
    expect(await database.intervalWorkouts.get('w1')).toMatchObject({ name: 'Hangs' });
    expect(await database.projects.count()).toBe(0);
    database.close();
  });
});

describe('BoulderLogDatabase schema v4', () => {
  afterEach(async () => {
    await Dexie.delete(DB_NAME);
  });

  it('adds strengthTests', async () => {
    const database = new BoulderLogDatabase();
    await database.open();
    expect(database.tables.map((t) => t.name)).toContain('strengthTests');
    expect(database.strengthTests.schema.indexes.map((i) => i.name)).toEqual(['testedAt']);

    await database.strengthTests.add({
      id: 't1',
      testedAt: '2026-03-01T10:00:00Z',
      protocol: 'max-hang-5s',
      edgeMm: 20,
      grip: 'half-crimp',
      bodyweightKg: 70,
      addedKg: -5,
      hands: 'two',
    });
    expect(await database.strengthTests.get('t1')).toMatchObject({ addedKg: -5, edgeMm: 20 });
    database.close();
  });

  it('v4 upgrade keeps v3 data', async () => {
    const old = new Dexie(DB_NAME);
    old.version(3).stores({
      sessions: 'id, startTime, endTime',
      problems: 'id, sessionId, name, frenchGrade, colorGrade, flash, send, createdAt, projectId',
      attempts: 'id, problemId, sessionId, timestamp, type',
      intervalWorkouts: 'id, name, updatedAt',
      intervalRuns: 'id, workoutId, startedAt, status',
      projects: 'id, status, updatedAt',
    });
    await old.open();
    await old.table('sessions').add({ id: 's1', startTime: '2026-01-01T10:00:00Z', endTime: null });
    await old.table('projects').add({
      id: 'p1',
      name: 'Blue slab',
      status: 'wishlist',
      updatedAt: '2026-01-02T00:00:00Z',
    });
    old.close();

    const database = new BoulderLogDatabase();
    await database.open();
    expect(await database.sessions.get('s1')).toMatchObject({ id: 's1' });
    expect(await database.projects.get('p1')).toMatchObject({ name: 'Blue slab' });
    expect(await database.strengthTests.count()).toBe(0);
    database.close();
  });
});
