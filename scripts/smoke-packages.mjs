#!/usr/bin/env node
/* eslint-disable no-undef */
/**
 * Packaging smoke test for the published packages.
 *
 * Workspace tests resolve dependencies through the workspace, where the root
 * `overrides` and `patchedDependencies` apply. Consumers get none of that, so a
 * bundling or manifest regression is invisible to them. `@heripo/pdf-parser`
 * in particular inlines a patched `docling-sdk` to keep `archiver` and its
 * vulnerable `glob`/`minimatch` chain out of consumer installs; a change to
 * `tsdown.config.ts`, or a tsdown upgrade that handles `deps.alwaysBundle`
 * differently, would silently put them back.
 *
 * This packs the published packages, installs the tarballs into a throwaway
 * project outside the workspace, and checks what a consumer actually gets:
 * the entry point loads, the expected exports are there, the bundled-away
 * dependencies are absent, and the shipped declarations typecheck on their own.
 *
 * Run `pnpm build:packages` first; this does not build.
 *
 * Usage: node scripts/smoke-packages.mjs
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Packages whose consumer-visible surface is checked. */
const TARGETS = [
  {
    dir: 'packages/pdf-parser',
    name: '@heripo/pdf-parser',
    exports: [
      'ImagePdfFallbackError',
      'InvalidDocumentTypeError',
      'PDFParser',
      'PDF_CORRECTION_DEFAULTS',
      'VlmResponseValidator',
    ],
    /**
     * Inlined into dist, so a consumer must never install them. `archiver` and
     * its chain are the reason the SDK is patched and bundled at all.
     */
    forbidden: ['docling-sdk', 'archiver', 'archiver-utils', 'readdir-glob'],
  },
];

/** Ambient types the published declarations lean on through their dependencies. */
const TYPE_DEPENDENCIES = [
  '@types/node@^26.6.11',
  '@types/json-schema@^7.0.15',
];

const failures = [];
const fail = (message) => {
  failures.push(message);
  console.error(`  FAIL ${message}`);
};
const pass = (message) => console.log(`  ok   ${message}`);

const run = (command, args, options = {}) =>
  spawnSync(command, args, { encoding: 'utf8', ...options });

const runOrExit = (command, args, options = {}) => {
  const result = run(command, args, options);
  if (result.status !== 0) {
    process.stderr.write(result.stdout || '');
    process.stderr.write(result.stderr || '');
    console.error(`${command} ${args.join(' ')} failed.`);
    process.exit(result.status ?? 1);
  }
  return result.stdout.trim();
};

const readManifest = (packageDir) =>
  JSON.parse(readFileSync(join(repoRoot, packageDir, 'package.json'), 'utf8'));

/** Workspace packages a target pulls in, which the consumer install also needs. */
const collectWorkspaceDirs = (packageDir, seen = new Set()) => {
  if (seen.has(packageDir)) return seen;
  seen.add(packageDir);

  const manifest = readManifest(packageDir);
  for (const [name, range] of Object.entries(manifest.dependencies ?? {})) {
    if (!range.startsWith('workspace:')) continue;
    const dir = findWorkspaceDir(name);
    if (!dir) {
      console.error(`Cannot locate workspace package ${name}.`);
      process.exit(1);
    }
    collectWorkspaceDirs(dir, seen);
  }
  return seen;
};

const findWorkspaceDir = (name) =>
  ['packages', 'tools']
    .flatMap((group) =>
      readdirSync(join(repoRoot, group), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => `${group}/${entry.name}`),
    )
    .find((dir) => {
      const manifestPath = join(repoRoot, dir, 'package.json');
      return existsSync(manifestPath) && readManifest(dir).name === name;
    });

/** Every installed package name, including nested ones. */
const installedPackages = (nodeModules) => {
  const found = new Set();
  const walk = (dir, scope) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      if (entry.name === '.bin') continue;
      if (!scope && entry.name.startsWith('@')) {
        walk(join(dir, entry.name), entry.name);
        continue;
      }
      const name = scope ? `${scope}/${entry.name}` : entry.name;
      found.add(name);
      walk(join(dir, entry.name, 'node_modules'), null);
    }
  };
  walk(nodeModules, null);
  return found;
};

const packageDirs = new Set();
for (const target of TARGETS) {
  for (const dir of collectWorkspaceDirs(target.dir)) packageDirs.add(dir);
}

for (const dir of packageDirs) {
  const distEntry = join(repoRoot, dir, 'dist', 'index.js');
  if (!existsSync(distEntry)) {
    console.error(
      `${dir}/dist/index.js is missing. Run \`pnpm build:packages\` first.`,
    );
    process.exit(1);
  }
}

// Outside the repo, so the workspace's own node_modules cannot satisfy anything.
const workDir = mkdtempSync(join(tmpdir(), 'heripo-smoke-'));
const tarballDir = join(workDir, 'tarballs');
const consumerDir = join(workDir, 'consumer');

try {
  mkdirSync(tarballDir);
  mkdirSync(consumerDir);

  console.log('Packing workspace packages...');
  const tarballs = [];
  for (const dir of packageDirs) {
    runOrExit('pnpm', ['pack', '--pack-destination', tarballDir], {
      cwd: join(repoRoot, dir),
    });
  }
  for (const file of readdirSync(tarballDir)) {
    tarballs.push(join(tarballDir, file));
  }

  writeFileSync(
    join(consumerDir, 'package.json'),
    `${JSON.stringify(
      {
        name: 'heripo-packaging-smoke',
        version: '0.0.0',
        type: 'module',
        private: true,
      },
      null,
      2,
    )}\n`,
  );

  console.log('Installing tarballs into a throwaway project...');
  runOrExit(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      ...tarballs,
      // The `ai` declarations reference Node and json-schema types. A real
      // consumer has them; without them the typecheck below would report
      // upstream noise instead of our own declarations.
      ...TYPE_DEPENDENCIES,
    ],
    { cwd: consumerDir },
  );

  const installed = installedPackages(join(consumerDir, 'node_modules'));

  for (const target of TARGETS) {
    console.log(`\n${target.name}`);

    const missing = target.forbidden.filter((name) => installed.has(name));
    if (missing.length > 0) {
      fail(
        `${missing.join(', ')} reached the consumer install; expected them to be bundled away`,
      );
    } else {
      pass(`none of ${target.forbidden.join(', ')} is installed`);
    }

    // By package name, in the consumer's own process: importing `dist/index.js`
    // by path would still pass with a broken `exports` map, which is the one
    // thing standing between a consumer and the build output.
    const probe = run(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const m = await import(${JSON.stringify(target.name)});\n` +
          'process.stdout.write(JSON.stringify(Object.keys(m).sort()));',
      ],
      { cwd: consumerDir },
    );

    if (probe.status !== 0) {
      fail(
        `importing '${target.name}' failed: ${(probe.stderr || '').trim().split('\n')[0]}`,
      );
      continue;
    }
    pass(`imports by package name through its exports map`);

    const actual = JSON.parse(probe.stdout);
    const absent = target.exports.filter((name) => !actual.includes(name));
    if (absent.length > 0) {
      fail(
        `missing exports: ${absent.join(', ')} (found ${actual.join(', ')})`,
      );
    } else {
      pass(`exports present: ${target.exports.join(', ')}`);
    }
  }

  console.log('\nTypes');
  writeFileSync(
    join(consumerDir, 'tsconfig.json'),
    `${JSON.stringify(
      {
        compilerOptions: {
          // skipLibCheck off on purpose: the point is to typecheck the shipped
          // declarations, which is what a strict consumer does.
          skipLibCheck: false,
          strict: true,
          noEmit: true,
          module: 'nodenext',
          moduleResolution: 'nodenext',
          target: 'es2023',
          types: ['node'],
        },
        files: ['smoke.ts'],
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    join(consumerDir, 'smoke.ts'),
    `${TARGETS.map(
      (target, index) =>
        `import type * as m${index} from '${target.name}';\nexport type T${index} = typeof m${index};`,
    ).join('\n')}\n`,
  );

  const tsc = join(repoRoot, 'node_modules', '.bin', 'tsc');
  const typecheck = run(tsc, ['--project', 'tsconfig.json'], {
    cwd: consumerDir,
  });
  if (typecheck.status === 0) {
    pass('shipped declarations typecheck with skipLibCheck disabled');
  } else {
    process.stderr.write(typecheck.stdout || '');
    fail('shipped declarations do not typecheck');
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(`\n${failures.length} packaging check(s) failed.`);
  process.exit(1);
}

console.log('\nAll packaging checks passed.');
