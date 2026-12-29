import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pkg from '../package.json' with { type: 'json' };
import lock from '../package-lock.json' with { type: 'json' };

assert.equal(pkg.name, '@re-dummy/carousel-simple');
assert.equal(pkg.repository.url, 'git+https://github.com/re-dummy/carousel-simple.git');
for (const entry of [lock, lock.packages['']]) {
  assert.equal(entry.name, pkg.name);
  assert.equal(entry.version, pkg.version, 'Update the lockfile with the release version');
}

const consumer = mkdtempSync(join(tmpdir(), 'carousel-consumer-'));
const npm = (args, cwd) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, encoding: 'utf8' });

try {
  // npm 11 reports an array and npm 12 keys the result by package name.
  const packed = npm(['pack', '--json', '--ignore-scripts', '--pack-destination', consumer]);
  const [entry] = Object.values(JSON.parse(packed));
  assert.equal(entry.name, pkg.name);
  assert.equal(entry.version, pkg.version);
  assert.deepEqual(entry.files.map((file) => file.path).sort(), [
    'LICENSE', 'README.md', 'dist/index.d.ts', 'dist/index.js', 'dist/styles.css', 'dist/tailwind.css', 'package.json',
  ]);

  const archive = join(consumer, entry.filename);
  writeFileSync(join(consumer, 'package.json'), '{"private":true}');
  const peers = ['react', 'react-dom'].map((name) => name + '@' + pkg.devDependencies[name]);
  npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-save', archive, ...peers], consumer);
  copyFileSync('test/consumer/runtime.mjs', join(consumer, 'runtime.mjs'));
  execFileSync(process.execPath, ['runtime.mjs'], { cwd: consumer, stdio: 'inherit' });
  if (process.argv[2]) copyFileSync(archive, process.argv[2]);
  console.log('Verified', entry.id, entry.integrity);
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
