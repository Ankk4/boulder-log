import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guardRange, nextToShip, onRemote, queueEntry, stackPaths } from '../lib/open-pr.mjs';

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    stdio: 'ignore',
  });

const entry = (name, base) => ({
  branch: `feature/${name}`,
  base,
  title: name,
  bodyFile: `${name}.md`,
});

test('queueEntry appends in build order', () => {
  const stack = queueEntry(queueEntry([], entry('a', 'master')), entry('b', 'feature/a'));
  assert.deepEqual(
    stack.map((e) => e.branch),
    ['feature/a', 'feature/b'],
  );
});

test('queueEntry replaces a re-queued branch in place', () => {
  const stack = [entry('a', 'master'), entry('b', 'feature/a')];
  const next = queueEntry(stack, { ...entry('a', 'master'), title: 'new' });
  assert.deepEqual(
    next.map((e) => [e.branch, e.title]),
    [
      ['feature/a', 'new'],
      ['feature/b', 'b'],
    ],
  );
});

test('nextToShip picks the first branch not on origin', () => {
  const stack = [entry('a', 'master'), entry('b', 'feature/a'), entry('c', 'feature/b')];
  const pushed = new Set(['feature/a']);
  const next = nextToShip(stack, (b) => pushed.has(b));
  assert.equal(next.index, 1);
  assert.equal(next.entry.branch, 'feature/b');
  assert.equal(next.blocked, undefined);
});

test('nextToShip blocks when the base is not pushed', () => {
  const stack = [entry('b', 'feature/a')];
  const next = nextToShip(stack, () => false);
  assert.match(next.blocked, /Push feature\/a first/);
});

test('nextToShip reports done when every branch is on origin', () => {
  assert.deepEqual(
    nextToShip([entry('a', 'master')], () => true),
    { done: true },
  );
});

test('guardRange uses the local base until it is pushed', () => {
  assert.equal(guardRange('master', true), 'origin/master..HEAD');
  assert.equal(guardRange('feature/a', false), 'feature/a..HEAD');
});

test('onRemote and stackPaths against a real repo with a bare origin', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'open-pr-')));
  try {
    const origin = join(root, 'origin.git');
    const work = join(root, 'work');
    mkdirSync(work);
    git(root, 'init', '-q', '--bare', origin);
    git(work, 'init', '-q', '-b', 'master');
    git(work, 'commit', '-q', '--allow-empty', '-m', 'init');
    git(work, 'remote', 'add', 'origin', origin);
    git(work, 'push', '-q', 'origin', 'master');
    git(work, 'switch', '-q', '-c', 'feature/a');
    assert.equal(onRemote('master', work), true);
    assert.equal(onRemote('feature/a', work), false);
    git(work, 'push', '-q', 'origin', 'feature/a');
    assert.equal(onRemote('feature/a', work), true);

    const wt = join(root, 'wt');
    git(work, 'worktree', 'add', '-q', wt, '-b', 'feature/b');
    assert.deepEqual(stackPaths(wt), stackPaths(work));
    assert.equal(stackPaths(work).manifest, join(work, '.git', 'claude-box-stack.json'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
