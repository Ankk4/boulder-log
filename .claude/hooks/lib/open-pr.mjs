#!/usr/bin/env node
// Push a feature branch and open a draft PR. Used by `/run-spec <feature> --draft-pr`, and for
// stacked branches by `/run-spec … --queue-pr` (via /run-stack) and `/ship-stack`.
// The orchestrator writes the body; this script only checks and runs commands, so no model is involved.
//
//   node .claude/hooks/lib/open-pr.mjs --title "<title>" --body-file <path> [--base master] [--dry-run]
//   node .claude/hooks/lib/open-pr.mjs --queue --title "<title>" --body-file <path> --base <branch>
//   node .claude/hooks/lib/open-pr.mjs --ship-next [--dry-run]
//
// Modes:
//   default      checks, then pushes the current branch and opens a draft PR against --base.
//   --queue      checks, then records the current branch in the stack manifest
//                (<git-common-dir>/claude-box-stack.json, body copied next to it). Pushes nothing.
//                Re-queueing a branch replaces its entry.
//   --ship-next  takes the first manifest entry whose branch is not on origin yet, refuses unless
//                its base is master or already on origin, switches to it and runs the default mode.
//
// Refuses (exit 1, one line on stderr) before pushing anything if:
//   - --title is missing, or the body file is missing or empty
//   - the current branch is not feature/*
//   - tracked files have uncommitted changes
//   - `npm run verify` fails
//   - the body or a commit message headed for the PR mentions research/ (private repo; this one is public)
// It never merges, marks a PR ready, force-pushes, or pushes any branch but the current one.
//
// Inside claude-box without a GitHub token (the normal case), it runs every check above, then
// writes the title, body and base to <git-dir>/claude-box-pr.json instead of pushing. The user
// reviews the branch and pushes from the host with `tx ship` (Alt-u), which reads that file.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

class Refusal extends Error {}
const refuse = (reason) => {
  throw new Refusal(reason);
};

const run = (cmd, cmdArgs, cwd) =>
  execFileSync(cmd, cmdArgs, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryRun = (cmd, cmdArgs, cwd) => {
  try {
    return run(cmd, cmdArgs, cwd);
  } catch (err) {
    return refuse(
      `\`${cmd} ${cmdArgs.join(' ')}\` failed: ${String(err.stderr || err.message)
        .trim()
        .split('\n')
        .pop()}`,
    );
  }
};

// --- Stack manifest (pure helpers, tested) ---

export const stackPaths = (cwd) => {
  const common = resolve(cwd ?? '.', tryRun('git', ['rev-parse', '--git-common-dir'], cwd));
  return {
    manifest: resolve(common, 'claude-box-stack.json'),
    dir: resolve(common, 'claude-box-stack'),
  };
};

export const readStack = (manifestPath) =>
  existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];

// Append an entry, or replace the one for the same branch in place (keeps build order).
export const queueEntry = (stack, entry) => {
  const i = stack.findIndex((e) => e.branch === entry.branch);
  if (i === -1) return [...stack, entry];
  return stack.map((e, j) => (j === i ? entry : e));
};

// The first entry not on origin yet, or a refusal reason if its base isn't there either.
export const nextToShip = (stack, isOnRemote) => {
  const index = stack.findIndex((e) => !isOnRemote(e.branch));
  if (index === -1) return { done: true };
  const entry = stack[index];
  if (entry.base !== 'master' && !isOnRemote(entry.base)) {
    return {
      index,
      entry,
      blocked: `Push ${entry.base} first: it is the base of ${entry.branch}.`,
    };
  }
  return { index, entry };
};

export const onRemote = (branch, cwd) =>
  tryRun('git', ['ls-remote', '--heads', 'origin', branch], cwd) !== '';

// Range whose commit messages go into the PR. A stacked base that isn't pushed yet is checked
// against its local ref instead of origin.
export const guardRange = (base, baseOnRemote) =>
  baseOnRemote ? `origin/${base}..HEAD` : `${base}..HEAD`;

// --- Checks shared by every mode ---

const check = ({ title, bodyFile, base }) => {
  if (!title || title.startsWith('--')) refuse('Missing --title.');
  if (!bodyFile || bodyFile.startsWith('--')) refuse('Missing --body-file.');
  let body;
  try {
    body = readFileSync(resolve(bodyFile), 'utf8');
  } catch {
    refuse(`Body file ${bodyFile} does not exist.`);
  }
  if (!body.trim()) refuse(`Body file ${bodyFile} is empty.`);

  const branch = tryRun('git', ['branch', '--show-current']);
  if (!branch.startsWith('feature/'))
    refuse(`Current branch is "${branch || '(detached)'}", not feature/*.`);
  if (base === branch) refuse(`--base is the current branch (${branch}).`);

  if (tryRun('git', ['status', '--porcelain', '--untracked-files=no'])) {
    refuse('Tracked files have uncommitted changes. Commit or stash them first.');
  }

  // The tree is clean here, so the stop hook's --check would skip; run verify itself.
  const verify = spawnSync('npm', ['run', '-s', 'verify'], {
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  if (verify.status !== 0) refuse('`npm run verify` failed. Run it to see the failures.');

  // Public-repo guard
  if (body.includes('research/')) refuse('The PR body mentions research/, which is private.');
  const baseOnRemote = base === 'master' || onRemote(base);
  if (baseOnRemote) tryRun('git', ['fetch', '-q', 'origin', base]);
  else tryRun('git', ['rev-parse', '--verify', '-q', `refs/heads/${base}`]);
  const range = guardRange(base, baseOnRemote);
  if (tryRun('git', ['log', '--format=%H%n%B', range]).includes('research/'))
    refuse(`A commit message in ${range} mentions research/, which is private.`);

  return { branch, body };
};

const open = ({ title, bodyFile, base, dryRun }) => {
  const { branch, body } = check({ title, bodyFile, base });
  if (base !== 'master' && !onRemote(base))
    refuse(`Push ${base} first: it is the base of ${branch}.`);

  const push = ['push', '-u', 'origin', branch];
  const create = ['pr', 'create', '--draft', '--base', base, '--head', branch];
  create.push('--title', title, '--body-file', bodyFile);
  if (dryRun) {
    console.log(`would run: git ${push.join(' ')}`);
    console.log(
      `would run: gh ${create.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`,
    );
    return;
  }

  if (process.env.CLAUDE_BOX_MODE && !process.env.GH_TOKEN) {
    const handoff = resolve(
      tryRun('git', ['rev-parse', '--absolute-git-dir']),
      'claude-box-pr.json',
    );
    writeFileSync(handoff, `${JSON.stringify({ branch, base, title, body }, null, 2)}\n`);
    console.log(
      `Checks passed. No GitHub token in this box, so nothing was pushed. Wrote the PR title and body (base ${base}) to ${handoff}; the user pushes and opens the draft PR from the host with Alt-u (tx ship).`,
    );
    return;
  }

  tryRun('git', push);
  const existing = JSON.parse(
    tryRun('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url']) || '[]',
  );
  if (existing.length > 0) {
    console.log(`PR already open, left unchanged: ${existing[0].url}`);
    return;
  }
  console.log(tryRun('gh', create));
};

const queue = ({ title, bodyFile, base }) => {
  if (!base || base.startsWith('--')) refuse('--queue needs --base.');
  const { branch } = check({ title, bodyFile, base });
  const { manifest, dir } = stackPaths();
  mkdirSync(dir, { recursive: true });
  const stored = resolve(dir, `${branch.replace(/^feature\//, '').replaceAll('/', '-')}.md`);
  if (resolve(bodyFile) !== stored) copyFileSync(resolve(bodyFile), stored);
  const stack = queueEntry(readStack(manifest), { branch, base, title, bodyFile: stored });
  writeFileSync(manifest, `${JSON.stringify(stack, null, 2)}\n`);
  const n = stack.findIndex((e) => e.branch === branch) + 1;
  console.log(`Queued ${n}/${stack.length}: ${branch} → ${base}. Nothing pushed.`);
};

const shipNext = ({ dryRun }) => {
  const { manifest } = stackPaths();
  const stack = readStack(manifest);
  if (stack.length === 0) refuse(`No stack manifest at ${manifest}. Run /loop /run-stack first.`);
  const next = nextToShip(stack, (b) => onRemote(b));
  if (next.done) {
    console.log(`Stack shipped: all ${stack.length} branches are on origin.`);
    return;
  }
  if (next.blocked) refuse(next.blocked);
  const { entry, index } = next;
  if (tryRun('git', ['status', '--porcelain', '--untracked-files=no'])) {
    refuse('Tracked files have uncommitted changes. Commit or stash them first.');
  }
  console.log(`Shipping ${index + 1}/${stack.length}: ${entry.branch} → ${entry.base}`);
  tryRun('git', ['switch', '-q', entry.branch]);
  open({ title: entry.title, bodyFile: entry.bodyFile, base: entry.base, dryRun });
};

const main = () => {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i === -1 ? undefined : args[i + 1];
  };
  const params = {
    title: opt('--title'),
    bodyFile: opt('--body-file'),
    base: opt('--base') ?? 'master',
    dryRun: args.includes('--dry-run'),
  };
  if (args.includes('--ship-next')) shipNext(params);
  else if (args.includes('--queue')) queue({ ...params, base: opt('--base') });
  else open(params);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    if (!(err instanceof Refusal)) throw err;
    process.stderr.write(`open-pr: refused. ${err.message}\n`);
    process.exit(1);
  }
}
