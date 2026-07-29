#!/usr/bin/env node
// Function-level coverage for the inline scripts in index.html.
// v8/istanbul cannot instrument scripts embedded in HTML, so this runs the
// suite with call tracing enabled and reports which functions were exercised.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const log = join(mkdtempSync(join(tmpdir(), 'club-cov-')), 'calls.log');
writeFileSync(log, '');

const html = readFileSync(join(root, 'index.html'), 'utf8');
const declared = [...html.matchAll(/^function ([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]);

try {
  execFileSync('npx', ['vitest', 'run'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CLUB_COVERAGE_LOG: log }
  });
} catch {
  process.exitCode = 1;
}

const called = new Set(readFileSync(log, 'utf8').split('\n').filter(Boolean));
const uncovered = declared.filter((fn) => !called.has(fn));
const pct = ((declared.length - uncovered.length) / declared.length) * 100;

console.log('\nindex.html function coverage');
for (const fn of declared) console.log(`  ${called.has(fn) ? '✓' : '✗'} ${fn}`);
console.log(`\n${declared.length - uncovered.length}/${declared.length} functions covered (${pct.toFixed(1)}%)`);
if (uncovered.length) console.log(`uncovered: ${uncovered.join(', ')}`);
