import { defineConfig } from '@heripo/tsdown-config';

export default defineConfig({
  entry: ['src/index.ts'],
  // Inline the private shared package into both JS and declarations.
  //
  // docling-sdk is inlined as well, and `devDependencies` pins it to exactly
  // 2.0.6. It declares `archiver` as an optional dependency but imports it
  // statically, so every consumer of this package used to install archiver
  // and its vulnerable glob/minimatch chain. `patches/docling-sdk@2.0.6.patch`
  // replaces that `import We from 'archiver'` in `dist/chunk-7XBBQYIU.js`
  // with a throwing stub, which disables only the CLI zip helpers
  // (`createZipFromTempDir`, `createZipFromOutputFiles`). This package uses
  // the HTTP API client, which never calls them. A lazy `createRequire` was
  // tried first and rejected: bundlers resolve the literal specifier, which
  // broke the demo-web build.
  //
  // The patch is keyed to the exact version, so bumping docling-sdk means
  // re-creating it. The `docling-sdk@2.0.6>archiver` override in
  // `pnpm-workspace.yaml` relies on that stub to skip installing archiver in
  // this workspace, so update both together. Once upstream loads archiver
  // lazily, drop the patch, the override, this `alwaysBundle` entry and the
  // devDependencies move.
  //
  // `ws` stays external: docling-sdk loads it with a dynamic import and
  // already reports a clear error when it is absent, and bundling it would
  // ship a copy that consumers could not patch or audit.
  deps: { alwaysBundle: ['@heripo/shared', 'docling-sdk'] },
  external: ['ws'],
});
