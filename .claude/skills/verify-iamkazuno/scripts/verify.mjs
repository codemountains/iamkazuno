#!/usr/bin/env node
// Launch, check, drive and stop an isolated build of the site. Usage is in ../SKILL.md.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  appendFileSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const fixtures = fileURLToPath(new URL('../fixtures/', import.meta.url));
const runs = join(root, 'output/playwright/verify');
const playwright = '@playwright/cli@0.1.27';
const scenarios = ['pages', 'empty', 'preview'];
const realFetch = globalThis.fetch;

function fail(message) {
  console.error(`FAIL ${message}`);
  process.exit(1);
}

const readRun = id => JSON.parse(readFileSync(join(runs, id, 'run.json'), 'utf8'));
const saveRun = run => writeFileSync(join(run.evidence, 'run.json'), `${JSON.stringify(run, null, 2)}\n`);

function findRun(id) {
  if (id) return existsSync(join(runs, id, 'run.json')) ? readRun(id) : fail(`no run named ${id}`);
  const active = (existsSync(runs) ? readdirSync(runs) : [])
    .filter(name => existsSync(join(runs, name, 'run.json')))
    .map(readRun)
    .filter(run => !run.stoppedAt);
  if (active.length === 0) fail('no active run. Start one with: verify.mjs launch');
  if (active.length > 1) fail(`several active runs. Pass --run with one of: ${active.map(run => run.id).join(', ')}`);
  return active[0];
}

// Hash everything the build reads, so doctor can tell when the served build is stale.
function fingerprint() {
  const files = execFileSync('git', [
    'ls-files', '-co', '--exclude-standard', 'src', 'public', 'astro.config.mjs', 'package-lock.json',
  ], { cwd: root, encoding: 'utf8' }).trim().split('\n').sort();
  const hash = createHash('sha256');
  for (const file of files) {
    const path = join(root, file);
    hash.update(file).update(existsSync(path) ? readFileSync(path) : 'deleted');
  }
  return hash.digest('hex').slice(0, 12);
}

// The process must be the preview server of this run, because the OS can reuse a pid.
function ownsServer(run) {
  const { stdout } = spawnSync('ps', ['-o', 'command=', '-p', String(run.pid)], { encoding: 'utf8' });
  return stdout.includes(run.site);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

// Stand in for microCMS, the only external system the build talks to. Any other request fails the build.
function mockMicroCMS(content) {
  globalThis.fetch = async (input, init) => {
    const url = new URL(new Request(input, init).url);
    if (!content || url.origin !== 'https://verify-fixture.microcms.io') {
      throw new Error(`Unexpected request during the verification build: ${url.origin}`);
    }
    if (url.pathname === '/api/v1/about') {
      return content.about ? Response.json(content.about) : Response.json({}, { status: 404 });
    }
    let items;
    if (url.pathname === '/api/v1/works') {
      items = content.works;
    } else if (url.pathname === '/api/v1/blogs') {
      items = content.blogs;
      if (url.searchParams.get('orders') === '-publishedAt') {
        items = items.toSorted((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
      }
    } else {
      return Response.json({}, { status: 404 });
    }
    const limit = Number(url.searchParams.get('limit') ?? 10);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    return Response.json({
      contents: items.slice(offset, offset + limit),
      totalCount: items.length,
      limit,
      offset,
    });
  };
}

async function launch(scenario = 'pages') {
  if (!scenarios.includes(scenario)) fail(`unknown scenario ${scenario}. Use one of: ${scenarios.join(', ')}`);

  // Set these before Astro loads, because they override the real credentials in .env.
  const usesFixture = scenario !== 'preview';
  process.env.MICROCMS_SERVICE_DOMAIN = usesFixture ? 'verify-fixture' : '';
  process.env.MICROCMS_API_KEY = usesFixture ? 'verify-fixture-key' : '';
  process.env.CLOUDFLARE_CUSTOM_DOMAIN = 'portfolio.example.com';
  mockMicroCMS(usesFixture && JSON.parse(readFileSync(join(fixtures, `${scenario}.json`), 'utf8')));

  const id = randomBytes(3).toString('hex');
  // Build under node_modules, where the built chunks can import packages and dev servers do not watch.
  // A running dev server reloads its pages when HTML files change anywhere else in the repository.
  const astroRoot = dirname(fileURLToPath(import.meta.resolve('astro/package.json')));
  const work = join(astroRoot, '../.cache/verify-iamkazuno', id);
  const run = {
    id,
    scenario,
    commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    source: fingerprint(),
    startedAt: new Date().toISOString(),
    work,
    site: join(work, 'site'),
    evidence: join(runs, id),
  };
  mkdirSync(run.evidence, { recursive: true });
  mkdirSync(work, { recursive: true });
  // Astro keeps intermediate files in outDir only when it is inside the working directory.
  // Otherwise parallel builds share .astro/.prerender and corrupt each other.
  process.chdir(work);

  try {
    const { build } = await import('astro');
    await build({ root, outDir: run.site, cacheDir: join(work, 'cache'), logLevel: 'warn' });

    const port = await freePort();
    const log = openSync(join(run.evidence, 'server.log'), 'a');
    // execPath skips version-manager shims, so run.pid is the server itself.
    // --ignore-lock leaves the lock file of the user's own dev or preview server alone.
    const server = spawn(process.execPath, [
      join(astroRoot, 'bin/astro.mjs'), 'preview', '--ignore-lock', '--outDir', run.site, '--host', '127.0.0.1', '--port', String(port),
    ], { cwd: root, detached: true, stdio: ['ignore', log, log] });
    server.unref();
    run.pid = server.pid;
    run.url = `http://127.0.0.1:${port}`;
    saveRun(run);

    let problems;
    for (let attempt = 0; attempt < 40; attempt++) {
      problems = await inspect(run);
      if (problems.length === 0) break;
      await sleep(250);
    }
    if (problems.length) throw new Error(problems.join('; '));
  } catch (error) {
    await stopServer(run);
    rmSync(run.work, { recursive: true, force: true });
    if (run.pid) saveRun({ ...run, stoppedAt: new Date().toISOString() });
    else rmSync(run.evidence, { recursive: true, force: true });
    fail(`launch: ${error.stack}`);
  }

  console.log(`READY run=${run.id} scenario=${run.scenario} url=${run.url}\nevidence=${run.evidence}`);
  process.exit(0);
}

async function inspect(run) {
  const problems = [];
  if (run.stoppedAt) return [`run ${run.id} was stopped at ${run.stoppedAt}`];
  if (!ownsServer(run)) problems.push(`pid ${run.pid} is not this run's preview server`);
  if (run.source !== fingerprint()) problems.push('the source changed after launch, so the build is stale. Stop and launch again');
  // Follow every generated asset the pages and stylesheets refer to. A page without its CSS still returns 200.
  const paths = new Set(['/', '/about/', '/works/', '/blog/', '/404.html']);
  if (run.scenario === 'pages') {
    paths.add('/blog/trail-notes/');
    paths.add('/blog/page/2/');
    paths.add('/blog/hut-sketch/');
  }
  for (const path of paths) {
    try {
      const response = await realFetch(run.url + path);
      const body = await response.text();
      const file = join(run.site, path.endsWith('/') ? `${path}index.html` : path);
      if (!response.ok || body !== readFileSync(file, 'utf8')) problems.push(`${path} is not served from this run's build`);
      if (/\/$|\.(html|css|js)$/.test(path)) {
        for (const [asset] of body.matchAll(/\/_astro\/[\w.@~-]+/g)) paths.add(asset);
      }
    } catch (error) {
      problems.push(`${path}: ${error.cause?.code ?? error.message}`);
    }
  }
  return problems;
}

async function doctor(run) {
  const problems = await inspect(run);
  if (problems.length) fail(`run ${run.id}: ${problems.join('; ')}`);
  console.log(`OK run=${run.id} scenario=${run.scenario} commit=${run.commit} source=${run.source} pid=${run.pid} url=${run.url}`);
}

function browser(run, args) {
  // A leading slash means a page of this run, so recipes do not depend on the port.
  const resolved = ['open', 'goto', 'tab-new'].includes(args[0])
    ? args.map((arg, i) => i > 0 && arg.startsWith('/') ? run.url + arg : arg)
    : args;
  // --prefer-offline uses the installed CLI without asking the npm registry on every command.
  const { status, stdout, stderr, error } = spawnSync('npx', [
    '-y', '--prefer-offline', playwright, `-s=verify-${run.id}`, ...resolved,
  ], { cwd: run.evidence, encoding: 'utf8' });
  const output = (stdout ?? '') + (stderr ?? '') + (error ? `${error}\n` : '');
  appendFileSync(join(run.evidence, 'transcript.log'), `$ browser ${args.join(' ')}\n${output}\n`);
  process.stdout.write(output);
  process.exitCode = status ?? 1;
}

async function stopServer(run) {
  if (!run.pid || !ownsServer(run)) return;
  process.kill(run.pid);
  for (let attempt = 0; attempt < 20 && ownsServer(run); attempt++) await sleep(100);
  if (ownsServer(run)) process.kill(run.pid, 'SIGKILL');
}

async function stop(run) {
  if (run.stoppedAt) fail(`run ${run.id} was already stopped`);
  await stopServer(run);
  rmSync(run.work, { recursive: true, force: true });
  // The transcript exists once a browser command has run.
  if (existsSync(join(run.evidence, 'transcript.log'))) browser(run, ['close']);
  saveRun({ ...run, stoppedAt: new Date().toISOString() });
  process.exitCode = 0;
  console.log(`STOPPED run=${run.id}\nevidence kept in ${run.evidence}`);
}

const args = process.argv.slice(2);
const runId = args[0] === '--run' ? args.splice(0, 2)[1] : undefined;
const [command, ...rest] = args;

if (command === 'launch') await launch(rest[0]);
else if (command === 'doctor') await doctor(findRun(runId));
else if (command === 'browser' && rest.length) browser(findRun(runId), rest);
else if (command === 'stop') await stop(findRun(runId));
else fail('usage: verify.mjs [--run <id>] launch [pages|empty|preview] | doctor | browser <playwright-cli args> | stop');
