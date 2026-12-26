/** Starts the Windows version (ADR 0066): installs and builds when needed, then opens the browser. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const web = join(root, 'apps', 'web');
const PORT = process.env.KYAKARU_PORT ?? '3002'; // a plan is saved per port: keep 3002 so students find theirs
const URL_ = `http://localhost:${PORT}`;
const SKIP = new Set(['node_modules', '.next', '.next-download', '.turbo', 'ocr', 'next-env.d.ts']);

const stop = (why) => {
  console.error(`\n✋ ${why}\n`);
  process.exit(1);
};
const alive = () => fetch(`${URL_}/sw.js`, { signal: AbortSignal.timeout(1500) }).then(async (r) => r.ok && (await r.text()).includes('KYA KARU'), () => false);
const openBrowser = () => {
  if (!process.env.KYAKARU_NO_OPEN) spawn('cmd', ['/c', 'start', '', URL_], { stdio: 'ignore', detached: true }).unref();
};
/** The newest change among these files and folders. */
const newest = (path) => {
  const s = statSync(path);
  if (!s.isDirectory()) return s.mtimeMs;
  return Math.max(0, ...readdirSync(path).filter((n) => !SKIP.has(n)).map((n) => newest(join(path, n))));
};
const olderThan = (stamp, ...paths) => !existsSync(stamp) || statSync(stamp).mtimeMs < Math.max(...paths.map(newest));

if (Number(process.versions.node.split('.')[0]) < 22) stop(`Your Node.js is ${process.versions.node}. KYA KARU needs 22 or newer: https://nodejs.org`);

if (await alive()) {
  console.log('KYA KARU is already running. Opening it.');
  openBrowser();
  process.exit(0);
}

const lock = join(root, 'pnpm-lock.yaml');
if (olderThan(join(root, 'node_modules', '.modules.yaml'), lock)) {
  console.log('1/3 Getting the parts KYA KARU needs. First time only, a few minutes. Needs internet.\n');
  // One fixed command, no user input: a shell is needed because npx is a .cmd file on Windows.
  const r = spawnSync('npx --yes pnpm@10.34.10 install --frozen-lockfile', { cwd: root, stdio: 'inherit', shell: true });
  if (r.status !== 0) stop('That didn’t finish. Check your internet and double-click the file again.');
}

const next = join(web, 'node_modules', 'next', 'dist', 'bin', 'next');
const run = (...args) => ['--env-file=download.env', next, ...args];
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
if (olderThan(join(web, '.next-download', 'BUILD_ID'), web, join(root, 'packages', 'core', 'src'), lock)) {
  console.log('\n2/3 Getting Bunty ready. About a minute.\n');
  const r = spawnSync(process.execPath, run('build'), { cwd: web, stdio: 'inherit', env });
  if (r.status !== 0) stop('Bunty couldn’t get ready. Send a picture of this window to whoever gave you KYA KARU.');
}

console.log('\n3/3 Starting KYA KARU...');
const server = spawn(process.execPath, run('start', '--port', PORT, '--hostname', '127.0.0.1'), { cwd: web, stdio: ['ignore', 'ignore', 'inherit'], env });
server.on('exit', (code) => stop(`KYA KARU stopped (${code ?? 'closed'}). Is another program using port ${PORT}?`));
for (let i = 0; !(await alive()); i++) {
  if (i > 60) stop('KYA KARU didn’t start in time. Close this window and try again.');
  await new Promise((r) => setTimeout(r, 500));
}
openBrowser();
console.log(`\n✅ KYA KARU is running: ${URL_}\n   Keep this window open while you use it. Close it to stop.\n`);
