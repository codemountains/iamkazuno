import { copyFile, mkdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  cleanBuildOutputDir, getWorkerBundleDir, writeAssets, writeRootConfig, writeWorkerConfig,
} from '@cloudflare/build-output-utils';
import config from '../cloudflare.config.ts';

// Package the single dependency-free Worker alongside Astro's prebuilt pages.
const root = process.cwd();
const bundle = getWorkerBundleDir(root);
const mainModule = basename(config.worker.entrypoint);
await cleanBuildOutputDir(root);
await mkdir(bundle, { recursive: true });
await copyFile(config.worker.entrypoint, join(bundle, mainModule));
await writeAssets({ root, sourceDirectory: join(root, 'dist') });
await writeWorkerConfig({
  root,
  config: config.worker,
  manifest: { type: 'complete', mainModule, modules: { [mainModule]: { type: 'esm' } } },
});
await writeRootConfig({ root, buildContext: { isPreview: false } });
